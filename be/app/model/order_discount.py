from sqlalchemy import BigInteger, CheckConstraint
from sqlmodel import Field

from app.model.shop_record import ShopRecord


class OrderDiscount(ShopRecord, table=True):
    __tablename__ = "order_discounts"
    __table_args__ = (CheckConstraint("amount_minor > 0", name="ck_order_discounts_amount"),)

    order_id: int = Field(foreign_key="orders.id", index=True)
    promotion_id: int = Field(foreign_key="promotions.id")
    promotion_name_at_purchase: str
    promotion_kind_at_purchase: str
    amount_minor: int = Field(sa_type=BigInteger)
