"""TK06/TK07 HTTP checks with real PostgreSQL, login sessions and isolated schemas.

Run with --noconftest; this fixture never drops application tables.
"""
import json
import os
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from threading import Barrier
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.schema import CreateSchema, DropSchema
from sqlmodel import SQLModel

from app.core.config import configs
from app.core.security import create_access_token
from app.main import app_creator
from app.model.auth_session import AuthSession
from app.model.email_code import EmailCode
from app.repository.email_code_repository import EmailCodeRepository
from app.services.mail_service import MailService
from app.model.admin_commerce import CustomerGroup
from app.model.user import User
from app.model.user_address import UserAddress
from app.repository.address_repository import AddressRepository
from app.repository.user_repository import UserRepository

ADDRESS = {"label": "Home", "recipient_name": "Nguyen An", "recipient_phone": "0901234567",
           "address_text": "12 Nguyen Van Bao", "city": "Ho Chi Minh City", "postal_code": "70000"}


@pytest.fixture
def account_api(monkeypatch):
    if configs.DB_HOST not in {"localhost", "127.0.0.1", "::1"} or not configs.DB_NAME.endswith("_test"):
        pytest.skip("Requires a dedicated local PostgreSQL database ending in _test")
    monkeypatch.setattr(configs, "SECRET_KEY", "tk06-local-test-signing-key")
    outbox = []
    monkeypatch.setattr(configs, "MAILTRAP_USER", "profile-smtp-test-user")
    monkeypatch.setattr(configs, "MAILTRAP_PASS", "profile-smtp-test-pass")
    monkeypatch.setattr(MailService, "send_code", lambda self, email, code, purpose: outbox.append(code))
    schema = f"profile_{uuid4().hex}"
    engine = create_engine(configs.DATABASE_URI, connect_args={"options": f"-c search_path={schema} -c lock_timeout=5000"})
    try:
        with engine.begin() as conn:
            conn.execute(CreateSchema(schema))
            models = (CustomerGroup, User, AuthSession, UserAddress, EmailCode)
            SQLModel.metadata.create_all(conn, tables=[m.__table__ for m in models])
        sessions = sessionmaker(engine, autoflush=False)
        container = app_creator.container
        with (container.user_repository.override(UserRepository(sessions)),
              container.address_repository.override(AddressRepository(sessions)),
              container.email_code_repository.override(EmailCodeRepository(sessions))):
            with TestClient(app_creator.app) as client:
                accounts = []
                for name, email in (("Nguyen An", "an@example.com"), ("Tran Binh", "binh@example.com")):
                    response = client.post("/api/v1/auth/sign-up", data={"full_name": name, "email": email,
                        "password": "sample-password", "phone_number": "0901234567"})
                    assert response.status_code == 201, response.text
                    response = client.post("/api/v1/auth/verify-email", json={"email": email, "code": outbox[-1]})
                    assert response.status_code == 200, response.text
                    data = response.json()["data"]
                    accounts.append(({"Authorization": f"Bearer {data['access_token']}"}, data["user_info"]["id"]))
                yield client, accounts, sessions
    finally:
        with engine.begin() as conn:
            conn.execute(DropSchema(schema, cascade=True, if_exists=True))
        engine.dispose()


def test_change_password_keeps_current_session_and_revokes_other_sessions(account_api):
    client, ((current, _), (other_account, _)), _sessions = account_api
    path = "/api/v1/user/me/password"
    sign_in = "/api/v1/auth/sign-in"
    old_credentials = {"email": "an@example.com", "password": "sample-password"}
    other_session = client.post(sign_in, json=old_credentials).json()["data"]["access_token"]
    other = {"Authorization": f"Bearer {other_session}"}
    assert client.post(path, json={"current_password": "sample-password", "new_password": "replacement-2026"}).status_code == 401
    assert client.post(path, headers=current, json={"current_password": "wrong-password", "new_password": "replacement-2026"}).status_code == 400
    for weak in ("short", "é" * 37):
        assert client.post(path, headers=current, json={"current_password": "sample-password", "new_password": weak}).status_code == 422
    assert client.get("/api/v1/user/me", headers=other).status_code == 200

    response = client.post(path, headers=current, json={"current_password": "sample-password", "new_password": "replacement-2026"})
    assert response.status_code == 204, response.text
    assert not response.content
    assert client.get("/api/v1/user/me", headers=current).status_code == 200
    assert client.get("/api/v1/user/me", headers=other).status_code == 403
    assert client.get("/api/v1/user/me", headers=other_account).status_code == 200
    assert client.post(sign_in, json=old_credentials).status_code == 403
    assert client.post(sign_in, json={**old_credentials, "password": "replacement-2026"}).status_code == 200


