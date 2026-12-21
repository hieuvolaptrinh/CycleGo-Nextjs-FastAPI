from datetime import datetime

from sqlalchemy import CheckConstraint
from sqlmodel import Field, SQLModel


class EmailCode(SQLModel, table=True):
    __tablename__ = "email_codes"
    __table_args__ = (
        CheckConstraint("purpose IN ('verify_email', 'reset_password')", name="ck_email_codes_purpose"),
    )

    user_id: int = Field(primary_key=True, foreign_key="users.id", ondelete="CASCADE")
    purpose: str = Field(primary_key=True, max_length=32)
    code_digest: str = Field(max_length=64)
    expires_at: datetime
    sent_at: datetime
    window_started_at: datetime
    send_count: int = 0
    failed_attempts: int = 0
