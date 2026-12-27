"""Item reporting, search, geolocation filtering, upload, and matching routes."""
import json
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Claim, Item, ItemMatch, User
from app.routers.auth import serialize_public_user
from app.schemas import (
    ItemCreate,
    ItemCreateResponse,
    ItemMatchOut,
    ItemOut,
    ItemUpdate,
    MatchBreakdown,
)
from app.security import get_current_user, get_optional_user
from app.services.geo import bounding_box, haversine_km
from app.services.matching import run_matching_for_item
from app.services.radar import dispatch_match_alerts, dispatch_priority_nearby_alerts
from app.services.reputation import (
    POINTS_PRIORITY_BONUS,
    POINTS_REPORT_FOUND,
    POINTS_REPORT_LOST,
    award_points,
)
from app.services.storage import save_image_upload

router = APIRouter(prefix="/api/items", tags=["Items"])


def serialize_item(
    db: Session,
    item: Item,
    ref_lat: Optional[float] = None,
    ref_lng: Optional[float] = None,
) -> ItemOut:
    distance = None
    if ref_lat is not None and ref_lng is not None:
        distance = round(haversine_km(ref_lat, ref_lng, item.latitude, item.longitude), 3)

    match_count = (
        db.query(ItemMatch)
        .filter(
            or_(ItemMatch.lost_item_id == item.id, ItemMatch.found_item_id == item.id),
            ItemMatch.status == "active",
        )
        .count()
    )
    claim_count = db.query(Claim).filter(Claim.item_id == item.id).count()

    return ItemOut(
        id=item.id,
        user_id=item.user_id,
        report_type=item.report_type,
        title=item.title,
        category=item.category,
        color=item.color,
        brand=item.brand or "",
        description=item.description,
        # Prompt is safe to show; secret_detail_answer is NEVER returned publicly
        secret_detail_prompt=item.secret_detail_prompt or "",
        has_secret_verification=bool(item.secret_detail_answer or item.secret_detail_prompt),
        location_name=item.location_name,
        latitude=item.latitude,
        longitude=item.longitude,
        event_time=item.event_time,
        image_url=item.image_url or "",
        status=item.status,
        is_priority=bool(item.is_priority),
        contact_hint=item.contact_hint or "",
        created_at=item.created_at,
        updated_at=item.updated_at or item.created_at,
        distance_km=distance,
        match_count=match_count,
        claim_count=claim_count,
        reporter=serialize_public_user(item.reporter),
    )


def serialize_match(db: Session, match: ItemMatch, perspective_item_id: int) -> ItemMatchOut:
    counterpart_id = (
        match.found_item_id if match.lost_item_id == perspective_item_id else match.lost_item_id
    )
    counterpart = db.query(Item).filter(Item.id == counterpart_id).first()
    try:
        reasons = json.loads(match.reasons) if match.reasons else []
    except Exception:
        reasons = []

    return ItemMatchOut(
        id=match.id,
        lost_item_id=match.lost_item_id,
        found_item_id=match.found_item_id,
        overall_score=match.overall_score,
        distance_km=match.distance_km,
        breakdown=MatchBreakdown(
            category=match.category_score,
            brand=match.brand_score,
            color=match.color_score,
            description=match.description_score,
            location=match.location_score,
            time=match.time_score,
        ),
        reasons=reasons,
        status=match.status,
        created_at=match.created_at,
        counterpart=serialize_item(db, counterpart),
    )


@router.get("", response_model=list[ItemOut])
def list_items(
    report_type: Optional[str] = Query(default=None, pattern="^(lost|found)$"),
    category: Optional[str] = None,
    color: Optional[str] = None,
    status_filter: Optional[str] = Query(default=None, alias="status"),
    q: Optional[str] = None,
    priority_only: bool = False,
    mine: bool = False,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    radius_km: Optional[float] = Query(default=None, ge=0.1, le=200.0),
    sort: str = Query(default="recent", pattern="^(recent|nearest|priority)$"),
    limit: int = Query(default=100, ge=1, le=250),
    current_user: Optional[User] = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    query = db.query(Item)

    if mine:
        if not current_user:
            raise HTTPException(status_code=401, detail="Sign in to view your reports.")
        query = query.filter(Item.user_id == current_user.id)

    if report_type:
        query = query.filter(Item.report_type == report_type)
    if category and category.lower() != "all":
        query = query.filter(Item.category.ilike(category))
    if color and color.lower() != "all":
        query = query.filter(Item.color.ilike(f"%{color}%"))
    if status_filter and status_filter.lower() != "all":
        query = query.filter(Item.status.ilike(status_filter))
    if priority_only:
        query = query.filter(Item.is_priority == True)  # noqa: E712

    if q and q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Item.title.ilike(like),
                Item.description.ilike(like),
                Item.brand.ilike(like),
                Item.color.ilike(like),
                Item.location_name.ilike(like),
                Item.category.ilike(like),
            )
        )

    if lat is not None and lng is not None and radius_km is not None:
        min_lat, max_lat, min_lng, max_lng = bounding_box(lat, lng, radius_km)
        query = query.filter(
            Item.latitude.between(min_lat, max_lat),
            Item.longitude.between(min_lng, max_lng),
        )

    items = query.order_by(Item.created_at.desc()).limit(limit).all()

    serialized = [serialize_item(db, it, ref_lat=lat, ref_lng=lng) for it in items]

    if lat is not None and lng is not None and radius_km is not None:
        serialized = [it for it in serialized if it.distance_km is not None and it.distance_km <= radius_km]

    if sort == "nearest" and lat is not None and lng is not None:
        serialized.sort(key=lambda it: it.distance_km if it.distance_km is not None else 999999.0)
    elif sort == "priority":
        serialized.sort(key=lambda it: (not it.is_priority, it.created_at), reverse=False)

    return serialized


