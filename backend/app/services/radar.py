"""Notification Radar: real-time WebSocket fanout, match alerts, and FCM hook."""
import asyncio
import json
from typing import Dict, Set

from fastapi import WebSocket
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Item, ItemMatch, Notification, User


class RadarConnectionManager:
    """Tracks live WebSocket connections per user_id for real-time Radar pushes."""

    def __init__(self) -> None:
        self._connections: Dict[int, Set[WebSocket]] = {}

    async def connect(self, user_id: int, ws: WebSocket) -> None:
        await ws.accept()
        self._connections.setdefault(user_id, set()).add(ws)

    def disconnect(self, user_id: int, ws: WebSocket) -> None:
        conns = self._connections.get(user_id)
        if not conns:
            return
        conns.discard(ws)
        if not conns:
            self._connections.pop(user_id, None)

    async def send_to_user(self, user_id: int, payload: dict) -> None:
        conns = list(self._connections.get(user_id, set()))
        if not conns:
            return
        dead: list[WebSocket] = []
        message = json.dumps(payload, default=str)
        for ws in conns:
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(user_id, ws)

    def schedule_push(self, user_id: int, payload: dict) -> None:
        """Fire-and-forget notification dispatch safe from sync endpoints."""
        try:
            loop = asyncio.get_running_loop()
            loop.create_task(self.send_to_user(user_id, payload))
        except RuntimeError:
            pass


radar_manager = RadarConnectionManager()


def _send_fcm_if_configured(user: User, title: str, body: str) -> None:
    """Optional Firebase Cloud Messaging push when server credentials are configured."""
    if not (settings.has_firebase and user.fcm_token):
        return
    try:
        from firebase_admin import messaging

        msg = messaging.Message(
            notification=messaging.Notification(title=title, body=body),
            token=user.fcm_token,
        )
        messaging.send(msg)
    except Exception as exc:
        print(f"[radar] FCM push skipped: {exc}")


def create_notification(
    db: Session,
    user: User,
    kind: str,
    title: str,
    message: str,
    item_id: int | None = None,
    match_id: int | None = None,
    claim_id: int | None = None,
    score: float | None = None,
    distance_km: float | None = None,
    is_priority: bool = False,
    push_live: bool = True,
) -> Notification:
    note = Notification(
        user_id=user.id,
        item_id=item_id,
        match_id=match_id,
        claim_id=claim_id,
        kind=kind,
        title=title,
        message=message,
        score=score,
        distance_km=distance_km,
        is_priority=is_priority,
    )
    db.add(note)
    db.flush()

    if push_live:
        radar_manager.schedule_push(
            user.id,
            {
                "type": "notification",
                "data": {
                    "id": note.id,
                    "kind": note.kind,
                    "title": note.title,
                    "message": note.message,
                    "item_id": note.item_id,
                    "match_id": note.match_id,
                    "claim_id": note.claim_id,
                    "score": note.score,
                    "distance_km": note.distance_km,
                    "is_priority": note.is_priority,
                    "is_read": note.is_read,
                    "created_at": note.created_at.isoformat() + "Z",
                },
            },
        )
        _send_fcm_if_configured(user, title, message)
    return note


def dispatch_match_alerts(db: Session, trigger_item: Item, matches: list[ItemMatch]) -> None:
    """Alert both owners when the Smart Matching Engine discovers strong candidates."""
    for match in matches:
        lost_item = db.query(Item).filter(Item.id == match.lost_item_id).first()
        found_item = db.query(Item).filter(Item.id == match.found_item_id).first()
        if not lost_item or not found_item:
            continue

        pct = int(round(match.overall_score * 100))
        dist_txt = (
            f"{int(match.distance_km * 1000)} m"
            if match.distance_km < 1
            else f"{match.distance_km:.1f} km"
        )
        is_prio = bool(lost_item.is_priority or found_item.is_priority)

        # Notify the person who lost the item (deduplicated per user + match pair)
        lost_owner = db.query(User).filter(User.id == lost_item.user_id).first()
        if lost_owner and lost_owner.radar_enabled:
            if not lost_owner.priority_alerts_only or is_prio:
                if match.distance_km <= max(lost_owner.radar_radius_km, 10.0):
                    already_sent = (
                        db.query(Notification.id)
                        .filter(Notification.user_id == lost_owner.id, Notification.match_id == match.id)
                        .first()
                    )
                    if not already_sent:
                        create_notification(
                            db,
                            lost_owner,
                            kind="priority_alert" if is_prio else "match_alert",
                            title=f"{pct}% Match Detected: {found_item.title}",
                            message=(
                                f"A {found_item.color} {found_item.brand or found_item.category} "
                                f"was found near {found_item.location_name} ({dist_txt} away)."
                            ),
                            item_id=found_item.id,
                            match_id=match.id,
                            score=match.overall_score,
                            distance_km=match.distance_km,
                            is_priority=is_prio,
                        )

        # Notify the finder if they are a different user and the trigger was a lost report
        if trigger_item.id == lost_item.id and found_item.user_id != lost_item.user_id:
            finder = db.query(User).filter(User.id == found_item.user_id).first()
            if finder and finder.radar_enabled:
                if not finder.priority_alerts_only or is_prio:
                    already_sent = (
                        db.query(Notification.id)
                        .filter(Notification.user_id == finder.id, Notification.match_id == match.id)
                        .first()
                    )
                    if not already_sent:
                        create_notification(
                            db,
                            finder,
                            kind="match_alert",
                            title=f"Possible Owner Found ({pct}%)",
                            message=(
                                f"Someone just reported losing '{lost_item.title}' near "
                                f"{lost_item.location_name} ({dist_txt} from your find)."
                            ),
                            item_id=lost_item.id,
                            match_id=match.id,
                            score=match.overall_score,
                            distance_km=match.distance_km,
                            is_priority=is_prio,
                        )


def dispatch_priority_nearby_alerts(db: Session, item: Item) -> None:
    """Broadcast priority alerts to nearby users who opted into Radar alerts."""
    if not item.is_priority:
        return
    users = db.query(User).filter(User.id != item.user_id, User.radar_enabled == True).all()  # noqa: E712
    for user in users:
        allowed_cats = [c.strip().lower() for c in (user.radar_categories or "").split(",") if c.strip()]
        if allowed_cats and item.category.lower() not in allowed_cats:
            continue
        create_notification(
            db,
            user,
            kind="priority_alert",
            title=f"Priority {item.report_type.title()}: {item.title}",
            message=f"Urgent {item.category} report near {item.location_name}. Keep an eye out!",
            item_id=item.id,
            is_priority=True,
        )
