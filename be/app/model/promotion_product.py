from sqlalchemy import CheckConstraint, UniqueConstraint
from sqlmodel import Field

from app.model.shop_record import ShopRecord


class PromotionProduct(ShopRecord, table=True):
    __tablename__ = "promotion_products"
    __table_args__ = (
        UniqueConstraint("promotion_id", "product_id", name="uq_promotion_products_product"),
        CheckConstraint("min_quantity > 0", name="ck_promotion_products_quantity"),
    )

    promotion_id: int = Field(foreign_key="promotions.id", ondelete="CASCADE")
    product_id: int = Field(foreign_key="products.id", index=True)
    min_quantity: int
