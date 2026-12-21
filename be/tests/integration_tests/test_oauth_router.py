from datetime import datetime, timedelta
from urllib.parse import parse_qs, urlsplit
import pytest
from sqlalchemy import create_engine, text
from app.core.config import configs
from app.services.oauth_service import OAuthService


@pytest.fixture(autouse=True)
def oauth_settings(monkeypatch, mail_outbox):
    monkeypatch.setattr(configs, "SECRET_KEY", "test-oauth-key")
    monkeypatch.setattr(configs, "OAUTH_FRONTEND_CALLBACK_URL", "http://localhost:3000/auth/callback")
    monkeypatch.setattr(configs, "FACEBOOK_GRAPH_VERSION", "v23.0")
    for provider in ("GOOGLE", "FACEBOOK"):
        monkeypatch.setattr(configs, provider + "_CLIENT_ID", "test-client")
        monkeypatch.setattr(configs, provider + "_CLIENT_SECRET", "test-secret")
        monkeypatch.setattr(configs, provider + "_REDIRECT_URI", f"http://localhost/api/v1/auth/oauth/{provider.lower()}/callback")


def start(client, provider):
    response = client.get(f"/api/v1/auth/oauth/{provider}/login", follow_redirects=False)
    assert response.status_code == 302
    assert "HttpOnly" in response.headers["set-cookie"]
    return parse_qs(urlsplit(response.headers["location"]).query)["state"][0]


def finish(client, provider, state, **params):
    return client.get(f"/api/v1/auth/oauth/{provider}/callback", params={"state": state, **params}, follow_redirects=False)


def exchange(client, provider, redirect):
    fragment = parse_qs(urlsplit(redirect.headers["location"]).fragment)
    return client.post(f"/api/v1/auth/oauth/{provider}/exchange", json={"code": fragment["code"][0]})


@pytest.mark.parametrize("provider", ["google", "facebook"])
def test_social_login_repeat_logout_and_no_email(client, monkeypatch, provider):
    profile = {"sub" if provider == "google" else "id": "subject-1", "name": "Original"}
    monkeypatch.setattr(OAuthService, "fetch_profile", lambda *args: profile)
    state = start(client, provider)
    response = finish(client, provider, state, code="provider-code")
    assert response.status_code == 302
    assert "access_token" not in response.headers["location"]
    result = exchange(client, provider, response)
    assert result.status_code == 200
    assert result.headers["cache-control"] == "no-store"
    first = result.json()["data"]
    assert first["user_info"]["email"] is None
    assert first["user_info"]["role"] == "customer"
    assert exchange(client, provider, response).status_code == 403
    profile["name"] = "Changed at provider"
    result = exchange(client, provider, finish(client, provider, start(client, provider), code="new-code"))
    second = result.json()["data"]
    assert first["user_info"] == second["user_info"]
    headers = {"Authorization": "Bearer " + second["access_token"]}
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 200
    assert client.get("/api/v1/auth/admin/me", headers=headers).status_code == 403
    assert client.post("/api/v1/auth/sign-out", headers=headers).status_code == 200
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 403


@pytest.mark.parametrize("provider", ["google", "facebook"])
def test_cancel_retry_state_replay_and_expiry(client, provider):
    state = start(client, provider)
    assert finish(client, provider, "wrong", error="access_denied").status_code == 403
    cancelled = finish(client, provider, state, error="access_denied")
    assert cancelled.status_code == 302
    assert "error=access_denied" in cancelled.headers["location"]
    assert finish(client, provider, state, code="replay").status_code == 403
    state = start(client, provider)
    engine = create_engine(configs.DATABASE_URI)
    with engine.begin() as connection:
        connection.execute(text("UPDATE oauth_tickets SET expires_at=:expiry WHERE id=:id"),
            {"expiry": datetime.utcnow() - timedelta(seconds=1), "id": state})
    engine.dispose()
    assert finish(client, provider, state, code="expired").status_code == 403


def test_missing_configuration_and_openapi(client, monkeypatch):
    monkeypatch.setattr(configs, "GOOGLE_CLIENT_SECRET", "")
    assert client.get("/api/v1/auth/oauth/google/login").status_code == 503
    assert client.get("/api/v1/auth/oauth/unknown/login").status_code == 422
    schema = client.get("/api/openapi.json").json()
    assert "/api/v1/auth/oauth/{provider}/exchange" in schema["paths"]


def test_provider_failure_does_not_create_user(client, monkeypatch):
    from app.core.exceptions_handler import AppError
    def fail(*args):
        raise AppError(502, "OAUTH_PROVIDER_FAILED", "OAuth provider request failed")
    monkeypatch.setattr(OAuthService, "fetch_profile", fail)
    state = start(client, "google")
    assert finish(client, "google", state, code="bad").status_code == 502
    assert client.post("/api/v1/auth/oauth/google/exchange", json={"code": "fake"}).status_code == 403


@pytest.mark.parametrize("provider", ["google", "facebook"])
def test_http_exchange_and_expired_grant(client, monkeypatch, provider):
    import httpx
    original = httpx.Client
    def handle(request):
        if request.method == "POST":
            assert b"client_secret=test-secret" in request.content
            return httpx.Response(200, json={"access_token": "provider-token"})
        assert request.headers["Authorization"] == "Bearer provider-token"
        return httpx.Response(200, json={"sub" if provider == "google" else "id": "http-user", "email": "rider@example.com"})
    monkeypatch.setattr("app.services.oauth_service.httpx.Client",
        lambda **kwargs: original(transport=httpx.MockTransport(handle), **kwargs))
    response = finish(client, provider, start(client, provider), code="provider-code")
    assert response.status_code == 302
    engine = create_engine(configs.DATABASE_URI)
    with engine.begin() as connection:
        connection.execute(text("UPDATE oauth_tickets SET expires_at=:expiry WHERE kind='grant'"),
            {"expiry": datetime.utcnow() - timedelta(seconds=1)})
    engine.dispose()
    assert exchange(client, provider, response).status_code == 403


def test_oauth_does_not_merge_local_email(client, monkeypatch, mail_outbox):
    assert client.post("/api/v1/auth/sign-up", data={"email": "same@example.com",
        "password": "test-password", "phone_number": "0123456789"}).status_code == 201
    local = client.post("/api/v1/auth/verify-email", json={"email": "same@example.com",
        "code": mail_outbox[-1]["code"]}).json()["data"]["user_info"]
    monkeypatch.setattr(OAuthService, "fetch_profile", lambda *args: {"sub": "social-id", "email": "same@example.com"})
    social = exchange(client, "google", finish(client, "google", start(client, "google"), code="ok")).json()["data"]["user_info"]
    assert social["id"] != local["id"]
    assert client.post("/api/v1/auth/sign-in", json={"email": "same@example.com", "password": "test-password"}).status_code == 200
