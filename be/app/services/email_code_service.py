from datetime import datetime, timedelta
import hashlib
import hmac
import secrets

from app.core.config import configs
from app.core.exceptions_handler import AppError
from app.core.security import get_password_hash
from app.model.email_code import EmailCode

CODE_TTL = 600
RESEND_AFTER = 60
MAX_ATTEMPTS = 5
MAX_SENDS = 5


class EmailCodeService:
    def __init__(self, repository, mail_service):
        self.repository = repository
        self.mail_service = mail_service

    @staticmethod
    def response(email):
        # Same contract for unknown, social, verified and throttled accounts.
        return {"email": email.strip().lower(), "expires_in": CODE_TTL, "resend_after": RESEND_AFTER}

    @staticmethod
    def digest(user_id, purpose, code):
        return hmac.new(configs.SECRET_KEY.encode(),
                        f"{user_id}:{purpose}:{code}".encode(), hashlib.sha256).hexdigest()

    def send(self, email, purpose):
        self.mail_service.ensure_configured()
        response = self.response(email)
        with self.repository.locked(email, purpose) as (session, user, challenge):
            if user is None:
                return response
            if purpose == "verify_email" and user.email_verified_at is not None:
                return response
            if purpose == "reset_password" and user.email_verified_at is None:
                return response
            now = datetime.utcnow()
            new_window = challenge is None or now >= challenge.window_started_at + timedelta(hours=1)
            if challenge is not None:
                if now < challenge.sent_at + timedelta(seconds=RESEND_AFTER):
                    return response
                if not new_window and (challenge.send_count >= MAX_SENDS or challenge.failed_attempts >= MAX_ATTEMPTS):
                    return response
            if challenge is None:
                challenge = EmailCode(user_id=user.id, purpose=purpose, code_digest="",
                                      expires_at=now, sent_at=now, window_started_at=now)
            if new_window:
                challenge.send_count = 0
                challenge.failed_attempts = 0
                challenge.window_started_at = now
            code = f"{secrets.randbelow(1_000_000):06d}"
            challenge.code_digest = self.digest(user.id, purpose, code)
            challenge.expires_at = now + timedelta(seconds=CODE_TTL)
            challenge.sent_at = now
            challenge.send_count += 1
            self.repository.save(session, challenge)
            # Rollback on SMTP failure preserves the preceding valid code/counters.
            self.mail_service.send_code(user.email, code, purpose)
            session.commit()
        return response

    def consume(self, email, code, purpose, new_password=None):
        if not configs.SECRET_KEY:
            raise AppError(503, "AUTH_NOT_CONFIGURED", "Authentication is not configured")
        password_hash = get_password_hash(new_password) if new_password is not None else None
        with self.repository.locked(email, purpose) as (session, user, challenge):
            now = datetime.utcnow()
            if (user is None or challenge is None or not challenge.code_digest
                    or challenge.expires_at <= now):
                raise AppError(400, "INVALID_EMAIL_CODE", "Invalid or expired code")
            if challenge.failed_attempts >= MAX_ATTEMPTS:
                raise AppError(429, "EMAIL_CODE_LOCKED", "Too many incorrect attempts. Please try again in one hour")
            if not hmac.compare_digest(challenge.code_digest, self.digest(user.id, purpose, code)):
                challenge.failed_attempts += 1
                self.repository.save(session, challenge)
                session.commit()  # Incorrect attempts must survive the HTTP error.
                raise AppError(400, "INVALID_EMAIL_CODE", "Invalid or expired code")
            if purpose == "verify_email":
                self.repository.verify_email(session, user, challenge, now)
            else:
                self.repository.reset_password(session, user, challenge, password_hash)
            session.commit()
            session.refresh(user)
            return user
