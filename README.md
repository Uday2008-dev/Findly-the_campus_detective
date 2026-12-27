# FINDLY — Lost. Found. Connected.

A full-stack, location-aware Lost & Found platform featuring an **Interactive Leaflet Map**, **6-Factor Smart Item Matching Engine**, **Real-time Notification Radar** (WebSocket + FCM hook), **Secure Ownership Verification**, and **Good Samaritan Score & Leaderboard**.

## Quick Start (Zero-Config Local Mode)

Both the FastAPI backend and React frontend run immediately using local SQLite, built-in secure `scrypt` + JWT auth, WebSocket Notification Radar, and local image uploads (`backend/uploads/`).

### 1. Run Backend (FastAPI)
```powershell
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
API docs: `http://127.0.0.1:8000/docs`

### 2. Run Frontend (React + TypeScript + Tailwind + Leaflet)
```powershell
cd frontend
npm run dev
```
Open: `http://localhost:5173`

Or run both together on Windows with `.\start.ps1`.

### Demo Accounts
Password for all seeded demo accounts is `findly123`:
- `aarav@findly.app` — Trusted Beacon (365 pts)
- `priya@findly.app` — Campus Guardian (240 pts)
- `rohan@findly.app` — Kind Neighbor (145 pts)
- `ananya@findly.app` — Active Finder (85 pts)

## Architecture

```
findly/
├── docker-compose.yml        # Optional PostgreSQL 16 + PostGIS 3.4 container
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI entrypoint, CORS, /uploads static, auto-seed
│   │   ├── config.py         # Env config (DATABASE_URL, Firebase, Cloudinary)
│   │   ├── database.py       # SQLAlchemy (SQLite default, Postgres/PostGIS ready)
│   │   ├── models.py         # User, Item, ItemMatch, Claim, Notification, PointLedger
│   │   ├── security.py       # scrypt password hashing + HS256 JWT + Firebase hook
│   │   ├── seed.py           # Realistic campus Lost & Found seed data
│   │   ├── services/
│   │   │   ├── geo.py        # Haversine distance, bbox filtering, PostGIS SQL helper
│   │   │   ├── matching.py   # 6-factor Smart Matching Engine
│   │   │   ├── radar.py      # WebSocket Radar hub + FCM push hook
│   │   │   ├── reputation.py # Good Samaritan points, ranks & badges
│   │   │   └── storage.py    # Cloudinary upload hook + local fallback
│   │   └── routers/          # auth, items, claims, radar, community
└── frontend/
    └── src/
        ├── components/       # InteractiveMap (Leaflet), ItemCard, MatchScoreBar, AuthModal, NotificationsDrawer, ItemDetailModal
        ├── pages/            # ExplorePage, ReportItemPage, RadarPage, ClaimsPage, LeaderboardPage
        └── lib/              # api.ts (REST + WebSocket client), constants.ts
```

## Switching to Production Integrations

Copy `backend/.env.example` to `backend/.env` and configure any of:
- **PostgreSQL + PostGIS**: run `docker compose up -d` and set `DATABASE_URL=postgresql+psycopg://findly:findly_dev_password@localhost:5432/findly`. See `POSTGIS_SCHEMA_SQL` in `backend/app/services/geo.py` to add the GiST spatial index.
- **Firebase Auth & Cloud Messaging**: set `FIREBASE_CREDENTIALS_PATH` and `FIREBASE_PROJECT_ID` (and install `firebase-admin`).
- **Cloudinary Image Storage**: set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` (and install `cloudinary`).

## Smart Item Matching Weights

| Dimension | Weight | Method |
|---|---|---|
| Category | 22% | Exact + related-category affinity |
| Description | 20% | Jaccard + overlap + fuzzy token match |
| Location Proximity | 17% | Exponential decay over Haversine distance |
| Color | 16% | Exact + color-family synonym matching |
| Brand | 15% | Exact, substring & SequenceMatcher fuzzy score |
| Time | 10% | Asymmetric decay favoring found-after-lost |