@pytest.mark.parametrize("provider", ["google", "facebook"])
def test_social_account_keeps_its_existing_login_method(account_api, provider):
    client, _accounts, sessions = account_api
    sid = uuid4().hex
    with sessions.begin() as session:
        user = User(auth_provider=provider, provider_subject=f"test-{provider}")
        session.add(user)
        session.flush()
        user_id = user.id
        deadline = datetime.utcnow() + timedelta(minutes=5)
        session.add(AuthSession(id=sid, user_id=user_id, expires_at=deadline, idle_expires_at=deadline,
                                role=user.role, remembered=False, refresh_hash="unused"))
    token, _ = create_access_token({"id": user_id, "sid": sid, "email": None, "purpose": "access"}, timedelta(minutes=5))
    headers = {"Authorization": f"Bearer {token}"}
    profile = client.get("/api/v1/auth/me", headers=headers).json()["data"]
    assert profile["auth_provider"] == provider
    assert "provider_subject" not in profile and "password" not in profile
    assert client.post("/api/v1/user/me/password", headers=headers, json={
        "current_password": "sample-password", "new_password": "replacement-2026",
    }).status_code == 400
    assert client.get("/api/v1/user/me", headers=headers).status_code == 200


def test_profile_addresses_checkout_and_two_accounts(account_api):
    client, ((an, an_id), (binh, binh_id)), sessions = account_api
    evidence = []

    def record(method, path, headers, **kwargs):
        response = client.request(method, path, headers=headers, **kwargs)
        evidence.append({"method": method, "path": path, "account": "An" if headers == an else "Binh",
            "status": response.status_code, "response": response.json() if response.content else None})
        return response

    response = record("PATCH", "/api/v1/user/me", an, json={"full_name": "  Nguyen An Updated  ", "phone_number": "0912345678"})
    assert response.status_code == 200
    assert response.json()["data"]["full_name"] == "Nguyen An Updated"
    assert "password" not in response.json()["data"]
    assert record("GET", "/api/v1/user/me", binh).json()["data"]["full_name"] == "Tran Binh"
    response = record("POST", "/api/v1/user/me/addresses", an, json=ADDRESS)
    assert response.status_code == 201
    address = response.json()["data"]
    assert address["is_default"] is True
    address_id = address["id"]
    assert record("GET", "/api/v1/user/me/addresses", an).json()["data"] == [address]
    assert record("GET", "/api/v1/user/me/addresses", binh).json()["data"] == []
    for method, kwargs in (("PATCH", {"json": {"recipient_name": "Intruder"}}), ("DELETE", {})):
        assert record(method, f"/api/v1/user/me/addresses/{address_id}", binh, **kwargs).status_code == 404
    assert record("GET", f"/api/v1/user/{an_id}", binh).status_code == 403
    assert record("PATCH", f"/api/v1/user/{an_id}", binh, json={"name": "Intruder"}).status_code == 403
    assert record("PATCH", "/api/v1/user/me", an, json={"phone_number": "abc"}).status_code == 422
    assert record("POST", "/api/v1/user/me/addresses", an, json={"label": "Missing"}).status_code == 422
    with sessions() as session:
        assert session.get(User, an_id).phone_number == "0912345678"
        assert session.get(User, binh_id).full_name == "Tran Binh"
        assert session.get(UserAddress, address_id).recipient_name == ADDRESS["recipient_name"]
    if os.getenv("TK06_EVIDENCE_PATH"):
        with open(os.environ["TK06_EVIDENCE_PATH"], "w", encoding="utf-8") as file:
            json.dump(evidence, file, indent=2, ensure_ascii=False)


