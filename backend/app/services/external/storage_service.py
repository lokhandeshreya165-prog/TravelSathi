import uuid
from pathlib import Path
from typing import Dict

import boto3
from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings

settings = get_settings()

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}


class StorageService:
    """Handles validated file uploads locally or via AWS S3 presigned URLs."""

    @staticmethod
    def validate_image_metadata(filename: str, content_type: str | None) -> str:
        ext = Path(filename or "").suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported file extension '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
            )
        if content_type and content_type.lower() not in ALLOWED_MIME_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unsupported MIME type '{content_type}'.",
            )
        return ext

    @classmethod
    def create_presigned_upload(cls, filename: str, content_type: str, folder: str = "uploads") -> Dict[str, str | bool]:
        ext = cls.validate_image_metadata(filename, content_type)
        key = f"{folder}/{uuid.uuid4().hex}{ext}"

        if settings.AWS_ENABLED and settings.AWS_ACCESS_KEY_ID and settings.AWS_SECRET_ACCESS_KEY:
            s3 = boto3.client(
                "s3",
                region_name=settings.AWS_REGION,
                aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
                aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            )
            upload_url = s3.generate_presigned_url(
                "put_object",
                Params={"Bucket": settings.AWS_S3_BUCKET, "Key": key, "ContentType": content_type},
                ExpiresIn=300,
            )
            public_url = (
                f"https://{settings.AWS_CLOUDFRONT_DOMAIN}/{key}"
                if settings.AWS_CLOUDFRONT_DOMAIN
                else f"https://{settings.AWS_S3_BUCKET}.s3.{settings.AWS_REGION}.amazonaws.com/{key}"
            )
            return {"mode": "s3", "upload_url": upload_url, "public_url": public_url, "key": key}

        return {
            "mode": "local",
            "upload_url": "/api/v1/users/me/avatar",
            "public_url": "",
            "key": key,
            "note": "AWS S3 disabled in local mode; upload directly via multipart endpoint.",
        }

    @classmethod
    async def save_local_upload(cls, file: UploadFile, subfolder: str = "avatars") -> str:
        ext = cls.validate_image_metadata(file.filename or "upload.jpg", file.content_type)
        data = await file.read()
        max_bytes = settings.UPLOAD_MAX_SIZE_MB * 1024 * 1024
        if len(data) > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"File exceeds maximum allowed size of {settings.UPLOAD_MAX_SIZE_MB} MB.",
            )
        upload_root = Path(settings.LOCAL_UPLOAD_DIR) / subfolder
        upload_root.mkdir(parents=True, exist_ok=True)
        fname = f"{uuid.uuid4().hex}{ext}"
        dest = upload_root / fname
        dest.write_bytes(data)
        return f"/uploads/{subfolder}/{fname}"
