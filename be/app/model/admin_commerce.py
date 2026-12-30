from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, func
from sqlmodel import Field

from app.model.shop_record import ShopRecord


class CustomerGroup(ShopRecord, table=True):
    __tablename__ = "customer_groups"
    name: str = Field(unique=True, max_length=120)


class InternalNote(ShopRecord, table=True):
    __tablename__ = "admin_notes"
    __table_args__ = (CheckConstraint("(order_id IS NULL) <> (customer_id IS NULL)"),)
    order_id: int | None = Field(default=None, foreign_key="orders.id", index=True)
    customer_id: int | None = Field(default=None, foreign_key="users.id", index=True)
    admin_id: int = Field(foreign_key="users.id")
    body: str
    created_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True),
                                        nullable=False, sa_column_kwargs={"server_default": func.now()})


class InventoryMovement(ShopRecord, table=True):
    __tablename__ = "inventory_movements"
    variant_id: int = Field(index=True)
    sku: str
    on_hand_before: int
    on_hand_after: int
    reserved_before: int
    reserved_after: int
    created_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True),
                                        nullable=False, sa_column_kwargs={"server_default": func.now()})
