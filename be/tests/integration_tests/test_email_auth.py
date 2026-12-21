from datetime import datetime, timedelta
from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import create_engine, text

from app.core.config import configs
from app.core.security import verify_password
from app.main import container
from app.services.mail_service import MailService
from app.core.exceptions_handler import AppError

EMAIL = "rider@example.com"
PASSWORD = "test-password"


@pytest.fixture(autouse=True)
def settings(monkeypatch, mail_outbox):
    monkeypatch.setattr(configs, "SECRET_KEY", "email-flow-test-key")


def signup(client, prefix="/api/v1"):
    body = {"email": EMAIL, "password": PASSWORD, "phone_number": "0123456789"}
    return client.post(prefix + "/auth/sign-up", **({"data": body} if prefix.endswith("v1") else {"json": body}))


def post(client, path, **body):
    return client.post("/api/v1/auth/" + path, json={"email": EMAIL, **body})


def verify(client, outbox):
    assert signup(client).status_code == 201
    response = post(client, "verify-email", code=outbox[-1]["code"])
    assert response.status_code == 200
    return response.json()["data"]


def sql(statement, **params):
    engine = create_engine(configs.DATABASE_URI)
    try:
        with engine.begin() as conn:
            result = conn.execute(text(statement), params)
            return result.scalar() if result.returns_rows else None
    finally:
        engine.dispose()


def age_sent():
    sql("UPDATE email_codes SET sent_at=:past", past=datetime.utcnow() - timedelta(seconds=61))


@pytest.mark.parametrize("prefix", ["/api/v1", "/api/v2"])
def test_registration_requires_verification_and_code_is_single_use(client, mail_outbox, prefix):
    response = signup(client, prefix)
    assert response.status_code == (201 if prefix.endswith("v1") else 200)
    assert response.json()["data"] == {"email": EMAIL, "expires_in": 600, "resend_after": 60}
    assert len(mail_outbox) == 1
    code = mail_outbox[-1]["code"]
    assert len(code) == 6 and code.isascii() and code.isdigit()
    digest = sql("SELECT code_digest FROM email_codes")
    assert len(digest) == 64 and code != digest
    assert sql("SELECT count(*) FROM auth_sessions") == 0
    assert post(client, "sign-in", password=PASSWORD).json()["message"] == "Email is not verified"
    assert sql("SELECT email_verified_at FROM users") is None
    result = client.post(prefix + "/auth/verify-email", json={"email": " RIDER@example.com ", "code": code})
    assert result.status_code == 200
    assert sql("SELECT email_verified_at FROM users") is not None
    assert post(client, "verify-email", code=code).status_code == 400
    assert post(client, "sign-in", password=PASSWORD).status_code == 200


def test_resend_replaces_old_code_and_enforces_cooldown_and_hourly_limit(client, mail_outbox, monkeypatch):
    values = iter([123456, 234567, 345678, 456789, 567890])
    monkeypatch.setattr("app.services.email_code_service.secrets.randbelow", lambda _: next(values))
    assert signup(client).status_code == 201
    old = mail_outbox[-1]["code"]
    assert post(client, "resend-verification").status_code == 200
    assert len(mail_outbox) == 1
    age_sent()
    post(client, "resend-verification")
    assert len(mail_outbox) == 2
    assert post(client, "verify-email", code=old).status_code == 400
    for _ in range(4):
        age_sent()
        post(client, "resend-verification")
    assert len(mail_outbox) == 5
    assert sql("SELECT failed_attempts FROM email_codes") == 1
    assert post(client, "verify-email", code=mail_outbox[-1]["code"]).status_code == 200


def test_five_incorrect_attempts_lock_even_across_resends_then_recover_next_hour(client, mail_outbox):
    signup(client)
    correct = mail_outbox[-1]["code"]
    wrong = "000000" if correct != "000000" else "111111"
    for _ in range(5):
        assert post(client, "verify-email", code=wrong).status_code == 400
    assert post(client, "verify-email", code=correct).status_code == 429
    age_sent()
    post(client, "resend-verification")
    assert len(mail_outbox) == 1
    sql("UPDATE email_codes SET window_started_at=:past", past=datetime.utcnow()-timedelta(hours=2))
    post(client, "resend-verification")
    assert len(mail_outbox) == 2
    assert post(client, "verify-email", code=mail_outbox[-1]["code"]).status_code == 200


def test_expired_code_cannot_verify(client, mail_outbox):
    signup(client)
    sql("UPDATE email_codes SET expires_at=:past", past=datetime.utcnow()-timedelta(seconds=1))
    assert post(client, "verify-email", code=mail_outbox[-1]["code"]).status_code == 400