@pytest.mark.parametrize("payload", [{}, {"full_name": "   "}, {"full_name": None}, {"phone_number": None},
    {"phone_number": "12"}, {"phone_number": "1234567abc"}, {"email": "invalid"}, {"email": None},
    {"role": "admin"}, {"user_id": 2}, {"full_name": "X" * 101}])
def test_invalid_profile_is_422(account_api, payload):
    client, ((headers, _), _), _ = account_api
    response = client.patch("/api/v1/user/me", headers=headers, json=payload)
    assert response.status_code == 422, response.text
    assert response.json()["errors"]


@pytest.mark.parametrize("payload", [{}, {"recipient_phone": "abc"}, {"city": " "}, {"recipient_name": None},
    {"is_default": None}, {"user_id": 2}])
def test_invalid_address_patch_is_422(account_api, payload):
    client, ((headers, _), _), _ = account_api
    address_id = client.post("/api/v1/user/me/addresses", headers=headers, json=ADDRESS).json()["data"]["id"]
    response = client.patch(f"/api/v1/user/me/addresses/{address_id}", headers=headers, json=payload)
    assert response.status_code == 422, response.text


def test_default_switch_delete_and_partial_update(account_api):
    client, ((headers, _), _), _ = account_api
    first = client.post("/api/v1/user/me/addresses", headers=headers, json=ADDRESS).json()["data"]
    second = client.post("/api/v1/user/me/addresses", headers=headers,
        json={**ADDRESS, "label": "Work", "is_default": True}).json()["data"]
    assert [row["id"] for row in client.get("/api/v1/user/me/addresses", headers=headers).json()["data"] if row["is_default"]] == [second["id"]]
    path = f"/api/v1/user/me/addresses/{first['id']}"
    response = client.patch(path, headers=headers, json={"is_default": True, "city": "Ha Noi"})
    assert response.status_code == 200, response.text
    assert response.json()["data"]["recipient_phone"] == ADDRESS["recipient_phone"]
    assert client.patch(path, headers=headers, json={"is_default": False}).status_code == 422
    assert client.delete(path, headers=headers).status_code == 204
    remaining = client.get("/api/v1/user/me/addresses", headers=headers).json()["data"]
    assert len(remaining) == 1 and remaining[0]["is_default"]
    assert client.delete(f"/api/v1/user/me/addresses/{second['id']}", headers=headers).status_code == 204
    assert client.get("/api/v1/user/me/addresses", headers=headers).json()["data"] == []


def test_duplicate_email_rolls_back_and_auth_is_required(account_api):
    client, ((headers, _), _), _ = account_api
    response = client.patch("/api/v1/user/me", headers=headers, json={"email": " BINH@example.com "})
    assert response.status_code == 400
    assert client.get("/api/v1/user/me", headers=headers).json()["data"]["email"] == "an@example.com"
    for method, path, payload in (("GET", "/api/v1/user/me/addresses", None),
        ("PATCH", "/api/v1/user/me", {"full_name": "Guest"}),
        ("POST", "/api/v1/user/me/addresses", ADDRESS),
        ("PATCH", "/api/v1/user/me/addresses/1", {"is_default": True}),
        ("DELETE", "/api/v1/user/me/addresses/1", None)):
        assert client.request(method, path, json=payload).status_code in (401, 403)
    openapi = client.get("/api/openapi.json").json()
    assert "201" in openapi["paths"]["/api/v1/user/me/addresses"]["post"]["responses"]
    assert "204" in openapi["paths"]["/api/v1/user/me/addresses/{address_id}"]["delete"]["responses"]


