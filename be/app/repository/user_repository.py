from collections.abc import Callable
from contextlib import AbstractContextManager

from datetime import datetime
from hmac import compare_digest

from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions_handler import AppError, AuthError, ConflictError, DuplicatedError, NotFoundError, UnauthorizedError
from app.core.session_policy import durations, REFRESH_RETRY_WINDOW
from app.model.user import User
from app.model.auth_session import AuthSession, UsedRefreshToken
from app.repository.base_repository import BaseRepository


class UserRepository(BaseRepository):
    def __init__(self, session_factory: Callable[..., AbstractContextManager[Session]]):
        self.session_factory = session_factory
        super().__init__(session_factory, User)

    def find_by_email(self, email: str) -> User | None:
        with self.session_factory() as session:
            return (
                session.query(User)
                .filter(
                    User.auth_provider == "local",
                    func.lower(func.btrim(User.email)) == func.lower(func.btrim(email)),
                )
                .first()
            )

    def update_profile(self, user_id: int, data: dict) -> User:
        with self.session_factory() as session:
            user = session.query(User).filter(User.id == user_id).first()

            if user is None:
                raise NotFoundError("User not found")

            for field, value in data.items():
                setattr(user, field, value)

            try:
                session.commit()
            except IntegrityError:
                session.rollback()
                raise DuplicatedError("Email is already registered") from None
            session.refresh(user)

            return user

    def create_session(self, session_id: str, user_id: int, refresh_hash: str, remembered: bool, password_hash=None):
        with self.session_factory() as session:
            # Serialize with password reset. A stale password check cannot mint a new session.
            user = session.query(User).filter(User.id == user_id).with_for_update().one()
            if user.auth_provider == "local" and (
                user.email_verified_at is None or user.password != password_hash
            ):
                raise AuthError("Credentials changed. Please sign in again")
            now = datetime.utcnow()
            remembered = remembered and user.role != "admin"
            idle, absolute = durations(user.role, remembered)
            record = AuthSession(id=session_id, user_id=user_id, refresh_hash=refresh_hash,
                                 expires_at=now + absolute, idle_expires_at=now + idle,
                                 role=user.role, remembered=remembered)
            expired = select(AuthSession.id).where(AuthSession.expires_at <= now).order_by(AuthSession.expires_at).limit(100).with_for_update(skip_locked=True)
            session.query(AuthSession).filter(AuthSession.id.in_(expired)).delete(synchronize_session=False)
            session.add(record)
            session.flush()
            session.expunge(record)
            session.expunge(user)
            session.commit()
            return user, record

    def find_session_user(self, session_id: str, user_id: int) -> User | None:
        with self.session_factory() as session:
            now = datetime.utcnow()
            result = session.query(User, AuthSession.role).join(AuthSession, AuthSession.user_id == User.id).filter(
                or_(User.auth_provider != "local", User.email_verified_at.is_not(None)),
                AuthSession.id == session_id,
                User.id == user_id,
                AuthSession.expires_at > now,
                AuthSession.idle_expires_at > now,
            ).first()
            if result is None:
                return None
            user, session_role = result
            if user.role != session_role:
                session.query(AuthSession).filter(AuthSession.id == session_id).delete()
                session.commit()
                return None
            return user

    def rotate_refresh(self, session_id: str, token_hash: str, successor_hash: str, attempt_hash: str):
        with self.session_factory() as session:
            user, record = self._lock_refresh_session(session, session_id)
            now = datetime.utcnow()
            if record is None or min(record.expires_at, record.idle_expires_at) <= now:
                return None
            if record.role != user.role:
                session.delete(record)
                session.commit()
                return None
            if user.auth_provider == "local" and user.email_verified_at is None:
                return None
            if compare_digest(record.refresh_hash, token_hash):
                session.add(UsedRefreshToken(token_hash=token_hash, session_id=session_id,
                                             attempt_hash=attempt_hash, retry_until=now + REFRESH_RETRY_WINDOW))
                record.refresh_hash = successor_hash
            else:
                used = session.get(UsedRefreshToken, token_hash)
                if used is None or used.session_id != session_id:
                    return None
                if used.retry_until < now:
                    session.delete(record)
                    session.commit()
                    return None
                if not (compare_digest(used.attempt_hash, attempt_hash) and compare_digest(record.refresh_hash, successor_hash)):
                    raise AppError(409, "REFRESH_CONFLICT", "Session refresh is already in progress")
            session.flush()
            session.expunge(record)
            session.expunge(user)
            session.commit()
            return user, record

    def revoke_refresh_session(self, session_id: str, token_hash: str) -> None:
        with self.session_factory() as session:
            _, record = self._lock_refresh_session(session, session_id)
            if record is None:
                return
            used = session.get(UsedRefreshToken, token_hash)
            if compare_digest(record.refresh_hash, token_hash) or (used and used.session_id == session_id):
                session.delete(record)
                session.commit()

    def record_activity(self, session_id: str, user_id: int) -> None:
        with self.session_factory() as session:
            user, record = self._lock_refresh_session(session, session_id)
            now = datetime.utcnow()
            if (record is None or user.id != user_id or record.role != user.role
                    or min(record.expires_at, record.idle_expires_at) <= now):
                raise UnauthorizedError("Session expired")
            idle, _ = durations(record.role, record.remembered)
            record.idle_expires_at = min(now + idle, record.expires_at)
            session.commit()

    @staticmethod
    def _lock_refresh_session(session: Session, session_id: str):
        user_id = session.query(AuthSession.user_id).filter(AuthSession.id == session_id).scalar()
        if user_id is None:
            return None, None
        # Password changes and resets acquire the user lock before session rows.
        user = session.query(User).filter(User.id == user_id).with_for_update().one_or_none()
        record = session.query(AuthSession).filter(AuthSession.id == session_id).with_for_update().one_or_none()
        return user, record

    def revoke_session(self, session_id: str, user_id: int) -> None:
        with self.session_factory() as session:
            session.query(AuthSession).filter(
                AuthSession.id == session_id, AuthSession.user_id == user_id,
            ).delete()
            session.commit()

    def change_password(self, user_id: int, session_id: str, expected_hash: str, new_hash: str) -> None:
        with self.session_factory() as session:
            # Use the same user lock as sign-in and password reset before touching sessions.
            user = session.query(User).filter(User.id == user_id).with_for_update().one_or_none()
            active_session = session.query(AuthSession).filter(
                AuthSession.id == session_id,
                AuthSession.user_id == user_id,
                AuthSession.expires_at > datetime.utcnow(),
            ).with_for_update().one_or_none()
            if user is None or active_session is None:
                raise UnauthorizedError()
            if user.auth_provider != "local" or user.password != expected_hash:
                raise ConflictError("Credentials changed. Please try again")

            user.password = new_hash
            session.query(AuthSession).filter(
                AuthSession.user_id == user_id, AuthSession.id != session_id,
            ).delete()
            session.commit()