def test_reset_changes_password_revokes_all_sessions_and_cannot_replay(client, mail_outbox):
    account = verify(client, mail_outbox)
    second = post(client, "sign-in", password=PASSWORD).json()["data"]
    assert post(client, "forgot-password").status_code == 200
    code = mail_outbox[-1]["code"]
    assert mail_outbox[-1]["purpose"] == "reset_password"
    assert post(client, "verify-email", code=code).status_code == 400
    assert post(client, "reset-password", code=code, new_password="new-password-123").status_code == 200
    assert post(client, "reset-password", code=code, new_password="another-password").status_code == 400
    for session in (account, second):
        assert client.get("/api/v1/auth/me", headers={"Authorization": "Bearer " + session["access_token"]}).status_code == 403
    assert post(client, "sign-in", password=PASSWORD).status_code == 403
    assert post(client, "sign-in", password="new-password-123").status_code == 200
    stored = sql("SELECT password_hash FROM users")
    assert stored != "new-password-123" and verify_password("new-password-123", stored)


def test_reset_request_does_not_disclose_unknown_social_or_unverified_account(client, mail_outbox):
    unknown = post(client, "forgot-password").json()
    signup(client)
    unverified = post(client, "forgot-password").json()
    assert unverified == unknown
    assert len(mail_outbox) == 1
    post(client, "verify-email", code=mail_outbox[-1]["code"])
    known = post(client, "forgot-password").json()
    assert known == unknown
    assert post(client, "forgot-password").json() == unknown
    assert len(mail_outbox) == 2
    sql("UPDATE users SET auth_provider='google', provider_subject='social-sub', password_hash=NULL")
    assert post(client, "forgot-password").json() == unknown
    assert len(mail_outbox) == 2


@pytest.mark.parametrize("code", ["12345", "1234567", "abcdef", "１２３４５６", 123456])
def test_invalid_code_shape_is_validation_error(client, code):
    assert post(client, "verify-email", code=code).status_code == 422
    assert post(client, "reset-password", code=code, new_password="valid-password").status_code == 422


@pytest.mark.parametrize("password", ["short", "a"*73, "é"*37])
def test_invalid_reset_password_does_not_consume_code(client, mail_outbox, password):
    verify(client, mail_outbox)
    post(client, "forgot-password")
    code = mail_outbox[-1]["code"]
    assert post(client, "reset-password", code=code, new_password=password).status_code == 422
    assert post(client, "reset-password", code=code, new_password="valid-password").status_code == 200


def test_smtp_failure_allows_registration_recovery_and_preserves_preceding_code(client, mail_outbox, monkeypatch):
    deliver = MailService.send_code
    def fail(*args):
        raise AppError(503, "MAIL_DELIVERY_FAILED", "Could not send email. Please try again")
    monkeypatch.setattr(MailService, "send_code", fail)
    assert signup(client).status_code == 503
    assert sql("SELECT count(*) FROM users") == 1
    assert sql("SELECT count(*) FROM email_codes") == 0
    monkeypatch.setattr(MailService, "send_code", deliver)
    post(client, "resend-verification")
    original = mail_outbox[-1]["code"]
    age_sent()
    monkeypatch.setattr(MailService, "send_code", fail)
    assert post(client, "resend-verification").status_code == 503
    assert post(client, "verify-email", code=original).status_code == 200


def test_missing_smtp_config_does_not_create_user(client, monkeypatch):
    monkeypatch.setattr(configs, "MAILTRAP_PASS", "")
    assert signup(client).status_code == 503
    assert sql("SELECT count(*) FROM users") == 0


def test_verified_profile_cannot_skip_email_verification(client, mail_outbox):
    auth = verify(client, mail_outbox)
    response = client.patch("/api/v1/auth/me", data={"email": "different@example.com"},
                            headers={"Authorization": "Bearer " + auth["access_token"]})
    assert response.status_code == 403
    assert sql("SELECT email FROM users") == EMAIL


def test_concurrent_consumption_succeeds_once(client, mail_outbox):
    signup(client)
    code = mail_outbox[-1]["code"]
    def consume(_):
        try:
            container.email_code_service().consume(EMAIL, code, "verify_email")
            return True
        except AppError:
            return False
    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(consume, range(2))) == [False, True]


def test_stale_credentials_cannot_create_session_after_reset(client, mail_outbox):
    verify(client, mail_outbox)
    stale_user = container.user_repository().find_by_email(EMAIL)
    post(client, "forgot-password")
    post(client, "reset-password", code=mail_outbox[-1]["code"], new_password="new-password-123")
    with pytest.raises(AppError):
        container.auth_service()._create_auth_response(stale_user)
    assert sql("SELECT count(*) FROM auth_sessions") == 0