def test_concurrent_defaults_have_one_winner(account_api):
    _, ((_, user_id), _), sessions = account_api
    barrier = Barrier(2)

    def save(label):
        barrier.wait(timeout=5)
        return AddressRepository(sessions).save(user_id, {**ADDRESS, "label": label, "is_default": True})

    with ThreadPoolExecutor(max_workers=2) as pool:
        rows = list(pool.map(save, ["Home", "Work"]))
    assert len({row.id for row in rows}) == 2
    with sessions() as session:
        addresses = session.scalars(select(UserAddress).where(UserAddress.user_id == user_id)).all()
        assert sum(row.is_default for row in addresses) == 1


@pytest.mark.parametrize("phone", ["12345678", "123456789012345", "+84 (90) 123-45.67", "  0912345678  "])
def test_profile_reload_uses_persisted_contact_details(account_api, phone):
    client, ((headers, user_id), (other, _)), sessions = account_api
    response = client.patch("/api/v1/user/me", headers=headers,
        json={"full_name": "  Nguyễn An TK07  ", "phone_number": phone})
    assert response.status_code == 200, response.text
    saved = response.json()["data"]
    assert saved["full_name"] == "Nguyễn An TK07"
    assert saved["phone_number"] == phone.strip()
    assert saved["email"] == "an@example.com"
    assert not {"password", "password_hash", "auth_sessions"}.intersection(saved)
    # A fresh HTTP client has no cached account state or sign-in response.
    with TestClient(app_creator.app) as reloaded:
        for path in ("/api/v1/user/me", "/api/v1/auth/me"):
            result = reloaded.get(path, headers=headers)
            assert result.status_code == 200, result.text
            assert result.json()["data"] == saved
    with sessions() as session:
        user = session.get(User, user_id)
        assert (user.full_name, user.phone_number) == (saved["full_name"], saved["phone_number"])
    assert client.get("/api/v1/user/me", headers=other).json()["data"]["full_name"] == "Tran Binh"


@pytest.mark.parametrize("phone", ["", "   ", "1234567", "1234567890123456", "........",
    "12......", "090abc1234", "09+01234567", "++0901234567", "٠١٢٣٤٥٦٧٨٩", "090\t1234567",
    "0" + "." * 25 + "1234567"])
def test_invalid_phone_returns_field_error_and_saves_nothing(account_api, phone):
    client, ((headers, user_id), _), sessions = account_api
    response = client.patch("/api/v1/user/me", headers=headers,
        json={"full_name": "Must not be saved", "phone_number": phone})
    assert response.status_code == 422, response.text
    body = response.json()
    assert body["success"] is False and body["data"] is None
    assert any(error["field"] == "phone_number" for error in body["errors"])
    reloaded = client.get("/api/v1/user/me", headers=headers).json()["data"]
    assert (reloaded["full_name"], reloaded["phone_number"]) == ("Nguyen An", "0901234567")
    with sessions() as session:
        user = session.get(User, user_id)
        assert (user.full_name, user.phone_number) == ("Nguyen An", "0901234567")


@pytest.fixture
def email_change_outbox(account_api, monkeypatch):
    outbox = []
    monkeypatch.setattr(MailService, "send_code", lambda self, email, code, purpose:
                        outbox.append({"email": email, "code": code, "purpose": purpose}))
    return outbox


def change_email(client, headers, email, **fields):
    return client.patch("/api/v1/user/me", headers=headers, json={"email": email, **fields})


def confirm_email(client, headers, email, code):
    return client.post("/api/v1/user/me/email-change/verify", headers=headers, json={"email": email, "code": code})


def age_email_change(sessions):
    from datetime import datetime, timedelta
    with sessions() as session:
        for row in session.query(EmailCode).filter(EmailCode.purpose == "change_email"):
            row.sent_at = datetime.utcnow() - timedelta(seconds=61)
        session.commit()


