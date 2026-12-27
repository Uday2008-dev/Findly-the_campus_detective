"""Relational models for FINDLY."""
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(200), unique=True, index=True, nullable=False)
    password_hash = Column(String(256), nullable=False)
    firebase_uid = Column(String(128), unique=True, nullable=True, index=True)
    fcm_token = Column(String(256), nullable=True)

    phone = Column(String(40), nullable=True)
    campus_zone = Column(String(120), default="Main Campus")
    bio = Column(String(280), default="")
    avatar_color = Column(String(24), default="#0F766E")

    # Good Samaritan Reputation
    good_samaritan_score = Column(Integer, default=0, index=True)
    items_reported = Column(Integer, default=0)
    items_found_reported = Column(Integer, default=0)
    items_returned = Column(Integer, default=0)
    successful_claims = Column(Integer, default=0)

    # Notification Radar Preferences
    radar_enabled = Column(Boolean, default=True)
    radar_radius_km = Column(Float, default=3.0)
    radar_categories = Column(Text, default="")  # comma-separated; empty means all
    priority_alerts_only = Column(Boolean, default=False)

    created_at = Column(DateTime, default=utcnow)

    items = relationship("Item", back_populates="reporter", foreign_keys="Item.user_id")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")


class Item(Base):
    __tablename__ = "items"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    report_type = Column(String(16), nullable=False, index=True)  # "lost" or "found"
    title = Column(String(160), nullable=False)
    category = Column(String(64), nullable=False, index=True)
    color = Column(String(48), nullable=False, index=True)
    brand = Column(String(80), default="", index=True)
    description = Column(Text, nullable=False)

    # Hidden ownership verification fields (never exposed publicly on list/detail for found items)
    secret_detail_prompt = Column(String(240), default="")
    secret_detail_answer = Column(String(240), default="")

    # Geospatial coordinates (WGS84 / SRID 4326)
    location_name = Column(String(200), nullable=False)
    latitude = Column(Float, nullable=False, index=True)
    longitude = Column(Float, nullable=False, index=True)

    event_time = Column(DateTime, nullable=False, index=True)
    image_url = Column(String(500), default="")

    # Status lifecycle: Lost | Found | Claimed | Recovered
    status = Column(String(24), nullable=False, default="Lost", index=True)
    is_priority = Column(Boolean, default=False, index=True)  # Documents, keys, wallets, medical

    contact_hint = Column(String(160), default="")
    created_at = Column(DateTime, default=utcnow, index=True)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    reporter = relationship("User", back_populates="items", foreign_keys=[user_id])
    claims = relationship("Claim", back_populates="item", cascade="all, delete-orphan")


class ItemMatch(Base):
    __tablename__ = "item_matches"
    __table_args__ = (UniqueConstraint("lost_item_id", "found_item_id", name="uq_lost_found_pair"),)

    id = Column(Integer, primary_key=True, index=True)
    lost_item_id = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"), nullable=False, index=True)
    found_item_id = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"), nullable=False, index=True)

    overall_score = Column(Float, nullable=False, index=True)  # 0.0 - 1.0
    category_score = Column(Float, default=0.0)
    brand_score = Column(Float, default=0.0)
    color_score = Column(Float, default=0.0)
    description_score = Column(Float, default=0.0)
    location_score = Column(Float, default=0.0)
    time_score = Column(Float, default=0.0)
    distance_km = Column(Float, default=0.0)
    reasons = Column(Text, default="")  # JSON array of human-readable match reasons

    status = Column(String(24), default="active")  # active | dismissed | confirmed
    created_at = Column(DateTime, default=utcnow)

    lost_item = relationship("Item", foreign_keys=[lost_item_id])
    found_item = relationship("Item", foreign_keys=[found_item_id])


class Claim(Base):
    __tablename__ = "claims"

    id = Column(Integer, primary_key=True, index=True)
    item_id = Column(Integer, ForeignKey("items.id", ondelete="CASCADE"), nullable=False, index=True)
    claimant_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    verification_answer = Column(Text, nullable=False)
    proof_note = Column(Text, default="")
    match_hint = Column(Float, default=0.0)  # automatic similarity hint for the finder

    status = Column(String(24), default="pending", index=True)  # pending | approved | rejected | recovered
    reviewer_note = Column(Text, default="")
    created_at = Column(DateTime, default=utcnow)
    resolved_at = Column(DateTime, nullable=True)

    item = relationship("Item", back_populates="claims")
    claimant = relationship("User", foreign_keys=[claimant_id])


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    item_id = Column(Integer, ForeignKey("items.id", ondelete="SET NULL"), nullable=True)
    match_id = Column(Integer, ForeignKey("item_matches.id", ondelete="SET NULL"), nullable=True)
    claim_id = Column(Integer, ForeignKey("claims.id", ondelete="SET NULL"), nullable=True)

    kind = Column(String(32), nullable=False, index=True)  # match_alert | nearby_alert | priority_alert | claim_update | reward
    title = Column(String(180), nullable=False)
    message = Column(Text, nullable=False)
    score = Column(Float, nullable=True)
    distance_km = Column(Float, nullable=True)
    is_priority = Column(Boolean, default=False)
    is_read = Column(Boolean, default=False, index=True)
    created_at = Column(DateTime, default=utcnow, index=True)

    user = relationship("User", back_populates="notifications")


class PointLedger(Base):
    __tablename__ = "point_ledger"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    points = Column(Integer, nullable=False)
    reason = Column(String(200), nullable=False)
    item_id = Column(Integer, ForeignKey("items.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=utcnow)
