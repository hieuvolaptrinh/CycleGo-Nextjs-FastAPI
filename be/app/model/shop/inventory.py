from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, UniqueConstraint
from sqlmodel import Field, SQLModel

from .base import ShopRecord


class Inventory(SQLModel, table=True):
    __tablename__ = "inventory"
    __table_args__ = (
        CheckConstraint("reserved BETWEEN 0 AND on_hand", name="ck_inventory_quantities"),
    )

    variant_id: int = Field(primary_key=True, foreign_key="product_variants.id")
    on_hand: int = Field(default=0, sa_column_kwargs={"server_default": "0"})
    reserved: int = Field(default=0, sa_column_kwargs={"server_default": "0"})


class InventoryReservation(ShopRecord, table=True):
    __tablename__ = "inventory_reservations"
    __table_args__ = (
        UniqueConstraint("order_id", "variant_id", name="uq_inventory_reservations_variant"),
        CheckConstraint("quantity > 0", name="ck_inventory_reservations_quantity"),
    )

    order_id: int = Field(foreign_key="orders.id")
    variant_id: int = Field(foreign_key="inventory.variant_id", index=True)
    quantity: int
    expires_at: datetime = Field(sa_type=DateTime(timezone=True), index=True)
    status: str