def test_new_profile_email_requires_code_and_old_mail_reset_grants_are_invalidated(account_api, email_change_outbox):
    client, ((headers, _), _), _ = account_api
    client.post("/api/v1/auth/forgot-password", json={"email": "an@example.com"})
    reset_code = email_change_outbox[-1]["code"]
    response = change_email(client, headers, " NEW@example.com ", full_name="Updated Name", phone_number="0912345678")
    assert response.status_code == 200, response.text
    result = response.json()["data"]
    assert result["email"] == "an@example.com" and result["full_name"] == "Updated Name"
    assert result["email_verification"]["email"] == "new@example.com"
    assert client.get("/api/v1/auth/me", headers=headers).json()["data"]["email"] == "an@example.com"
    assert email_change_outbox[-1]["email"] == "new@example.com"
    assert email_change_outbox[-1]["purpose"] == "change_email"
    code = email_change_outbox[-1]["code"]
    assert client.post("/api/v1/auth/verify-email", json={"email": "new@example.com", "code": code}).status_code == 400
    assert client.post("/api/v1/auth/sign-in", json={"email": "new@example.com", "password": "sample-password"}).status_code == 403
    pending = client.get("/api/v1/user/me/email-change", headers=headers).json()["data"]["pending"]
    assert pending["email"] == "new@example.com" and 0 < pending["expires_in"] <= 600
    assert confirm_email(client, headers, "new@example.com", code).status_code == 200
    assert confirm_email(client, headers, "new@example.com", code).status_code == 400
    assert client.get("/api/v1/user/me/email-change", headers=headers).json()["data"]["pending"] is None
    assert client.get("/api/v1/auth/me", headers=headers).json()["data"]["email"] == "new@example.com"
    assert client.post("/api/v1/auth/sign-in", json={"email": "an@example.com", "password": "sample-password"}).status_code == 403
    assert client.post("/api/v1/auth/sign-in", json={"email": "new@example.com", "password": "sample-password"}).status_code == 200
    assert client.post("/api/v1/auth/reset-password", json={"email": "new@example.com", "code": reset_code,
                       "new_password": "should-not-work"}).status_code == 400


def test_email_change_resend_replaces_code_and_is_scoped_to_user_and_target(account_api, email_change_outbox, monkeypatch):
    client, ((headers, _), (other, _)), sessions = account_api
    codes = iter([123456, 234567, 345678])
    monkeypatch.setattr("app.services.email_code_service.secrets.randbelow", lambda _: next(codes))
    assert change_email(client, headers, "new@example.com").status_code == 200
    first = email_change_outbox[-1]["code"]
    resend = lambda email: client.post("/api/v1/user/me/email-change", headers=headers, json={"email": email})
    assert resend("new@example.com").status_code == 200
    assert len(email_change_outbox) == 1
    assert resend("different@example.com").status_code == 429
    assert confirm_email(client, other, "new@example.com", first).status_code == 400
    assert confirm_email(client, headers, "different@example.com", first).status_code == 400
    age_email_change(sessions)
    assert resend("new@example.com").status_code == 200
    second = email_change_outbox[-1]["code"]
    assert first != second and len(email_change_outbox) == 2
    assert confirm_email(client, headers, "new@example.com", first).status_code == 400
    age_email_change(sessions)
    assert resend("different@example.com").status_code == 200
    assert confirm_email(client, headers, "new@example.com", second).status_code == 400
    assert confirm_email(client, headers, "different@example.com", email_change_outbox[-1]["code"]).status_code == 200


def test_email_change_expiry_and_attempt_limit(account_api, email_change_outbox):
    from datetime import datetime, timedelta
    client, ((headers, user_id), _), sessions = account_api
    change_email(client, headers, "new@example.com")
    code = email_change_outbox[-1]["code"]
    wrong = "000000" if code != "000000" else "111111"
    for _ in range(5):
        assert confirm_email(client, headers, "new@example.com", wrong).status_code == 400
    assert confirm_email(client, headers, "new@example.com", code).status_code == 429
    age_email_change(sessions)
    assert client.post("/api/v1/user/me/email-change", headers=headers, json={"email": "new@example.com"}).status_code == 429
    with sessions() as session:
        row = session.get(EmailCode, (user_id, "change_email"))
        row.expires_at = datetime.utcnow() - timedelta(seconds=1)
        session.commit()
    assert confirm_email(client, headers, "new@example.com", code).status_code == 400
    assert client.get("/api/v1/user/me/email-change", headers=headers).json()["data"]["pending"] is None


