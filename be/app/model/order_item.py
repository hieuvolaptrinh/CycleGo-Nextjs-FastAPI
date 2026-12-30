from sqlalchemy import BigInteger, CheckConstraint, JSON
from sqlmodel import Field

from app.model.shop_record import ShopRecord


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
    options_at_purchase: dict[str, str] = Field(default_factory=dict, sa_type=JSON)
    color_hex_at_purchase: str | None = None
