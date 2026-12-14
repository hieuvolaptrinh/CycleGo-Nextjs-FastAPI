from datetime import datetime

from sqlalchemy import BigInteger, CheckConstraint, DateTime, UniqueConstraint, text
from sqlmodel import Field

from .base import ShopRecord


class VipTier(ShopRecord, table=True):
    __tablename__ = "vip_tiers"
    __table_args__ = (
        CheckConstraint("min_completed_spend_minor >= 0", name="ck_vip_tiers_threshold"),
    )

    code: str = Field(unique=True)
    min_completed_spend_minor: int = Field(sa_type=BigInteger, unique=True)


class Promotion(ShopRecord, table=True):
    __tablename__ = "promotions"
    __table_args__ = (
        CheckConstraint("kind IN ('sale', 'combo', 'vip')", name="ck_promotions_kind"),
        CheckConstraint(
            "(kind = 'vip') = (vip_tier_id IS NOT NULL)", name="ck_promotions_vip_tier"
        ),
        CheckConstraint(
            "(discount_type = 'fixed' AND discount_value > 0) OR "
            "(discount_type = 'percent' AND discount_value BETWEEN 1 AND 10000)",
            name="ck_promotions_discount",
        ),
        CheckConstraint("ends_at > starts_at", name="ck_promotions_dates"),
    )

    vip_tier_id: int | None = Field(default=None, foreign_key="vip_tiers.id")
    name: str
    kind: str
    discount_type: str
    discount_value: int = Field(sa_type=BigInteger)
    starts_at: datetime = Field(sa_type=DateTime(timezone=True))
    ends_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    is_active: bool = Field(default=True, sa_column_kwargs={"server_default": text("true")})


class PromotionProduct(ShopRecord, table=True):
    __tablename__ = "promotion_products"
    __table_args__ = (
        UniqueConstraint("promotion_id", "product_id", name="uq_promotion_products_product"),
        CheckConstraint("min_quantity > 0", name="ck_promotion_products_quantity"),
    )

    promotion_id: int = Field(foreign_key="promotions.id", ondelete="CASCADE")
    product_id: int = Field(foreign_key="products.id", index=True)
    min_quantity: int


class OrderDiscount(ShopRecord, table=True):
    __tablename__ = "order_discounts"
    __table_args__ = (CheckConstraint("amount_minor > 0", name="ck_order_discounts_amount"),)

    order_id: int = Field(foreign_key="orders.id", index=True)
    promotion_id: int = Field(foreign_key="promotions.id")
    promotion_name_at_purchase: str
    promotion_kind_at_purchase: str
    amount_minor: int = Field(sa_type=BigInteger)
