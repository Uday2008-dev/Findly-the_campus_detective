"""FINDLY FastAPI Application Entrypoint."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import UPLOADS_DIR, settings
from app.database import Base, SessionLocal, engine
from app.routers import auth, claims, community, items, radar
from app.seed import seed_database


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Smart, location-aware Lost & Found platform with Matching Engine and Notification Radar.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")

app.include_router(auth.router)
app.include_router(items.router)
app.include_router(claims.router)
app.include_router(radar.router)
app.include_router(community.router)


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "findly-api",
        "version": settings.APP_VERSION,
        "database": "postgresql" if settings.is_postgres else "sqlite",
        "firebase_configured": settings.has_firebase,
        "cloudinary_configured": settings.has_cloudinary,
    }
