"""Image storage service: Cloudinary when configured, local /uploads fallback."""
from pathlib import Path
import uuid

from fastapi import HTTPException, UploadFile

from app.config import UPLOADS_DIR, settings

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MAX_FILE_SIZE_BYTES = 8 * 1024 * 1024  # 8 MB


async def save_image_upload(file: UploadFile) -> str:
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported image format. Please upload JPG, PNG, WebP, or GIF.",
        )

    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty file uploaded.")
    if len(data) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="Image size exceeds 8 MB limit.")

    # Optional Cloudinary upload when credentials are provided
    if settings.has_cloudinary:
        try:
            import cloudinary
            import cloudinary.uploader

            cloudinary.config(
                cloud_name=settings.CLOUDINARY_CLOUD_NAME,
                api_key=settings.CLOUDINARY_API_KEY,
                api_secret=settings.CLOUDINARY_API_SECRET,
                secure=True,
            )
            result = cloudinary.uploader.upload(data, folder="findly/items", resource_type="image")
            if result.get("secure_url"):
                return result["secure_url"]
        except Exception as exc:
            # Fall back to local disk rather than failing the user's report
            print(f"[storage] Cloudinary upload failed, using local fallback: {exc}")

    filename = f"{uuid.uuid4().hex}{ext}"
    target = UPLOADS_DIR / filename
    target.write_bytes(data)
    return f"/uploads/{filename}"
