"""FINDLY Smart Item Matching Engine.

Compares lost and found reports across six weighted dimensions:
  - Category compatibility (22%)
  - Color similarity with synonym families (16%)
  - Brand similarity with fuzzy matching (15%)
  - Description semantic token & bigram similarity (20%)
  - Geographical proximity decay via Haversine (17%)
  - Temporal proximity decay (10%)
"""
from difflib import SequenceMatcher
import json
import math
import re
from typing import Iterable

from sqlalchemy.orm import Session

from app.config import settings
from app.models import Item, ItemMatch
from app.services.geo import haversine_km

STOP_WORDS = {
    "a", "an", "the", "in", "on", "at", "of", "for", "with", "near", "by", "from",
    "to", "and", "or", "is", "was", "were", "has", "have", "had", "my", "this", "that",
    "it", "item", "lost", "found", "left", "missing", "around", "inside", "outside",
    "very", "some", "one", "looks", "like", "small", "big", "please", "contact", "return",
}

COLOR_FAMILIES: dict[str, set[str]] = {
    "black": {"black", "matte black", "charcoal", "jet", "obsidian", "onyx", "dark"},
    "white": {"white", "ivory", "cream", "pearl", "off-white", "chalk"},
    "grey": {"grey", "gray", "silver", "slate", "graphite", "space gray", "space grey", "metallic"},
    "blue": {"blue", "navy", "royal", "cobalt", "teal", "cyan", "sky", "indigo", "denim"},
    "red": {"red", "crimson", "maroon", "burgundy", "ruby", "scarlet", "wine"},
    "green": {"green", "olive", "emerald", "sage", "mint", "forest", "lime", "khaki"},
    "yellow": {"yellow", "gold", "golden", "mustard", "amber", "lemon"},
    "orange": {"orange", "coral", "peach", "terracotta", "rust"},
    "purple": {"purple", "violet", "lavender", "plum", "lilac", "magenta"},
    "brown": {"brown", "tan", "beige", "leather", "camel", "mocha", "bronze", "copper", "rose gold"},
    "pink": {"pink", "rose", "blush", "fuchsia"},
}

CATEGORY_NEIGHBORS: dict[str, set[str]] = {
    "electronics": {"accessories", "audio"},
    "accessories": {"electronics", "bags", "clothing"},
    "documents": {"wallets", "accessories"},
    "wallets": {"documents", "accessories", "bags"},
    "keys": {"accessories"},
    "bags": {"accessories", "clothing"},
    "bottles": {"accessories"},
    "eyewear": {"accessories"},
    "jewelry": {"accessories"},
    "books": {"documents", "stationery"},
    "clothing": {"bags", "accessories"},
}

WEIGHTS = {
    "category": 0.22,
    "color": 0.16,
    "brand": 0.15,
    "description": 0.20,
    "location": 0.17,
    "time": 0.10,
}


def _tokenize(text: str) -> list[str]:
    cleaned = re.sub(r"[^a-z0-9\s]+", " ", (text or "").lower())
    return [tok for tok in cleaned.split() if len(tok) >= 2 and tok not in STOP_WORDS]


def _color_family(color: str) -> str | None:
    c = (color or "").lower().strip()
    for family, aliases in COLOR_FAMILIES.items():
        if c in aliases or any(alias in c for alias in aliases):
            return family
    return None


def score_category(cat_a: str, cat_b: str) -> float:
    a, b = cat_a.lower().strip(), cat_b.lower().strip()
    if a == b:
        return 1.0
    if b in CATEGORY_NEIGHBORS.get(a, set()) or a in CATEGORY_NEIGHBORS.get(b, set()):
        return 0.45
    return 0.0


def score_color(col_a: str, col_b: str) -> float:
    a, b = col_a.lower().strip(), col_b.lower().strip()
    if not a or not b:
        return 0.3
    if a == b:
        return 1.0
    fa, fb = _color_family(a), _color_family(b)
    if fa and fb and fa == fb:
        return 0.85
    if (fa == "black" and fb == "grey") or (fa == "grey" and fb == "black"):
        return 0.4
    if (fa == "white" and fb == "grey") or (fa == "grey" and fb == "white"):
        return 0.4
    return max(0.0, SequenceMatcher(None, a, b).ratio() - 0.3) * 0.6


