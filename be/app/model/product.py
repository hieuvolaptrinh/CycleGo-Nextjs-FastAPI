from sqlalchemy import CheckConstraint, UniqueConstraint, text
from sqlmodel import Field

from app.model.shop_record import ShopRecord


class Product(ShopRecord, table=True):
    __tablename__ = "products"
    __table_args__ = (
        CheckConstraint("product_type IN ('bicycle', 'accessory')", name="ck_products_type"),
        UniqueConstraint("id", "product_type", name="uq_products_id_type"),
    )

    category_id: int = Field(foreign_key="categories.id", index=True)
    brand_id: int | None = Field(default=None, foreign_key="brands.id", index=True)
    name: str
    slug: str = Field(unique=True)
    product_type: str
    is_active: bool = Field(default=True, sa_column_kwargs={"server_default": text("true")})
    description: str = Field(default="", sa_column_kwargs={"server_default": ""})
    short_description: str = Field(default="", sa_column_kwargs={"server_default": ""})
    version: int = Field(default=1, sa_column_kwargs={"server_default": "1"})
