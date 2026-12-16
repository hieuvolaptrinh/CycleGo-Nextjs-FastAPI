from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, UniqueConstraint
from sqlmodel import Field

from app.model.shop_record import ShopRecord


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