def score_brand(brand_a: str, brand_b: str) -> float:
    a = (brand_a or "").lower().strip()
    b = (brand_b or "").lower().strip()
    if not a or not b:
        return 0.35  # Neutral score when one party doesn't know the brand
    if a == b:
        return 1.0
    if a in b or b in a:
        return 0.88
    ratio = SequenceMatcher(None, a, b).ratio()
    return ratio if ratio >= 0.72 else 0.0


def score_description(item_a: Item, item_b: Item) -> float:
    text_a = f"{item_a.title} {item_a.brand} {item_a.color} {item_a.description}"
    text_b = f"{item_b.title} {item_b.brand} {item_b.color} {item_b.description}"
    tokens_a = _tokenize(text_a)
    tokens_b = _tokenize(text_b)
    if not tokens_a or not tokens_b:
        return 0.2
    set_a, set_b = set(tokens_a), set(tokens_b)
    intersection = len(set_a & set_b)
    union = len(set_a | set_b)
    jaccard = intersection / union if union else 0.0

    # Overlap coefficient favors concise found reports matching detailed lost reports
    overlap = intersection / max(1, min(len(set_a), len(set_b)))

    # Fuzzy token matching for slight typos / plurals
    fuzzy_hits = 0.0
    for ta in set_a - set_b:
        best = max((SequenceMatcher(None, ta, tb).ratio() for tb in set_b), default=0.0)
        if best >= 0.8:
            fuzzy_hits += best * 0.6
    fuzzy_bonus = min(0.25, fuzzy_hits / max(1, min(len(set_a), len(set_b))))

    return min(1.0, 0.35 * jaccard + 0.55 * overlap + fuzzy_bonus)


def score_location(dist_km: float) -> float:
    # Smooth exponential decay: 0 km -> 1.0, 0.5 km -> 0.84, 1.5 km -> 0.59, 4 km -> 0.25
    return math.exp(-dist_km / 2.9)


def score_time(lost_item: Item, found_item: Item) -> float:
    diff_hours = (found_item.event_time - lost_item.event_time).total_seconds() / 3600.0
    # Ideal case: found shortly after lost
    if diff_hours >= -6:
        abs_h = abs(diff_hours)
        if abs_h <= 12:
            return 1.0
        if abs_h <= 48:
            return 0.85
        if abs_h <= 168:  # 7 days
            return 0.65
        if abs_h <= 720:  # 30 days
            return 0.38
        return 0.15
    # Found significantly before reported lost time (possible approximate timestamps)
    abs_h = abs(diff_hours)
    if abs_h <= 36:
        return 0.45
    return 0.08


