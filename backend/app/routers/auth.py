"""Authentication and profile management routes."""
import secrets
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import PointLedger, User
from app.schemas import AuthResponse, FirebaseAuthRequest, PointEventOut, UserLogin, UserOut, UserRegister, UserUpdate
from app.security import create_access_token, get_current_user, hash_password, verify_password
from app.services.reputation import compute_badges, get_rank_title

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

AVATAR_PALETTE = ["#0F766E", "#1D4ED8", "#B45309", "#BE123C", "#6D28D9", "#047857", "#C2410C"]


def serialize_user(user: User) -> UserOut:
    cats = [c.strip() for c in (user.radar_categories or "").split(",") if c.strip()]
    return UserOut(
        id=user.id,
        name=user.name,
        email=user.email,
        phone=user.phone,
        campus_zone=user.campus_zone or "Main Campus",
        bio=user.bio or "",
        avatar_color=user.avatar_color or "#0F766E",
        good_samaritan_score=user.good_samaritan_score or 0,
        items_reported=user.items_reported or 0,
        items_found_reported=user.items_found_reported or 0,
        items_returned=user.items_returned or 0,
        successful_claims=user.successful_claims or 0,
        radar_enabled=bool(user.radar_enabled),
        radar_radius_km=float(user.radar_radius_km or 3.0),
        radar_categories=cats,
        priority_alerts_only=bool(user.priority_alerts_only),
        rank_title=get_rank_title(user.good_samaritan_score or 0),
        badges=compute_badges(user),
        created_at=user.created_at,
    )


def serialize_public_user(user: User) -> dict:
    return {
        "id": user.id,
        "name": user.name,
        "campus_zone": user.campus_zone or "Main Campus",
        "avatar_color": user.avatar_color or "#0F766E",
        "good_samaritan_score": user.good_samaritan_score or 0,
        "items_found_reported": user.items_found_reported or 0,
        "items_returned": user.items_returned or 0,
        "rank_title": get_rank_title(user.good_samaritan_score or 0),
        "badges": compute_badges(user),
    }


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserRegister, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    color = AVATAR_PALETTE[len(email) % len(AVATAR_PALETTE)]
    user = User(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        campus_zone=payload.campus_zone.strip() or "Main Campus",
        phone=payload.phone,
        avatar_color=color,
        bio="Member of the FINDLY community recovery network.",
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, user.email)
    return AuthResponse(access_token=token, user=serialize_user(user))


@router.post("/login", response_model=AuthResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")

    token = create_access_token(user.id, user.email)
    return AuthResponse(access_token=token, user=serialize_user(user))


@router.post("/firebase", response_model=AuthResponse)
def firebase_sign_in(payload: FirebaseAuthRequest, db: Session = Depends(get_db)):
    """Verify a Firebase ID token when Firebase Admin SDK credentials are configured."""
    if not settings.has_firebase:
        raise HTTPException(
            status_code=501,
            detail="Firebase Auth is not configured on this server. Set FIREBASE_CREDENTIALS_PATH in backend/.env.",
        )
    try:
        from firebase_admin import auth as fb_auth

        decoded = fb_auth.verify_id_token(payload.id_token)
        uid = decoded["uid"]
        email = (decoded.get("email") or payload.email or "").lower()
        name = decoded.get("name") or payload.name or email.split("@")[0]
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Firebase token verification failed: {exc}") from exc

    user = db.query(User).filter((User.firebase_uid == uid) | (User.email == email)).first()
    if not user:
        user = User(
            name=name,
            email=email,
            firebase_uid=uid,
            password_hash=hash_password(secrets.token_urlsafe(24)),
            avatar_color=AVATAR_PALETTE[len(email) % len(AVATAR_PALETTE)],
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    elif not user.firebase_uid:
        user.firebase_uid = uid
        db.commit()
        db.refresh(user)

    token = create_access_token(user.id, user.email)
    return AuthResponse(access_token=token, user=serialize_user(user))


@router.get("/me", response_model=UserOut)
def get_me(current_user: User = Depends(get_current_user)):
    return serialize_user(current_user)


@router.patch("/me", response_model=UserOut)
def update_me(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.name is not None:
        current_user.name = payload.name.strip()
    if payload.phone is not None:
        current_user.phone = payload.phone.strip()
    if payload.campus_zone is not None:
        current_user.campus_zone = payload.campus_zone.strip()
    if payload.bio is not None:
        current_user.bio = payload.bio.strip()
    if payload.fcm_token is not None:
        current_user.fcm_token = payload.fcm_token.strip()
    if payload.radar_enabled is not None:
        current_user.radar_enabled = payload.radar_enabled
    if payload.radar_radius_km is not None:
        current_user.radar_radius_km = payload.radar_radius_km
    if payload.radar_categories is not None:
        current_user.radar_categories = ",".join(c.strip() for c in payload.radar_categories if c.strip())
    if payload.priority_alerts_only is not None:
        current_user.priority_alerts_only = payload.priority_alerts_only

    db.commit()
    db.refresh(current_user)
    return serialize_user(current_user)


@router.get("/me/points", response_model=list[PointEventOut])
def my_point_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    events = (
        db.query(PointLedger)
        .filter(PointLedger.user_id == current_user.id)
        .order_by(PointLedger.created_at.desc())
        .limit(40)
        .all()
    )
    return events
