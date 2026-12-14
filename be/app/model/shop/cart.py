from sqlalchemy import CheckConstraint, Index, UniqueConstraint, text
from sqlmodel import Field

from .base import ShopRecord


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


class CartItem(ShopRecord, table=True):
    __tablename__ = "cart_items"
    __table_args__ = (
        UniqueConstraint("cart_id", "variant_id", name="uq_cart_items_variant"),
        CheckConstraint("quantity > 0", name="ck_cart_items_quantity"),
    )

    cart_id: int = Field(foreign_key="carts.id", ondelete="CASCADE")
    variant_id: int = Field(foreign_key="product_variants.id")
    quantity: int
