from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime
from sqlmodel import Field

from app.model.shop_record import ShopRecord


class OrderEmail(ShopRecord, table=True):
    __tablename__ = "order_email_notifications"
    __table_args__ = (
        CheckConstraint("status IN ('PENDING','SENDING','SENT','FAILED')", name="ck_order_email_status"),
    )

    order_id: int = Field(foreign_key="orders.id", unique=True)
    recipient_email: str | None = Field(default=None, max_length=255)
    status: str = "PENDING"
    attempt_count: int = 0
    last_error: str | None = None
    sent_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
