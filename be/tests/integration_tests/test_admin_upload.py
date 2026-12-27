import pytest

from app.core.config import configs
from app.main import container, db
from app.model.user import User
from app.services.storage_service import MAX_IMAGE_SIZE_BYTES, StorageService

URL = "/api/v1/admin/uploads/images"
VALID_PNG = (
    b"\x89PNG\r\n\x1a\n"
    b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    b"\x00\x00\x00\x0cIDATx\x9cc`\x00\x00\x00\x02\x00\x01H\xaf\xa4q"
    b"\x00\x00\x00\x00IEND\xaeB`\x82"
)


class _StubMinio:
    def bucket_exists(self, bucket: str) -> bool:
        return True

    def make_bucket(self, bucket: str) -> None:
        return None

    def set_bucket_policy(self, bucket: str, policy: str) -> None:
        return None

    def put_object(self, bucket_name: str, object_name: str, data, length: int, content_type: str) -> None:
        data.read()


@pytest.fixture
def users(client, monkeypatch, mail_outbox):
    monkeypatch.setattr(configs, "SECRET_KEY", "upload-test-only-signing-key")
    result = {}
    for role in ("admin", "customer"):
        email = f"{role}@example.com"
        assert client.post("/api/v1/auth/sign-up", data={
            "email": email, "password": "test-password", "phone_number": "0123456789",
        }).status_code == 201
        verified = client.post("/api/v1/auth/verify-email", json={
            "email": email, "code": mail_outbox[-1]["code"],
        })
        assert verified.status_code == 200
        data = verified.json()["data"]
        with db.session() as session:
            user = session.get(User, data["user_info"]["id"])
            user.role = role
            session.commit()
        if role == "admin":
            data = client.post("/api/v1/auth/sign-in", json={
                "email": email, "password": "test-password",
            }).json()["data"]
        result[role] = {"Authorization": f"Bearer {data['access_token']}"}
    return result


@pytest.mark.parametrize("role,expected", [(None, 401), ("customer", 403)])
def test_upload_image_requires_admin(client, users, role, expected):
    headers = users[role] if role else {}
    response = client.post(URL, headers=headers, files={"file": ("bike.png", VALID_PNG, "image/png")})
    assert response.status_code == expected


def test_upload_image_validates_type_and_size(client, users):
    storage = StorageService(
        endpoint="localhost:9000",
        access_key="minio",
        secret_key="minio123",
        bucket="cyclego",
        public_url="https://cdn.cyclego.test",
        secure=False,
    )
    storage.client = _StubMinio()

    with container.storage_service.override(storage):
        ok = client.post(
            URL,
            headers=users["admin"],
            files={"file": ("bike.png", VALID_PNG, "image/png")},
        )
        assert ok.status_code == 201, ok.text
        assert ok.json()["data"]["url"].startswith("https://cdn.cyclego.test/cyclego/products/")

        non_image = client.post(
            URL,
            headers=users["admin"],
            files={"file": ("script.txt", b"hello", "text/plain")},
        )
        assert non_image.status_code == 422

        oversized = client.post(
            URL,
            headers=users["admin"],
            files={"file": ("big.png", VALID_PNG + b"0" * MAX_IMAGE_SIZE_BYTES, "image/png")},
        )
        assert oversized.status_code == 413
