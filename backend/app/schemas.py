"""Pydantic v2 schemas for FINDLY API."""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class BadgeOut(BaseModel):
    code: str
    name: str
    description: str
    icon: str
    earned: bool
    threshold: int


class UserRegister(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=4, max_length=200)
    password: str = Field(..., min_length=6, max_length=128)
    campus_zone: str = Field(default="Main Campus", max_length=120)
    phone: Optional[str] = Field(default=None, max_length=40)


class UserLogin(BaseModel):
    email: str
    password: str


class FirebaseAuthRequest(BaseModel):
    id_token: str
    name: Optional[str] = None
    email: Optional[str] = None


class UserUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=40)
    campus_zone: Optional[str] = Field(default=None, max_length=120)
    bio: Optional[str] = Field(default=None, max_length=280)
    fcm_token: Optional[str] = Field(default=None, max_length=256)
    radar_enabled: Optional[bool] = None
    radar_radius_km: Optional[float] = Field(default=None, ge=0.2, le=50.0)
    radar_categories: Optional[list[str]] = None
    priority_alerts_only: Optional[bool] = None


class UserPublic(BaseModel):
    id: int
    name: str
    campus_zone: str
    avatar_color: str
    good_samaritan_score: int
    items_found_reported: int
    items_returned: int
    rank_title: str = "Community Member"
    badges: list[BadgeOut] = []


class UserOut(BaseModel):
    id: int
    name: str
    email: str
    phone: Optional[str] = None
    campus_zone: str
    bio: str
    avatar_color: str
    good_samaritan_score: int
    items_reported: int
    items_found_reported: int
    items_returned: int
    successful_claims: int
    radar_enabled: bool
    radar_radius_km: float
    radar_categories: list[str]
    priority_alerts_only: bool
    rank_title: str
    badges: list[BadgeOut]
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class ItemCreate(BaseModel):
    report_type: str = Field(..., pattern="^(lost|found)$")
    title: str = Field(..., min_length=3, max_length=160)
    category: str = Field(..., min_length=2, max_length=64)
    color: str = Field(..., min_length=2, max_length=48)
    brand: str = Field(default="", max_length=80)
    description: str = Field(..., min_length=6, max_length=2000)
    location_name: str = Field(..., min_length=2, max_length=200)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    event_time: datetime
    image_url: str = Field(default="", max_length=500)
    secret_detail_prompt: str = Field(default="", max_length=240)
    secret_detail_answer: str = Field(default="", max_length=240)
    is_priority: bool = False
    contact_hint: str = Field(default="", max_length=160)


class ItemUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=160)
    category: Optional[str] = None
    color: Optional[str] = None
    brand: Optional[str] = None
    description: Optional[str] = None
    location_name: Optional[str] = None
    latitude: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    longitude: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    status: Optional[str] = Field(default=None, pattern="^(Lost|Found|Claimed|Recovered)$")
    is_priority: Optional[bool] = None
    image_url: Optional[str] = None
    contact_hint: Optional[str] = None


class ItemOut(BaseModel):
    id: int
    user_id: int
    report_type: str
    title: str
    category: str
    color: str
    brand: str
    description: str
    secret_detail_prompt: str
    has_secret_verification: bool
    location_name: str
    latitude: float
    longitude: float
    event_time: datetime
    image_url: str
    status: str
    is_priority: bool
    contact_hint: str
    created_at: datetime
    updated_at: datetime
    distance_km: Optional[float] = None
    match_count: int = 0
    claim_count: int = 0
    reporter: UserPublic


class MatchBreakdown(BaseModel):
    category: float
    brand: float
    color: float
    description: float
    location: float
    time: float


class ItemMatchOut(BaseModel):
    id: int
    lost_item_id: int
    found_item_id: int
    overall_score: float
    distance_km: float
    breakdown: MatchBreakdown
    reasons: list[str]
    status: str
    created_at: datetime
    counterpart: ItemOut


class ItemCreateResponse(BaseModel):
    item: ItemOut
    matches: list[ItemMatchOut]
    points_awarded: int = 0
    new_badges: list[str] = []


class ClaimCreate(BaseModel):
    item_id: int
    verification_answer: str = Field(..., min_length=2, max_length=1000)
    proof_note: str = Field(default="", max_length=1000)


class ClaimReview(BaseModel):
    status: str = Field(..., pattern="^(approved|rejected|recovered)$")
    reviewer_note: str = Field(default="", max_length=500)


class ClaimOut(BaseModel):
    id: int
    item_id: int
    claimant_id: int
    verification_answer: str
    proof_note: str
    match_hint: float
    status: str
    reviewer_note: str
    created_at: datetime
    resolved_at: Optional[datetime] = None
    claimant: UserPublic
    item_title: str
    item_report_type: str
    item_status: str
    item_image_url: str
    item_location_name: str
    is_owner_view: bool = False


class NotificationOut(BaseModel):
    id: int
    kind: str
    title: str
    message: str
    item_id: Optional[int] = None
    match_id: Optional[int] = None
    claim_id: Optional[int] = None
    score: Optional[float] = None
    distance_km: Optional[float] = None
    is_priority: bool
    is_read: bool
    created_at: datetime


class RadarPreferencesUpdate(BaseModel):
    radar_enabled: bool
    radar_radius_km: float = Field(..., ge=0.2, le=50.0)
    radar_categories: list[str] = []
    priority_alerts_only: bool = False


class LeaderboardEntry(BaseModel):
    rank: int
    user: UserPublic
    points_this_month: int
    total_badges: int


class PointEventOut(BaseModel):
    id: int
    points: int
    reason: str
    item_id: Optional[int] = None
    created_at: datetime


class CommunityStats(BaseModel):
    total_reports: int
    active_lost: int
    active_found: int
    recovered_count: int
    recovery_rate: float
    active_matches: int
    community_members: int
    total_good_samaritan_points: int
