from datetime import datetime

from sqlalchemy import CheckConstraint, Column, Index, String, UniqueConstraint, text
from sqlmodel import Field

from app.model.base_model import BaseModel


class User(BaseModel, table=True):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            "(auth_provider = 'local' AND email IS NOT NULL AND btrim(email) <> '' "
            "AND password_hash IS NOT NULL AND provider_subject IS NULL) OR "
            "(auth_provider IN ('google', 'facebook') AND provider_subject IS NOT NULL "
            "AND btrim(provider_subject) <> '' AND password_hash IS NULL)",
            name="ck_users_auth_credentials",
        ),
        CheckConstraint("role IN ('customer', 'admin')", name="ck_users_role"),
        UniqueConstraint("auth_provider", "provider_subject", name="uq_users_provider_subject"),
        Index(
            "uq_users_local_email",
            text("lower(btrim(email))"),
            unique=True,
            postgresql_where=text("auth_provider = 'local'"),
        ),
    )

    group_id: int | None = Field(default=None, foreign_key="customer_groups.id", ondelete="SET NULL")
    address: str | None = Field(default=None, nullable=True)
    secondary_address: str | None = Field(default=None, nullable=True)
    third_address: str | None = Field(default=None, nullable=True)
    email: str | None = Field(default=None, max_length=255)
    password: str | None = Field(default=None, sa_column=Column("password_hash", String))
    email_verified_at: datetime | None = Field(default=None)
    auth_provider: str = Field(default="local", sa_column_kwargs={"server_default": "local"})
    provider_subject: str | None = None
    full_name: str | None = None
    role: str = Field(default="customer", sa_column_kwargs={"server_default": "customer"})
    business_name: str = Field(default=None, nullable=True)
    company_size: int | None = Field(default=None, nullable=True)
    logo_img_url: str | None = Field(default=None, nullable=True)
    website_url: str | None = Field(default=None, nullable=True)
    business_owner_name: str | None = Field(default=None, nullable=True)
    mobile_number: str | None = Field(
        default=None,
        nullable=True,
    )
    phone_number: str | None = Field(default=None, sa_column=Column("phone", String))
    region: str | None = Field(
        default=None,
        max_length=100,
    )
    tax_number: str | None = Field(
        default=None,
        max_length=100,
        nullable=True,
        index=True,
    )
