from datetime import datetime

from sqlalchemy import CheckConstraint
from sqlmodel import Field, SQLModel


class EmailCode(SQLModel, table=True):
    __tablename__ = "email_codes"
    __table_args__ = (
        CheckConstraint("purpose IN ('verify_email', 'reset_password', 'change_email')", name="ck_email_codes_purpose"),
        CheckConstraint("purpose <> 'change_email' OR target_email IS NOT NULL", name="ck_email_codes_target"),
    )

    user_id: int = Field(primary_key=True, foreign_key="users.id", ondelete="CASCADE")
    purpose: str = Field(primary_key=True, max_length=32)
    target_email: str | None = Field(default=None, max_length=255)
    code_digest: str = Field(max_length=64)
    expires_at: datetime
    sent_at: datetime
    window_started_at: datetime
    send_count: int = 0
    failed_attempts: int = 0
