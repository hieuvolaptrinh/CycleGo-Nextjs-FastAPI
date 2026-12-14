from datetime import datetime

from sqlalchemy import BigInteger, CheckConstraint, DateTime, UniqueConstraint, func
from sqlmodel import Field

from .base import ShopRecord


class Order(ShopRecord, table=True):
    __tablename__ = "orders"
    __table_args__ = (
        UniqueConstraint("user_id", "checkout_key", name="uq_orders_checkout_key"),
        CheckConstraint(
            "subtotal_minor >= 0 AND discount_minor BETWEEN 0 AND subtotal_minor "
            "AND shipping_fee_minor >= 0 "
            "AND total_minor = subtotal_minor - discount_minor + shipping_fee_minor",
            name="ck_orders_totals",
        ),
    )

    user_id: int = Field(foreign_key="users.id")
    order_code: str = Field(unique=True)
    checkout_key: str
    checkout_fingerprint: str
    status: str
    created_at: datetime | None = Field(
        default=None,
        nullable=False,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"server_default": func.now()},
    )
    completed_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    recipient_name: str
    recipient_phone: str
    shipping_address_text: str
    currency: str = Field(max_length=3)
    subtotal_minor: int = Field(sa_type=BigInteger)
    discount_minor: int = Field(sa_type=BigInteger)
    shipping_fee_minor: int = Field(sa_type=BigInteger)
    total_minor: int = Field(sa_type=BigInteger)


class OrderItem(ShopRecord, table=True):
    __tablename__ = "order_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="ck_order_items_quantity"),
        CheckConstraint("unit_price_minor >= 0", name="ck_order_items_price"),
    )

    order_id: int = Field(foreign_key="orders.id", index=True)
    variant_id: int = Field(foreign_key="product_variants.id")
    sku_at_purchase: str
    product_name_at_purchase: str
    size_at_purchase: str | None = None
    color_at_purchase: str | None = None
    unit_price_minor: int = Field(sa_type=BigInteger)
    quantity: int