def compute_pair_match(lost_item: Item, found_item: Item) -> dict:
    """Return full score breakdown and human-readable match reasons."""
    dist_km = haversine_km(
        lost_item.latitude, lost_item.longitude,
        found_item.latitude, found_item.longitude,
    )
    cat_s = score_category(lost_item.category, found_item.category)
    col_s = score_color(lost_item.color, found_item.color)
    brand_s = score_brand(lost_item.brand, found_item.brand)
    desc_s = score_description(lost_item, found_item)
    loc_s = score_location(dist_km)
    time_s = score_time(lost_item, found_item)

    overall = (
        WEIGHTS["category"] * cat_s
        + WEIGHTS["color"] * col_s
        + WEIGHTS["brand"] * brand_s
        + WEIGHTS["description"] * desc_s
        + WEIGHTS["location"] * loc_s
        + WEIGHTS["time"] * time_s
    )
    overall = round(min(0.99, max(0.0, overall)), 3)

    reasons: list[str] = []
    if cat_s >= 0.99:
        reasons.append(f"Same category ({lost_item.category})")
    elif cat_s > 0:
        reasons.append(f"Related categories ({lost_item.category} / {found_item.category})")

    if lost_item.brand and found_item.brand and brand_s >= 0.85:
        reasons.append(f"Brand match ({found_item.brand})")
    if col_s >= 0.85:
        reasons.append(f"Color match ({found_item.color})")
    if dist_km <= 0.4:
        reasons.append(f"Very close ({int(dist_km * 1000)} m apart)")
    elif dist_km <= 1.5:
        reasons.append(f"Nearby ({dist_km:.1f} km apart)")
    if time_s >= 0.85:
        reasons.append("Reported within a similar timeframe")

    shared_tokens = list(
        set(_tokenize(f"{lost_item.title} {lost_item.description}"))
        & set(_tokenize(f"{found_item.title} {found_item.description}"))
    )
    if shared_tokens:
        sample = ", ".join(shared_tokens[:4])
        reasons.append(f"Shared keywords: {sample}")

    return {
        "overall_score": overall,
        "category_score": round(cat_s, 3),
        "brand_score": round(brand_s, 3),
        "color_score": round(col_s, 3),
        "description_score": round(desc_s, 3),
        "location_score": round(loc_s, 3),
        "time_score": round(time_s, 3),
        "distance_km": round(dist_km, 3),
        "reasons": reasons,
    }


def similarity_text_score(answer: str, expected: str) -> float:
    """Compare a claimant's hidden verification answer with the finder's secret answer."""
    a = (answer or "").strip().lower()
    e = (expected or "").strip().lower()
    if not a or not e:
        return 0.0
    if a == e:
        return 1.0
    toks_a, toks_e = set(_tokenize(a)), set(_tokenize(e))
    seq = SequenceMatcher(None, a, e).ratio()
    overlap = len(toks_a & toks_e) / max(1, len(toks_e)) if toks_e else 0.0
    return round(min(1.0, max(seq, 0.4 * seq + 0.6 * overlap)), 2)


def run_matching_for_item(
    db: Session,
    item: Item,
    min_score: float | None = None,
) -> list[ItemMatch]:
    """Compare a newly created/updated item against all opposite-type active reports."""
    threshold = min_score if min_score is not None else settings.MATCH_MIN_SCORE
    opposite = "found" if item.report_type == "lost" else "lost"
    candidates: Iterable[Item] = (
        db.query(Item)
        .filter(
            Item.report_type == opposite,
            Item.status.in_(["Lost", "Found", "Claimed"]),
            Item.id != item.id,
        )
        .all()
    )

    matches: list[ItemMatch] = []
    for cand in candidates:
        lost_item, found_item = (item, cand) if item.report_type == "lost" else (cand, item)
        result = compute_pair_match(lost_item, found_item)
        if result["overall_score"] < threshold:
            continue

        existing = (
            db.query(ItemMatch)
            .filter(
                ItemMatch.lost_item_id == lost_item.id,
                ItemMatch.found_item_id == found_item.id,
            )
            .first()
        )
        if existing:
            existing.overall_score = result["overall_score"]
            existing.category_score = result["category_score"]
            existing.brand_score = result["brand_score"]
            existing.color_score = result["color_score"]
            existing.description_score = result["description_score"]
            existing.location_score = result["location_score"]
            existing.time_score = result["time_score"]
            existing.distance_km = result["distance_km"]
            existing.reasons = json.dumps(result["reasons"])
            matches.append(existing)
        else:
            record = ItemMatch(
                lost_item_id=lost_item.id,
                found_item_id=found_item.id,
                overall_score=result["overall_score"],
                category_score=result["category_score"],
                brand_score=result["brand_score"],
                color_score=result["color_score"],
                description_score=result["description_score"],
                location_score=result["location_score"],
                time_score=result["time_score"],
                distance_km=result["distance_km"],
                reasons=json.dumps(result["reasons"]),
            )
            db.add(record)
            matches.append(record)

    db.flush()
    matches.sort(key=lambda m: m.overall_score, reverse=True)
    return matches
