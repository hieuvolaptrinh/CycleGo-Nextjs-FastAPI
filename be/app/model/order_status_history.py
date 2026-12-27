from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, func
from sqlmodel import Field

from app.model.shop_record import ShopRecord


class OrderStatusHistory(ShopRecord, table=True):
    """Immutable audit entry for an admin-driven order status transition."""

    __tablename__ = "order_status_history"
    __table_args__ = (
        CheckConstraint(
            "previous_status <> next_status",
            name="ck_order_status_history_transition",
        ),
    )

    order_id: int = Field(foreign_key="orders.id", index=True)
    previous_status: str
    next_status: str
    changed_by_user_id: int = Field(foreign_key="users.id", index=True)
    reason: str | None = Field(default=None, max_length=500)
    changed_at: datetime | None = Field(
        default=None,
        nullable=False,
        sa_type=DateTime(timezone=True),
        sa_column_kwargs={"server_default": func.now()},
    )
