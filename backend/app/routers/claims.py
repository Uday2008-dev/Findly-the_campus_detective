"""Secure ownership claim and recovery verification routes."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Claim, Item, User
from app.routers.auth import serialize_public_user
from app.schemas import ClaimCreate, ClaimOut, ClaimReview
from app.security import get_current_user
from app.services.matching import similarity_text_score
from app.services.radar import create_notification
from app.services.reputation import POINTS_CLAIM_CONFIRMED, POINTS_RETURN_ITEM, award_points

router = APIRouter(prefix="/api/claims", tags=["Claims & Verification"])


def serialize_claim(claim: Claim, current_user_id: int) -> ClaimOut:
    item = claim.item
    is_owner = item.user_id == current_user_id
    return ClaimOut(
        id=claim.id,
        item_id=claim.item_id,
        claimant_id=claim.claimant_id,
        verification_answer=claim.verification_answer,
        proof_note=claim.proof_note or "",
        match_hint=claim.match_hint or 0.0,
        status=claim.status,
        reviewer_note=claim.reviewer_note or "",
        created_at=claim.created_at,
        resolved_at=claim.resolved_at,
        claimant=serialize_public_user(claim.claimant),
        item_title=item.title,
        item_report_type=item.report_type,
        item_status=item.status,
        item_image_url=item.image_url or "",
        item_location_name=item.location_name,
        is_owner_view=is_owner,
    )


@router.get("", response_model=list[ClaimOut])
def list_my_claims(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return claims submitted by me and claims received on my reports."""
    owned_item_ids = [r[0] for r in db.query(Item.id).filter(Item.user_id == current_user.id).all()]
    conds = [Claim.claimant_id == current_user.id]
    if owned_item_ids:
        conds.append(Claim.item_id.in_(owned_item_ids))

    claims = (
        db.query(Claim)
        .filter(or_(*conds))
        .order_by(Claim.created_at.desc())
        .all()
    )
    return [serialize_claim(c, current_user.id) for c in claims]


@router.get("/item/{item_id}", response_model=list[ClaimOut])
def list_item_claims(
    item_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.query(Item).filter(Item.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item report not found.")

    if item.user_id == current_user.id:
        claims = db.query(Claim).filter(Claim.item_id == item_id).order_by(Claim.created_at.desc()).all()
    else:
        claims = (
            db.query(Claim)
            .filter(Claim.item_id == item_id, Claim.claimant_id == current_user.id)
            .order_by(Claim.created_at.desc())
            .all()
        )
    return [serialize_claim(c, current_user.id) for c in claims]


@router.post("", response_model=ClaimOut, status_code=status.HTTP_201_CREATED)
def submit_claim(
    payload: ClaimCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.query(Item).filter(Item.id == payload.item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Item report not found.")
    if item.user_id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot submit a claim on your own report.")
    if item.status == "Recovered":
        raise HTTPException(status_code=400, detail="This item has already been recovered.")

    existing = (
        db.query(Claim)
        .filter(
            Claim.item_id == item.id,
            Claim.claimant_id == current_user.id,
            Claim.status == "pending",
        )
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="You already have a pending claim for this item.")

    hint = 0.0
    if item.secret_detail_answer:
        hint = similarity_text_score(payload.verification_answer, item.secret_detail_answer)

    claim = Claim(
        item_id=item.id,
        claimant_id=current_user.id,
        verification_answer=payload.verification_answer.strip(),
        proof_note=payload.proof_note.strip(),
        match_hint=hint,
        status="pending",
    )
    db.add(claim)
    db.flush()

    owner = db.query(User).filter(User.id == item.user_id).first()
    if owner:
        hint_pct = int(round(hint * 100))
        extra = f" Auto-verification hint: {hint_pct}% match." if item.secret_detail_answer else ""
        create_notification(
            db,
            owner,
            kind="claim_update",
            title=f"New Ownership Claim: {item.title}",
            message=f"{current_user.name} submitted verification details for your report.{extra}",
            item_id=item.id,
            claim_id=claim.id,
            is_priority=True,
        )

    db.commit()
    db.refresh(claim)
    return serialize_claim(claim, current_user.id)


@router.patch("/{claim_id}/review", response_model=ClaimOut)
def review_claim(
    claim_id: int,
    payload: ClaimReview,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    claim = db.query(Claim).filter(Claim.id == claim_id).first()
    if not claim:
        raise HTTPException(status_code=404, detail="Claim not found.")

    item = claim.item
    is_owner = item.user_id == current_user.id
    is_claimant = claim.claimant_id == current_user.id

    # Owner approves/rejects/marks recovered; approved claimant can also confirm recovery
    if not is_owner and not (is_claimant and payload.status == "recovered" and claim.status == "approved"):
        raise HTTPException(status_code=403, detail="Only the item reporter can review this claim.")

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    prev_status = claim.status
    claim.status = payload.status
    if payload.reviewer_note:
        claim.reviewer_note = payload.reviewer_note.strip()
    claim.resolved_at = now

    claimant = db.query(User).filter(User.id == claim.claimant_id).first()
    owner = db.query(User).filter(User.id == item.user_id).first()

    if payload.status == "approved":
        item.status = "Claimed"
        if claimant:
            create_notification(
                db,
                claimant,
                kind="claim_update",
                title=f"Claim Approved: {item.title}",
                message=(
                    f"Ownership verified! Coordinate handoff at {item.location_name}. "
                    f"{item.contact_hint or ''}".strip()
                ),
                item_id=item.id,
                claim_id=claim.id,
                is_priority=True,
            )

    elif payload.status == "rejected":
        if claimant:
            create_notification(
                db,
                claimant,
                kind="claim_update",
                title=f"Claim Declined: {item.title}",
                message=claim.reviewer_note or "The verification details did not match the item.",
                item_id=item.id,
                claim_id=claim.id,
            )

    elif payload.status == "recovered" and prev_status != "recovered":
        item.status = "Recovered"
        if owner:
            owner.items_returned = (owner.items_returned or 0) + 1
            new_badges = award_points(
                db,
                owner,
                POINTS_RETURN_ITEM,
                f"Successfully returned: {item.title}",
                item_id=item.id,
            )
            badge_msg = f" Unlocked badge: {', '.join(new_badges)}!" if new_badges else ""
            create_notification(
                db,
                owner,
                kind="reward",
                title=f"+{POINTS_RETURN_ITEM} Good Samaritan Points!",
                message=f"Thank you for returning '{item.title}'.{badge_msg}",
                item_id=item.id,
                claim_id=claim.id,
            )
        if claimant:
            claimant.successful_claims = (claimant.successful_claims or 0) + 1
            award_points(
                db,
                claimant,
                POINTS_CLAIM_CONFIRMED,
                f"Confirmed recovery of: {item.title}",
                item_id=item.id,
            )
            create_notification(
                db,
                claimant,
                kind="reward",
                title=f"Reunited! '{item.title}' Marked Recovered",
                message=f"Glad your belonging made its way home. +{POINTS_CLAIM_CONFIRMED} community points!",
                item_id=item.id,
                claim_id=claim.id,
            )

    db.commit()
    db.refresh(claim)
    return serialize_claim(claim, current_user.id)
