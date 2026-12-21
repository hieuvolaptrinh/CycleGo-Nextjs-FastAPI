from contextlib import contextmanager

from sqlalchemy import func

from app.core.exceptions_handler import DuplicatedError
from app.model.auth_session import AuthSession
from app.model.email_code import EmailCode
from app.model.user import User


class EmailCodeRepository:
    def __init__(self, session_factory):
        self.session_factory = session_factory

    @contextmanager
    def locked(self, email: str, purpose: str, user_id: int | None = None):
        with self.session_factory() as session:
            # All issuance/consumption takes the same user lock, including the first send.
            query = session.query(User)
            if user_id is not None:
                query = query.filter(User.id == user_id)
            else:
                query = query.filter(User.auth_provider == "local",
                                     func.lower(func.btrim(User.email)) == email.strip().lower())
            user = query.with_for_update().first()
            challenge = None if user is None else session.get(EmailCode, (user.id, purpose))
            yield session, user, challenge

    def save(self, session, challenge):
        session.add(challenge)

    def verify_email(self, session, user, challenge, now):
        user.email_verified_at = now
        challenge.code_digest = ""  # Keep rate-limit counters after consumption.
        session.add(user)
        session.add(challenge)

    def reset_password(self, session, user, challenge, password_hash):
        user.password = password_hash
        challenge.code_digest = ""
        session.add(user)
        session.add(challenge)
        session.query(AuthSession).filter(AuthSession.user_id == user.id).delete()

    def ensure_email_available(self, session, user_id, email):
        existing = session.query(User.id).filter(
            User.auth_provider == "local", User.id != user_id,
            func.lower(func.btrim(User.email)) == email,
        ).first()
        if existing:
            raise DuplicatedError("Email is already registered")

    def apply_profile(self, session, user, data):
        for field, value in data.items():
            setattr(user, field, value)
        session.add(user)

    def change_email(self, session, user, challenge, now):
        self.ensure_email_available(session, user.id, challenge.target_email)
        user.email = challenge.target_email
        user.email_verified_at = now
        challenge.code_digest = ""
        session.add(user)
        session.add(challenge)
        # Reset/verification codes sent to the previous mailbox can no longer be used.
        session.query(EmailCode).filter(
            EmailCode.user_id == user.id, EmailCode.purpose != "change_email",
        ).delete(synchronize_session=False)
