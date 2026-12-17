from sqlalchemy import CheckConstraint, ForeignKeyConstraint
from sqlmodel import Field

from app.model.shop_record import ShopRecord


class ProductImage(ShopRecord, table=True):
    __tablename__ = "product_images"
    __table_args__ = (
        ForeignKeyConstraint(
            ["variant_id", "product_id"], ["product_variants.id", "product_variants.product_id"]
        ),
        CheckConstraint("sort_order >= 0", name="ck_product_images_sort_order"),
    )

    product_id: int = Field(foreign_key="products.id", index=True)
    variant_id: int | None = None
    url: str
    sort_order: int = Field(default=0, sa_column_kwargs={"server_default": "0"})
