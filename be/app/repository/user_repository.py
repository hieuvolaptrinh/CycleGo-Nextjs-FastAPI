from collections.abc import Callable
from contextlib import AbstractContextManager

from datetime import datetime

from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions_handler import NotFoundError, DuplicatedError
from app.model.user import User
from app.model.auth_session import AuthSession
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

    def create_session(self, session_id: str, user_id: int, expires_at: datetime) -> None:
        with self.session_factory() as session:
            session.query(AuthSession).filter(AuthSession.expires_at <= datetime.utcnow()).delete()
            session.add(AuthSession(id=session_id, user_id=user_id, expires_at=expires_at))
            session.commit()

    def find_session_user(self, session_id: str, user_id: int) -> User | None:
        with self.session_factory() as session:
            return session.query(User).join(AuthSession, AuthSession.user_id == User.id).filter(
                AuthSession.id == session_id,
                User.id == user_id,
                AuthSession.expires_at > datetime.utcnow(),
            ).first()

    def revoke_session(self, session_id: str, user_id: int) -> None:
        with self.session_factory() as session:
            session.query(AuthSession).filter(
                AuthSession.id == session_id, AuthSession.user_id == user_id,
            ).delete()
            session.commit()
