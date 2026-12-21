from sqlalchemy import Index, text
from sqlmodel import Field

from app.model.shop_record import ShopRecord


class UserAddress(ShopRecord, table=True):
    __tablename__ = "user_addresses"
    __table_args__ = (
        Index(
            "uq_user_addresses_default",
            "user_id",
            unique=True,
            postgresql_where=text("is_default"),
        ),
    )

    user_id: int = Field(foreign_key="users.id", index=True)
    label: str = Field(default="Home", max_length=60, sa_column_kwargs={"server_default": "Home"})
    city: str = Field(default="", max_length=100, sa_column_kwargs={"server_default": ""})
    postal_code: str | None = Field(default=None, max_length=20)
    recipient_name: str
    recipient_phone: str
    address_text: str
    is_default: bool = Field(default=False, sa_column_kwargs={"server_default": text("false")})
