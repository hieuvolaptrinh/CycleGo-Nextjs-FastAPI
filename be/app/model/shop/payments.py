from datetime import datetime

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKeyConstraint,
    Index,
    UniqueConstraint,
    func,
    text,
)
from sqlmodel import Field

from .base import ShopRecord


class Payment(ShopRecord, table=True):
    __tablename__ = "payments"
    __table_args__ = (
        UniqueConstraint("id", "method", name="uq_payments_id_method"),
        UniqueConstraint("method", "external_session_id", name="uq_payments_session"),
        UniqueConstraint("method", "external_transaction_id", name="uq_payments_transaction"),
        CheckConstraint("amount_minor >= 0", name="ck_payments_amount"),
        Index(
            "uq_payments_successful_order",
            "order_id",
            unique=True,
            postgresql_where=text("status = 'succeeded'"),
        ),
    )

    order_id: int = Field(foreign_key="orders.id", index=True)
    method: str
    external_session_id: str | None = None
    external_transaction_id: str | None = None
    status: str
    amount_minor: int = Field(sa_type=BigInteger)
    currency: str = Field(max_length=3)


class PaymentEvent(ShopRecord, table=True):
    __tablename__ = "payment_events"
    __table_args__ = (
        ForeignKeyConstraint(["payment_id", "method"], ["payments.id", "payments.method"]),
        UniqueConstraint("method", "external_event_id", name="uq_payment_events_external"),
    )

    payment_id: int | None = Field(default=None, index=True)
    method: str
    external_event_id: str
    event_type: str
    processing_status: str
    received_at: datetime | None = Field(
        default=None,
        nullable=False,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"server_default": func.now()},
    )
    processed_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
