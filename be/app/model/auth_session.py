from datetime import datetime
from sqlmodel import Field, SQLModel


class AuthSession(SQLModel, table=True):
    __tablename__ = "auth_sessions"

    id: str = Field(primary_key=True, max_length=64)
    user_id: int = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    expires_at: datetime = Field(index=True)
    idle_expires_at: datetime
    role: str = Field(max_length=32)
    remembered: bool
    refresh_hash: str = Field(max_length=64)


class UsedRefreshToken(SQLModel, table=True):
    __tablename__ = "used_refresh_tokens"

    token_hash: str = Field(primary_key=True, max_length=64)
    session_id: str = Field(foreign_key="auth_sessions.id", ondelete="CASCADE", index=True, max_length=64)
    attempt_hash: str = Field(max_length=64)
    retry_until: datetime
