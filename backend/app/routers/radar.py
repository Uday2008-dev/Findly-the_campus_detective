"""Notification Radar REST & WebSocket routes."""
from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ItemMatch, Notification, User
from app.schemas import NotificationOut, RadarPreferencesUpdate
from app.security import decode_access_token, get_current_user
from app.services.radar import radar_manager

router = APIRouter(prefix="/api/radar", tags=["Notification Radar"])


@router.get("/notifications", response_model=list[NotificationOut])
def list_notifications(
    unread_only: bool = False,
    limit: int = Query(default=50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Notification).filter(Notification.user_id == current_user.id)
    if unread_only:
        query = query.filter(Notification.is_read == False)  # noqa: E712
    return query.order_by(Notification.created_at.desc()).limit(limit).all()


@router.get("/unread-count")
def get_unread_count(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    count = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.is_read == False)  # noqa: E712
        .count()
    )
    return {"unread_count": count}


@router.post("/notifications/{notification_id}/read")
def mark_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    note = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.user_id == current_user.id)
        .first()
    )
    if not note:
        raise HTTPException(status_code=404, detail="Notification not found.")
    note.is_read = True
    db.commit()
    return {"ok": True}


@router.post("/notifications/read-all")
def mark_all_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.is_read == False)  # noqa: E712
        .update({"is_read": True})
    )
    db.commit()
    return {"ok": True}


@router.put("/preferences")
def update_radar_preferences(
    payload: RadarPreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    current_user.radar_enabled = payload.radar_enabled
    current_user.radar_radius_km = payload.radar_radius_km
    current_user.radar_categories = ",".join(c.strip() for c in payload.radar_categories if c.strip())
    current_user.priority_alerts_only = payload.priority_alerts_only
    db.commit()
    return {
        "radar_enabled": current_user.radar_enabled,
        "radar_radius_km": current_user.radar_radius_km,
        "radar_categories": [c for c in current_user.radar_categories.split(",") if c],
        "priority_alerts_only": current_user.priority_alerts_only,
    }


@router.get("/top-matches")
def get_top_matches(
    limit: int = Query(default=12, ge=1, le=30),
    db: Session = Depends(get_db),
):
    """Global recent smart matches detected across the FINDLY community."""
    import json
    from app.models import Item
    from app.routers.items import serialize_item

    matches = (
        db.query(ItemMatch)
        .order_by(ItemMatch.overall_score.desc(), ItemMatch.created_at.desc())
        .limit(limit)
        .all()
    )
    result = []
    for m in matches:
        lost = db.query(Item).filter(Item.id == m.lost_item_id).first()
        found = db.query(Item).filter(Item.id == m.found_item_id).first()
        if not lost or not found:
            continue
        try:
            reasons = json.loads(m.reasons) if m.reasons else []
        except Exception:
            reasons = []
        result.append(
            {
                "id": m.id,
                "overall_score": m.overall_score,
                "distance_km": m.distance_km,
                "reasons": reasons,
                "lost_item": serialize_item(db, lost),
                "found_item": serialize_item(db, found),
                "breakdown": {
                    "category": m.category_score,
                    "brand": m.brand_score,
                    "color": m.color_score,
                    "description": m.description_score,
                    "location": m.location_score,
                    "time": m.time_score,
                },
            }
        )
    return result


@router.websocket("/ws")
async def radar_websocket(websocket: WebSocket, token: str = Query(...)):
    try:
        payload = decode_access_token(token)
        user_id = int(payload.get("sub", 0))
        if not user_id:
            await websocket.close(code=4401)
            return
    except Exception:
        await websocket.close(code=4401)
        return

    await radar_manager.connect(user_id, websocket)
    try:
        await websocket.send_json({"type": "connected", "message": "FINDLY Notification Radar live"})
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        radar_manager.disconnect(user_id, websocket)
    except Exception:
        radar_manager.disconnect(user_id, websocket)
