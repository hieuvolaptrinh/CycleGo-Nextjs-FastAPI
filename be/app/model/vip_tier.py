from sqlalchemy import BigInteger, CheckConstraint
from sqlmodel import Field

from app.model.shop_record import ShopRecord


class VipTier(ShopRecord, table=True):
    __tablename__ = "vip_tiers"
    __table_args__ = (
        CheckConstraint("min_completed_spend_minor >= 0", name="ck_vip_tiers_threshold"),
    )

    code: str = Field(unique=True)
    min_completed_spend_minor: int = Field(sa_type=BigInteger, unique=True)