@router.post("/upload-image")
async def upload_item_image(
    file: UploadFile = File(...),
    _user: User = Depends(get_current_user),
):
    url = await save_image_upload(file)
    return {"image_url": url}


@router.post("", response_model=ItemCreateResponse, status_code=status.HTTP_201_CREATED)
def create_item(
    payload: ItemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    event_time = payload.event_time.replace(tzinfo=None) if payload.event_time.tzinfo else payload.event_time
    initial_status = "Lost" if payload.report_type == "lost" else "Found"

    item = Item(
        user_id=current_user.id,
        report_type=payload.report_type,
        title=payload.title.strip(),
        category=payload.category.strip(),
        color=payload.color.strip(),
        brand=payload.brand.strip(),
        description=payload.description.strip(),
        location_name=payload.location_name.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        event_time=event_time,
        image_url=payload.image_url.strip(),
        secret_detail_prompt=payload.secret_detail_prompt.strip(),
        secret_detail_answer=payload.secret_detail_answer.strip(),
        status=initial_status,
        is_priority=payload.is_priority,
        contact_hint=payload.contact_hint.strip(),
    )
    db.add(item)
    db.flush()

    # Update user stats and award Good Samaritan points
    current_user.items_reported = (current_user.items_reported or 0) + 1
    new_badges: list[str] = []
    if payload.report_type == "found":
        current_user.items_found_reported = (current_user.items_found_reported or 0) + 1
        pts = POINTS_REPORT_FOUND + (POINTS_PRIORITY_BONUS if payload.is_priority else 0)
        reason = f"Reported found item: {item.title}"
        if payload.is_priority:
            reason += " (Priority Bonus)"
        new_badges = award_points(db, current_user, pts, reason, item_id=item.id)
    else:
        pts = POINTS_REPORT_LOST
        new_badges = award_points(db, current_user, pts, f"Logged lost report: {item.title}", item_id=item.id)

    # Trigger Smart Item Matching Engine & Notification Radar
    matches = run_matching_for_item(db, item)
    dispatch_match_alerts(db, item, matches)
    if item.is_priority:
        dispatch_priority_nearby_alerts(db, item)

    db.commit()
    db.refresh(item)

    return ItemCreateResponse(
        item=serialize_item(db, item),
        matches=[serialize_match(db, m, item.id) for m in matches],
        points_awarded=pts,
        new_badges=new_badges,
    )


@router.get("/{item_id}", response_model=ItemOut)
def get_item(item_id: int, db: Session = Depends(get_db)):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item report not found.")
    return serialize_item(db, item)


@router.get("/{item_id}/matches", response_model=list[ItemMatchOut])
def get_item_matches(
    item_id: int,
    recompute: bool = False,
    db: Session = Depends(get_db),
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item report not found.")
    if recompute:
        matches = run_matching_for_item(db, item)
        db.commit()
    else:
        matches = (
            db.query(ItemMatch)
            .filter(or_(ItemMatch.lost_item_id == item.id, ItemMatch.found_item_id == item.id))
            .order_by(ItemMatch.overall_score.desc())
            .all()
        )
    return [serialize_match(db, m, item.id) for m in matches]


@router.patch("/{item_id}", response_model=ItemOut)
def update_item(
    item_id: int,
    payload: ItemUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item report not found.")
    if item.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only edit your own reports.")

    for field in (
        "title", "category", "color", "brand", "description",
        "location_name", "latitude", "longitude", "status",
        "is_priority", "image_url", "contact_hint",
    ):
        val = getattr(payload, field)
        if val is not None:
            setattr(item, field, val)

    run_matching_for_item(db, item)
    db.commit()
    db.refresh(item)
    return serialize_item(db, item)


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(
    item_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item report not found.")
    if item.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can only delete your own reports.")
    db.delete(item)
    db.commit()
    return None
