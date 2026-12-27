"""Good Samaritan reputation engine: points, rank titles, and community badges."""
from sqlalchemy.orm import Session

from app.models import PointLedger, User

POINTS_REPORT_LOST = 5
POINTS_REPORT_FOUND = 25
POINTS_RETURN_ITEM = 100
POINTS_CLAIM_CONFIRMED = 15
POINTS_PRIORITY_BONUS = 20

BADGE_DEFINITIONS = [
    {
        "code": "first_step",
        "name": "First Responder",
        "description": "Reported your first found item to help the community.",
        "icon": "sparkles",
        "threshold": 1,
        "metric": "items_found_reported",
    },
    {
        "code": "sharp_spotter",
        "name": "Radar Spotter",
        "description": "Logged 3 or more found items on FINDLY.",
        "icon": "radar",
        "threshold": 3,
        "metric": "items_found_reported",
    },
    {
        "code": "homeward",
        "name": "Homeward Hero",
        "description": "Successfully returned a lost belonging to its owner.",
        "icon": "shield-check",
        "threshold": 1,
        "metric": "items_returned",
    },
    {
        "code": "campus_guardian",
        "name": "Campus Guardian",
        "description": "Returned 3 or more lost belongings to grateful owners.",
        "icon": "award",
        "threshold": 3,
        "metric": "items_returned",
    },
    {
        "code": "samaritan_100",
        "name": "Century Samaritan",
        "description": "Earned 100+ Good Samaritan points.",
        "icon": "trophy",
        "threshold": 100,
        "metric": "good_samaritan_score",
    },
    {
        "code": "beacon_300",
        "name": "Trusted Beacon",
        "description": "Earned 300+ Good Samaritan points.",
        "icon": "crown",
        "threshold": 300,
        "metric": "good_samaritan_score",
    },
]


def get_rank_title(score: int) -> str:
    if score >= 500:
        return "City Legend"
    if score >= 300:
        return "Trusted Beacon"
    if score >= 150:
        return "Trusted Finder"
    if score >= 50:
        return "Kind Neighbor"
    return "Community Member"


def compute_badges(user: User) -> list[dict]:
    badges = []
    for spec in BADGE_DEFINITIONS:
        value = getattr(user, spec["metric"], 0) or 0
        badges.append(
            {
                "code": spec["code"],
                "name": spec["name"],
                "description": spec["description"],
                "icon": spec["icon"],
                "earned": value >= spec["threshold"],
                "threshold": spec["threshold"],
            }
        )
    return badges


def award_points(
    db: Session,
    user: User,
    points: int,
    reason: str,
    item_id: int | None = None,
) -> list[str]:
    """Award Good Samaritan points and return any newly unlocked badge names."""
    before = {b["code"] for b in compute_badges(user) if b["earned"]}
    user.good_samaritan_score = (user.good_samaritan_score or 0) + points
    db.add(PointLedger(user_id=user.id, points=points, reason=reason, item_id=item_id))
    db.flush()
    after = [b for b in compute_badges(user) if b["earned"] and b["code"] not in before]
    return [b["name"] for b in after]
