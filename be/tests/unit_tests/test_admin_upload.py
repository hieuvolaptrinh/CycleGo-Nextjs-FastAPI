import io

import pytest
from fastapi import UploadFile
from fastapi.testclient import TestClient
from starlette.datastructures import Headers

from app.core.dependencies import get_admin_user, get_current_user
from app.core.exceptions_handler import AppError, ValidationError
from app.main import app, container
from app.model.user import User
from app.services.storage_service import MAX_IMAGE_SIZE_BYTES, StorageService

URL = "/api/v1/admin/uploads/images"

VALID_PNG = (
    b"\x89PNG\r\n\x1a\n"
    b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    b"\x00\x00\x00\x0cIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q"
    b"\x00\x00\x00\x00IEND\xaeB`\x82"
)
VALID_JPEG = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00\xff\xd9"
VALID_WEBP = b"RIFF\x18\x00\x00\x00WEBPVP8 \x0c\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00"


class FakeMinio:
    def __init__(self) -> None:
        self.uploads: list[dict] = []
        self.bucket_created = False

    def bucket_exists(self, bucket: str) -> bool:
        return self.bucket_created

    def make_bucket(self, bucket: str) -> None:
        self.bucket_created = True

    def set_bucket_policy(self, bucket: str, policy: str) -> None:
        return None

    def put_object(self, bucket_name: str, object_name: str, data, length: int, content_type: str) -> None:
        self.uploads.append({
            "bucket": bucket_name,
            "object_name": object_name,
            "bytes": data.read(),
            "length": length,
            "content_type": content_type,
        })


def _make_storage() -> tuple[StorageService, FakeMinio]:
    service = StorageService(
        endpoint="localhost:9000",
        access_key="minio",
        secret_key="minio123",
        bucket="cyclego",
        public_url="https://cdn.cyclego.test",
        secure=False,
    )
    fake = FakeMinio()
    service.client = fake
    return service, fake


def _upload_file(content: bytes, filename: str, content_type: str) -> UploadFile:
    return UploadFile(
        file=io.BytesIO(content),
        filename=filename,
        headers=Headers({"content-type": content_type}),
    )


@pytest.mark.parametrize(
    "payload,filename,content_type,expected_ext",
    [
        (VALID_PNG, "bike.png", "image/png", ".png"),
        (VALID_JPEG, "bike.jpg", "image/jpeg", ".jpg"),
        (VALID_WEBP, "bike.webp", "image/webp", ".webp"),
    ],
)
def test_storage_service_accepts_valid_images(payload, filename, content_type, expected_ext):
    storage, fake = _make_storage()
    result = storage.upload_image_with_meta(_upload_file(payload, filename, content_type), "products")
    assert result.url.startswith("https://cdn.cyclego.test/cyclego/products/")
    assert result.url.endswith(expected_ext)
    assert result.content_type == content_type
    assert result.size_bytes == len(payload)
    assert result.filename == filename
    assert len(fake.uploads) == 1
    assert fake.uploads[0]["bytes"] == payload


def test_storage_service_rejects_empty_oversized_and_non_image_files():
    storage, fake = _make_storage()

    with pytest.raises(ValidationError):
        storage.upload_image_with_meta(_upload_file(b"", "empty.png", "image/png"), "products")

    oversized = VALID_PNG + (b"0" * MAX_IMAGE_SIZE_BYTES)
    with pytest.raises(AppError) as exc_info:
        storage.upload_image_with_meta(_upload_file(oversized, "huge.png", "image/png"), "products")
    assert exc_info.value.status_code == 413

    with pytest.raises(ValidationError):
        storage.upload_image_with_meta(_upload_file(b"not an image", "notes.txt", "text/plain"), "products")

    with pytest.raises(ValidationError):
        storage.upload_image_with_meta(_upload_file(b"%PDF-1.7", "fake.png", "image/png"), "products")

    with pytest.raises(ValidationError):
        storage.upload_image_with_meta(_upload_file(VALID_PNG, "mismatch.jpg", "image/jpeg"), "products")

    assert fake.uploads == []


def test_admin_upload_endpoint_enforces_roles_and_validation():
    storage, fake = _make_storage()
    admin_user = User(id=1, email="admin@example.com", password="x", role="admin")
    customer_user = User(id=2, email="customer@example.com", password="x", role="customer")

    with container.storage_service.override(storage):
        client = TestClient(app)
        try:
            # Unauthenticated -> 401
            resp_guest = client.post(URL, files={"file": ("bike.png", VALID_PNG, "image/png")})
            assert resp_guest.status_code == 401

            # Customer -> 403
            app.dependency_overrides[get_current_user] = lambda: customer_user
            resp_customer = client.post(URL, files={"file": ("bike.png", VALID_PNG, "image/png")})
            assert resp_customer.status_code == 403

            # Admin -> 201 for valid image
            app.dependency_overrides[get_admin_user] = lambda: admin_user
            resp_ok = client.post(URL, files={"file": ("bike.png", VALID_PNG, "image/png")})
            assert resp_ok.status_code == 201, resp_ok.text
            body = resp_ok.json()["data"]
            assert body["url"].startswith("https://cdn.cyclego.test/cyclego/products/")
            assert body["content_type"] == "image/png"
            assert body["size_bytes"] == len(VALID_PNG)
            assert body["filename"] == "bike.png"
            assert len(fake.uploads) == 1

            # Admin + non-image -> 422
            resp_bad = client.post(URL, files={"file": ("doc.txt", b"hello", "text/plain")})
            assert resp_bad.status_code == 422

            # Admin + oversized -> 413
            oversized = VALID_PNG + (b"0" * MAX_IMAGE_SIZE_BYTES)
            resp_big = client.post(URL, files={"file": ("big.png", oversized, "image/png")})
            assert resp_big.status_code == 413
        finally:
            app.dependency_overrides.clear()
