from sqlalchemy import Index, text
from sqlmodel import Field

from app.model.shop_record import ShopRecord


class Cart(ShopRecord, table=True):
    __tablename__ = "carts"
    __table_args__ = (
        Index(
            "uq_carts_active_user",
            "user_id",
            unique=True,
            postgresql_where=text("status = 'active'"),
        ),
    )

    user_id: int = Field(foreign_key="users.id", index=True)
    status: str = Field(default="active", sa_column_kwargs={"server_default": "active"})