def test_email_change_smtp_failure_rolls_back_profile_and_keeps_previous_code(account_api, email_change_outbox, monkeypatch):
    from app.core.exceptions_handler import AppError
    client, ((headers, _), _), sessions = account_api
    change_email(client, headers, "first@example.com")
    original = email_change_outbox[-1]["code"]
    age_email_change(sessions)
    def fail(*args):
        raise AppError(503, "MAIL_DELIVERY_FAILED", "Could not send email. Please try again")
    monkeypatch.setattr(MailService, "send_code", fail)
    assert change_email(client, headers, "second@example.com", full_name="Must not be saved").status_code == 503
    current = client.get("/api/v1/user/me", headers=headers).json()["data"]
    assert (current["full_name"], current["email"]) == ("Nguyen An", "an@example.com")
    assert confirm_email(client, headers, "first@example.com", original).status_code == 200


def test_pending_email_is_rechecked_if_another_account_claimed_it(account_api, email_change_outbox):
    client, ((first, _), (second, _)), _ = account_api
    assert change_email(client, first, "shared@example.com").status_code == 200
    first_code = email_change_outbox[-1]["code"]
    assert change_email(client, second, "shared@example.com").status_code == 200
    second_code = email_change_outbox[-1]["code"]
    assert confirm_email(client, second, "shared@example.com", second_code).status_code == 200
    assert confirm_email(client, first, "shared@example.com", first_code).status_code == 400
    assert client.get("/api/v1/user/me", headers=first).json()["data"]["email"] == "an@example.com"


def test_social_profile_email_change_keeps_provider_identity(account_api, email_change_outbox):
    client, ((headers, user_id), _), sessions = account_api
    with sessions() as session:
        user = session.get(User, user_id)
        user.auth_provider = "google"
        user.provider_subject = "original-google-subject"
        user.password = None
        session.commit()
    assert change_email(client, headers, "social-new@example.com").status_code == 200
    assert confirm_email(client, headers, "social-new@example.com", email_change_outbox[-1]["code"]).status_code == 200
    with sessions() as session:
        user = session.get(User, user_id)
        assert user.auth_provider == "google" and user.provider_subject == "original-google-subject" and user.password is None


def test_email_change_endpoints_require_authentication(account_api):
    client, _, _ = account_api
    assert client.get("/api/v1/user/me/email-change").status_code == 401
    assert client.post("/api/v1/user/me/email-change", json={"email": "new@example.com"}).status_code == 401
    assert client.post("/api/v1/user/me/email-change/verify", json={"email": "new@example.com", "code": "123456"}).status_code == 401


def test_profile_email_change_has_an_hourly_send_limit(account_api, email_change_outbox):
    client, ((headers, _), _), sessions = account_api
    assert change_email(client, headers, "new@example.com").status_code == 200
    for _ in range(4):
        age_email_change(sessions)
        assert client.post("/api/v1/user/me/email-change", headers=headers, json={"email": "new@example.com"}).status_code == 200
    assert len(email_change_outbox) == 5
    age_email_change(sessions)
    assert client.post("/api/v1/user/me/email-change", headers=headers, json={"email": "new@example.com"}).status_code == 429
    assert len(email_change_outbox) == 5
    assert confirm_email(client, headers, "new@example.com", email_change_outbox[-1]["code"]).status_code == 200


def test_concurrent_email_change_claims_keep_local_email_unique(account_api, email_change_outbox):
    from app.core.exceptions_handler import AppError
    client, ((first, first_id), (second, second_id)), _ = account_api
    assert change_email(client, first, "shared@example.com").status_code == 200
    first_code = email_change_outbox[-1]["code"]
    assert change_email(client, second, "shared@example.com").status_code == 200
    second_code = email_change_outbox[-1]["code"]
    barrier = Barrier(2)
    def consume(item):
        user_id, code = item
        barrier.wait(timeout=5)
        try:
            app_creator.container.email_code_service().consume("shared@example.com", code, "change_email", user_id=user_id)
            return 200
        except AppError as error:
            return error.status_code
    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(consume, [(first_id, first_code), (second_id, second_code)])) == [200, 400]
