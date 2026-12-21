import smtplib
from unittest.mock import MagicMock

import pytest

from app.core.config import configs
from app.core.exceptions_handler import AppError
from app.services.mail_service import MailService


@pytest.mark.parametrize("port", [2525, 465])
def test_mailtrap_smtp_uses_tls_and_contains_six_digit_code(monkeypatch, port):
    for key, value in {"SECRET_KEY": "test-key", "MAILTRAP_USER": "test-user", "MAILTRAP_PASS": "test-pass",
                       "MAILTRAP_PORT": port}.items():
        monkeypatch.setattr(configs, key, value)
    connection = MagicMock()
    smtp = connection.__enter__.return_value
    constructor = MagicMock(return_value=connection)
    monkeypatch.setattr("app.services.mail_service.smtplib." + ("SMTP_SSL" if port == 465 else "SMTP"), constructor)
    MailService().send_code("rider@example.com", "012345", "verify_email")
    smtp.login.assert_called_once_with("test-user", "test-pass")
    assert smtp.starttls.call_count == (0 if port == 465 else 1)
    message = smtp.send_message.call_args.args[0]
    assert message["To"] == "rider@example.com"
    assert "012345" in message.get_body(preferencelist=("plain",)).get_content()
    assert "012345" in message.get_body(preferencelist=("html",)).get_content()


def test_smtp_failure_does_not_expose_credentials(monkeypatch):
    monkeypatch.setattr(configs, "SECRET_KEY", "test-key")
    monkeypatch.setattr(configs, "MAILTRAP_USER", "test-user")
    monkeypatch.setattr(configs, "MAILTRAP_PASS", "test-pass")
    def fail(*args, **kwargs):
        raise smtplib.SMTPAuthenticationError(535, b"secret-smtp-server-details")
    monkeypatch.setattr("app.services.mail_service.smtplib.SMTP", fail)
    with pytest.raises(AppError) as caught:
        MailService().send_code("rider@example.com", "012345", "reset_password")
    assert caught.value.status_code == 503
    assert "secret-smtp-server-details" not in str(caught.value.detail)
