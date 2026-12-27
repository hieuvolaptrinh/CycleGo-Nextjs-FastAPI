import json
from dataclasses import dataclass
from pathlib import Path
from uuid import uuid4

from fastapi import UploadFile
from minio import Minio
from minio.error import S3Error

from app.core.exceptions_handler import AppError, ValidationError

MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_IMAGE_TYPES: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
ALLOWED_IMAGE_EXTENSIONS: dict[str, str] = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


@dataclass(frozen=True)
class UploadedImageMeta:
    url: str
    content_type: str
    size_bytes: int
    filename: str | None


def detect_image_mime(header: bytes) -> str | None:
    if header.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        return "image/webp"
    return None


class StorageService:
    def __init__(
        self,
        endpoint: str,
        access_key: str,
        secret_key: str,
        bucket: str,
        public_url: str,
        secure: bool = False,
    ) -> None:
        self.bucket = bucket
        self.public_url = public_url.rstrip("/")
        self._bucket_ready = False
        self.client = Minio(
            endpoint=endpoint,
            access_key=access_key,
            secret_key=secret_key,
            secure=secure,
        )

    def validate_image(
        self, file: UploadFile, *, max_size_bytes: int = MAX_IMAGE_SIZE_BYTES
    ) -> tuple[str, int, str]:
        file.file.seek(0, 2)
        size = file.file.tell()
        file.file.seek(0)

        if size <= 0:
            raise ValidationError(
                "Tệp ảnh không được để trống.",
                errors=[{"field": "file", "message": "empty_image_file"}],
            )
        if size > max_size_bytes:
            max_mb = max_size_bytes // (1024 * 1024)
            raise AppError(
                413,
                "FILE_TOO_LARGE",
                f"Dung lượng ảnh vượt quá giới hạn {max_mb} MB.",
            )

        header = file.file.read(16)
        file.file.seek(0)

        detected_type = detect_image_mime(header)
        declared_type = (file.content_type or "").split(";")[0].strip().lower()
        if declared_type == "image/jpg":
            declared_type = "image/jpeg"

        if detected_type is None:
            raise ValidationError(
                "Chỉ hỗ trợ tệp ảnh định dạng JPG, PNG hoặc WebP.",
                errors=[{"field": "file", "message": "unsupported_image_type"}],
            )

        if (
            declared_type
            and declared_type != "application/octet-stream"
            and declared_type != detected_type
        ):
            raise ValidationError(
                "Định dạng tệp ảnh không hợp lệ hoặc không khớp nội dung.",
                errors=[{"field": "file", "message": "mismatched_image_type"}],
            )

        raw_extension = Path(file.filename or "").suffix.lower()
        if raw_extension and ALLOWED_IMAGE_EXTENSIONS.get(raw_extension) == detected_type:
            extension = raw_extension
        else:
            extension = ALLOWED_IMAGE_TYPES[detected_type]

        return detected_type, size, extension

    def upload_image_with_meta(
        self,
        file: UploadFile,
        folder: str,
        *,
        max_size_bytes: int = MAX_IMAGE_SIZE_BYTES,
    ) -> UploadedImageMeta:
        content_type, size, extension = self.validate_image(
            file, max_size_bytes=max_size_bytes
        )
        object_name = f"{folder}/{uuid4().hex}{extension}"
        try:
            self._ensure_public_bucket()
            self.client.put_object(
                bucket_name=self.bucket,
                object_name=object_name,
                data=file.file,
                length=size,
                content_type=content_type,
            )
        except (S3Error, OSError) as exc:
            raise AppError(502, "STORAGE_ERROR", "Unable to store image") from exc

        return UploadedImageMeta(
            url=f"{self.public_url}/{self.bucket}/{object_name}",
            content_type=content_type,
            size_bytes=size,
            filename=Path(file.filename).name if file.filename else None,
        )

    def upload_image(
        self,
        file: UploadFile,
        folder: str,
        *,
        max_size_bytes: int = MAX_IMAGE_SIZE_BYTES,
    ) -> str:
        return self.upload_image_with_meta(
            file, folder, max_size_bytes=max_size_bytes
        ).url

    def _ensure_public_bucket(self) -> None:
        if self._bucket_ready:
            return
        if not self.client.bucket_exists(self.bucket):
            self.client.make_bucket(self.bucket)

        policy = {
            "Version": "2012-10-17",
            "Statement": [
                {
                    "Effect": "Allow",
                    "Principal": {"AWS": ["*"]},
                    "Action": ["s3:GetObject"],
                    "Resource": [f"arn:aws:s3:::{self.bucket}/*"],
                }
            ],
        }
        self.client.set_bucket_policy(self.bucket, json.dumps(policy))
        self._bucket_ready = True
