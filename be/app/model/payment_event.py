from datetime import datetime

from sqlalchemy import DateTime, ForeignKeyConstraint, UniqueConstraint, func
from sqlmodel import Field

from app.model.shop_record import ShopRecord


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
