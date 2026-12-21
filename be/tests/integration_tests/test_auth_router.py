from datetime import timedelta

import pytest
from sqlalchemy import create_engine, text

from app.core.config import configs
from app.core.security import create_access_token, decode_jwt, verify_password


@pytest.fixture(autouse=True)
def auth_key(monkeypatch, mail_outbox):
    monkeypatch.setattr(configs, "SECRET_KEY", "jwt-key-for-tests")


def register(client, email="rider@example.com", **extra):
    return client.post("/api/v1/auth/sign-up", data={
        "email": email, "password": "test-password", "phone_number": "0123456789", **extra,
    })


def register_verified(client, mail_outbox):
    assert register(client).status_code == 201
    return client.post("/api/v1/auth/verify-email", json={
        "email": "rider@example.com", "code": mail_outbox[-1]["code"],
    })


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def test_sign_up_and_sign_in(client, mail_outbox):
    response = register(client, full_name="Rider", role="admin")
    assert response.status_code == 201
    assert "access_token" not in response.json()["data"]
    response = client.post("/api/v1/auth/verify-email", json={
        "email": "rider@example.com", "code": mail_outbox[-1]["code"],
    })
    assert response.status_code == 200
    registered = response.json()["data"]["user_info"]
    assert registered["email"] == "rider@example.com"
    assert registered["full_name"] == "Rider"
    assert registered["role"] == "customer"
    assert "password" not in registered
    engine = create_engine(configs.DATABASE_URI)
    with engine.connect() as connection:
        hashed = connection.execute(text("SELECT password_hash FROM users WHERE id=:id"), {"id": registered["id"]}).scalar_one()
    engine.dispose()
    assert hashed != "test-password" and verify_password("test-password", hashed)
    response = client.post("/api/v1/auth/sign-in", json={"email": " RIDER@example.com ", "password": "test-password"})
    assert response.status_code == 200
    signed_in = response.json()["data"]
    assert signed_in["user_info"] == registered
    assert client.get("/api/v1/auth/me", headers=bearer(signed_in["access_token"])).status_code == 200


def test_duplicate_email(client):
    assert register(client).status_code == 201
    response = register(client, " RIDER@example.com ")
    assert response.status_code == 400
    assert response.json()["message"] == "Email is already registered"


@pytest.mark.parametrize("email,password", [
    ("rider@example.com", "wrong-password"), ("missing@example.com", "test-password"),
])
def test_incorrect_credentials(client, email, password):
    register(client)
    response = client.post("/api/v1/auth/sign-in", json={"email": email, "password": password})
    assert response.status_code == 403
    assert response.json()["message"] == "Incorrect email or password"


def test_logout_revokes_only_current_session(client, mail_outbox):
    first = register_verified(client, mail_outbox).json()["data"]["access_token"]
    second = client.post("/api/v1/auth/sign-in", json={"email": "rider@example.com", "password": "test-password"}).json()["data"]["access_token"]
    assert first != second
    assert client.post("/api/v1/auth/sign-out", headers=bearer(first)).status_code == 200
    for path in ("/api/v1/auth/me", "/api/v1/user/me", "/api/v2/auth/me"):
        assert client.get(path, headers=bearer(first)).status_code == 403
        assert client.get(path, headers=bearer(second)).status_code == 200
    assert client.post("/api/v1/auth/sign-out", headers=bearer(first)).status_code == 403


def test_missing_invalid_expired_and_legacy_tokens(client, mail_outbox):
    for path in ("/api/v1/auth/me", "/api/v1/auth/admin/me", "/api/v1/user/1"):
        assert client.get(path).status_code in (401, 403)
        assert client.get(path, headers=bearer("invalid")).status_code == 401
    token = register_verified(client, mail_outbox).json()["data"]["access_token"]
    payload = decode_jwt(token)
    payload.pop("exp")
    expired, _ = create_access_token(payload, timedelta(seconds=-1))
    assert client.get("/api/v1/auth/me", headers=bearer(expired)).status_code == 401
    payload.pop("sid")
    legacy, _ = create_access_token(payload)
    assert client.get("/api/v1/auth/me", headers=bearer(legacy)).status_code == 403


def test_admin_role_is_checked_in_database(client, mail_outbox):
    result = register_verified(client, mail_outbox).json()["data"]
    headers = bearer(result["access_token"])
    user_id = result["user_info"]["id"]
    paths = ("/api/v1/auth/admin/me", f"/api/v1/user/{user_id}")
    for path in paths:
        assert client.get(path, headers=headers).status_code == 403
    engine = create_engine(configs.DATABASE_URI)
    with engine.begin() as connection:
        connection.execute(text("UPDATE users SET role='admin' WHERE id=:id"), {"id": user_id})
    for path in paths:
        assert client.get(path, headers=headers).status_code == 200
    with engine.begin() as connection:
        connection.execute(text("UPDATE users SET role='customer' WHERE id=:id"), {"id": user_id})
    engine.dispose()
    assert client.get(paths[0], headers=headers).status_code == 403


@pytest.mark.parametrize("password", ["short", "a" * 73, "é" * 37])
def test_invalid_password_is_validation_error(client, password):
    response = register(client, password=password)
    assert response.status_code == 422


def test_v2_contract_and_openapi(client, mail_outbox):
    response = client.post("/api/v2/auth/sign-up", json={
        "email": "v2@example.com", "password": "test-password", "phone_number": "0123456789",
    })
    assert response.status_code == 200
    assert "access_token" not in response.json()["data"]
    response = client.post("/api/v2/auth/verify-email", json={
        "email": "v2@example.com", "code": mail_outbox[-1]["code"],
    })
    token = response.json()["data"]["access_token"]
    assert client.get("/api/v2/auth/me", headers=bearer(token)).status_code == 200
    schema = client.get("/api/openapi.json").json()
    assert "/api/v1/auth/sign-out" in schema["paths"]
    assert schema["paths"]["/api/v1/auth/admin/me"]["get"]["security"]


def test_missing_signing_key_does_not_create_account(client, monkeypatch):
    monkeypatch.setattr(configs, "SECRET_KEY", "")
    assert register(client).status_code == 503
    monkeypatch.setattr(configs, "SECRET_KEY", "jwt-key-for-tests")
    assert register(client).status_code == 201
