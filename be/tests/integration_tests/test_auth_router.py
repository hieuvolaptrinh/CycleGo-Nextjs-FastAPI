from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, text

from app.core.config import configs
from app.core.security import create_access_token, decode_jwt, verify_password
from app.core.session_policy import REFRESH_COOKIE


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
    assert client.get(paths[0], headers=headers).json()["code"] == "SESSION_INVALID"
    admin = client.post("/api/v1/auth/sign-in", json={
        "email": "rider@example.com", "password": "test-password", "remember_me": True,
    })
    assert "Max-Age" not in admin.headers["set-cookie"]
    headers = bearer(admin.json()["data"]["access_token"])
    for path in paths:
        assert client.get(path, headers=headers).status_code == 200
    with engine.begin() as connection:
        connection.execute(text("UPDATE users SET role='customer' WHERE id=:id"), {"id": user_id})
    engine.dispose()
    assert client.get(paths[0], headers=headers).status_code == 403


def refresh(client, token, attempt=None, *, version="v1"):
    return client.post(f"/api/{version}/auth/refresh", headers={
        "Cookie": f"{REFRESH_COOKIE}={token}", "X-Refresh-Attempt": attempt or str(uuid4()),
    })


def test_refresh_rotation_retry_reuse_and_logout(client, mail_outbox):
    assert register_verified(client, mail_outbox).status_code == 200
    signed_in = client.post("/api/v1/auth/sign-in", json={
        "email": "rider@example.com", "password": "test-password", "remember_me": True,
    })
    original = signed_in.json()["data"]
    assert "refresh_token" not in original
    assert "HttpOnly" in signed_in.headers["set-cookie"]
    assert "Max-Age" in signed_in.headers["set-cookie"]
    assert signed_in.headers["cache-control"] == "no-store"
    initial = signed_in.cookies[REFRESH_COOKIE]
    attempt = str(uuid4())
    with ThreadPoolExecutor(max_workers=2) as executor:
        requests = [executor.submit(refresh, client, initial, attempt, version=version) for version in ("v2", "v1")]
        first, retry = (request.result() for request in requests)
    assert first.status_code == 200, first.text
    successor = first.cookies[REFRESH_COOKIE]
    assert successor != initial
    assert first.json()["data"]["session_id"] == original["session_id"]
    assert retry.status_code == 200
    assert retry.cookies[REFRESH_COOKIE] == successor
    assert refresh(client, initial).status_code == 409

    engine = create_engine(configs.DATABASE_URI)
    try:
        with engine.begin() as connection:
            connection.execute(text("UPDATE used_refresh_tokens SET retry_until = :past"), {"past": datetime.utcnow() - timedelta(seconds=1)})
    finally:
        engine.dispose()
    assert refresh(client, initial).status_code == 401
    assert refresh(client, successor).status_code == 401
    assert client.get("/api/v1/auth/me", headers=bearer(original["access_token"])).json()["code"] == "SESSION_INVALID"

    new = client.post("/api/v1/auth/sign-in", json={"email": "rider@example.com", "password": "test-password"})
    new_cookie = new.cookies[REFRESH_COOKIE]
    response = client.post("/api/v1/auth/end-session", headers={"X-Session-Action": "logout"})
    assert response.status_code == 200
    assert "Max-Age=0" in response.headers["set-cookie"]
    assert refresh(client, new_cookie).status_code == 401


def test_refresh_does_not_extend_idle_but_activity_does(client, mail_outbox):
    response = register_verified(client, mail_outbox)
    token = response.cookies[REFRESH_COOKIE]
    session_id = response.json()["data"]["session_id"]
    engine = create_engine(configs.DATABASE_URI)
    try:
        soon = datetime.utcnow() + timedelta(minutes=1)
        with engine.begin() as connection:
            connection.execute(text("UPDATE auth_sessions SET idle_expires_at=:when WHERE id=:sid"), {"when": soon, "sid": session_id})
        renewed = refresh(client, token)
        assert renewed.status_code == 200
        with engine.begin() as connection:
            assert connection.execute(text("SELECT idle_expires_at FROM auth_sessions WHERE id=:sid"), {"sid": session_id}).scalar_one() == soon
        assert client.post("/api/v1/auth/activity", headers=bearer(renewed.json()["data"]["access_token"])).status_code == 204
        with engine.begin() as connection:
            assert connection.execute(text("SELECT idle_expires_at FROM auth_sessions WHERE id=:sid"), {"sid": session_id}).scalar_one() > soon
            connection.execute(text("UPDATE auth_sessions SET idle_expires_at=:when WHERE id=:sid"), {"when": datetime.utcnow() - timedelta(seconds=1), "sid": session_id})
        assert refresh(client, renewed.cookies[REFRESH_COOKIE]).status_code == 401
    finally:
        engine.dispose()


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
