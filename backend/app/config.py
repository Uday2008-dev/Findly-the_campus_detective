"""Application configuration loaded from environment variables."""
from pathlib import Path
import os

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOADS_DIR = BASE_DIR / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)


def _load_dotenv(env_path: Path) -> None:
    if not env_path.exists():
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        os.environ.setdefault(key.strip(), val.strip().strip('"').strip("'"))


_load_dotenv(BASE_DIR / ".env")


class Settings:
    APP_NAME: str = "FINDLY API"
    APP_VERSION: str = "1.0.0"

    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{(BASE_DIR / 'findly.db').as_posix()}")

    JWT_SECRET: str = os.getenv("JWT_SECRET", "findly-dev-secret-key-please-rotate-in-prod-9f2a4c")
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_HOURS: int = int(os.getenv("JWT_EXPIRE_HOURS", "72"))

    # Optional external integrations
    FIREBASE_CREDENTIALS_PATH: str = os.getenv("FIREBASE_CREDENTIALS_PATH", "")
    FIREBASE_PROJECT_ID: str = os.getenv("FIREBASE_PROJECT_ID", "")

    CLOUDINARY_CLOUD_NAME: str = os.getenv("CLOUDINARY_CLOUD_NAME", "")
    CLOUDINARY_API_KEY: str = os.getenv("CLOUDINARY_API_KEY", "")
    CLOUDINARY_API_SECRET: str = os.getenv("CLOUDINARY_API_SECRET", "")

    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
        ).split(",")
        if origin.strip()
    ]

    # Matching Engine thresholds
    MATCH_MIN_SCORE: float = float(os.getenv("MATCH_MIN_SCORE", "0.42"))
    DEFAULT_RADAR_RADIUS_KM: float = float(os.getenv("DEFAULT_RADAR_RADIUS_KM", "5.0"))

    # Default campus map center (IIT Patna — Bihta campus)
    DEFAULT_LAT: float = 25.5368
    DEFAULT_LNG: float = 84.8512

    @property
    def is_postgres(self) -> bool:
        return self.DATABASE_URL.startswith("postgresql")

    @property
    def has_cloudinary(self) -> bool:
        return bool(self.CLOUDINARY_CLOUD_NAME and self.CLOUDINARY_API_KEY and self.CLOUDINARY_API_SECRET)

    @property
    def has_firebase(self) -> bool:
        return bool(self.FIREBASE_CREDENTIALS_PATH or self.FIREBASE_PROJECT_ID)


settings = Settings()
