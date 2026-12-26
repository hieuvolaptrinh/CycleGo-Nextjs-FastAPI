from datetime import datetime

from sqlalchemy import BigInteger, CheckConstraint, DateTime, UniqueConstraint, func
from sqlmodel import Field

from app.model.shop_record import ShopRecord


class Order(ShopRecord, table=True):
    __tablename__ = "orders"
    __table_args__ = (
        UniqueConstraint("user_id", "checkout_key", name="uq_orders_checkout_key"),
        CheckConstraint("currency = 'VND'", name="ck_orders_currency"),
        CheckConstraint("delivery_method IN ('standard', 'express')", name="ck_orders_delivery_method"),
        CheckConstraint(
            "status IN ('PENDING_PAYMENT', 'PAID', 'PROCESSING', 'SHIPPING', 'COMPLETED', 'CANCELLED')",
            name="ck_orders_status",
        ),
        CheckConstraint(
            "payment_status IN ('UNPAID', 'PAID', 'FAILED', 'EXPIRED', 'REFUNDED')",
            name="ck_orders_payment_status",
        ),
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
    payment_status: str = Field(default="UNPAID", sa_column_kwargs={"server_default": "UNPAID"})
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
    delivery_method: str = Field(default="standard", sa_column_kwargs={"server_default": "standard"})
    currency: str = Field(max_length=3)
    subtotal_minor: int = Field(sa_type=BigInteger)
    discount_minor: int = Field(sa_type=BigInteger)
    shipping_fee_minor: int = Field(sa_type=BigInteger)
    total_minor: int = Field(sa_type=BigInteger)
