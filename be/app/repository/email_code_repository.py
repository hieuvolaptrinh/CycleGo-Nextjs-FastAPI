from contextlib import contextmanager

from sqlalchemy import func

from app.model.auth_session import AuthSession
from app.model.email_code import EmailCode
from app.model.user import User


class EmailCodeRepository:
    def __init__(self, session_factory):
        self.session_factory = session_factory

    @contextmanager
    def locked(self, email: str, purpose: str):
        with self.session_factory() as session:
            # All issuance/consumption takes the same user lock, including the first send.
            user = session.query(User).filter(
                User.auth_provider == "local",
                func.lower(func.btrim(User.email)) == email.strip().lower(),
            ).with_for_update().first()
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
