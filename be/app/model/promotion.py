from datetime import datetime

from sqlalchemy import BigInteger, CheckConstraint, DateTime, text
from sqlmodel import Field

from app.model.shop_record import ShopRecord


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
