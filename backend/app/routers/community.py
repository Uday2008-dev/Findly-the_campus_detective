"""Community stats, Good Samaritan leaderboard, and badges routes."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Item, ItemMatch, PointLedger, User
from app.routers.auth import serialize_public_user
from app.schemas import CommunityStats, LeaderboardEntry
from app.services.reputation import BADGE_DEFINITIONS, compute_badges

router = APIRouter(prefix="/api/community", tags=["Community & Reputation"])


@router.get("/stats", response_model=CommunityStats)
def get_stats(db: Session = Depends(get_db)):
    total = db.query(Item).count()
    active_lost = db.query(Item).filter(Item.status == "Lost").count()
    active_found = db.query(Item).filter(Item.status.in_(["Found", "Claimed"])).count()
    recovered = db.query(Item).filter(Item.status == "Recovered").count()
    active_matches = db.query(ItemMatch).filter(ItemMatch.status == "active").count()
    members = db.query(User).count()
    total_pts = db.query(func.coalesce(func.sum(User.good_samaritan_score), 0)).scalar() or 0
    recovery_rate = round((recovered / max(1, total)) * 100, 1)

    return CommunityStats(
        total_reports=total,
        active_lost=active_lost,
        active_found=active_found,
        recovered_count=recovered,
        recovery_rate=recovery_rate,
        active_matches=active_matches,
        community_members=members,
        total_good_samaritan_points=int(total_pts),
    )


@router.get("/leaderboard", response_model=list[LeaderboardEntry])
def get_leaderboard(
    limit: int = Query(default=20, ge=1, le=50),
    db: Session = Depends(get_db),
):
    users = (
        db.query(User)
        .order_by(User.good_samaritan_score.desc(), User.items_returned.desc(), User.created_at.asc())
        .limit(limit)
        .all()
    )
    month_ago = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=30)

    entries: list[LeaderboardEntry] = []
    for idx, user in enumerate(users, start=1):
        monthly_pts = (
            db.query(func.coalesce(func.sum(PointLedger.points), 0))
            .filter(PointLedger.user_id == user.id, PointLedger.created_at >= month_ago)
            .scalar()
            or 0
        )
        badges = compute_badges(user)
        earned_count = sum(1 for b in badges if b["earned"])
        entries.append(
            LeaderboardEntry(
                rank=idx,
                user=serialize_public_user(user),
                points_this_month=int(monthly_pts),
                total_badges=earned_count,
            )
        )
    return entries


@router.get("/badges")
def list_badge_definitions():
    return BADGE_DEFINITIONS
