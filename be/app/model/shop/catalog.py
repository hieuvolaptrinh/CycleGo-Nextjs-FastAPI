from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    ForeignKeyConstraint,
    Index,
    UniqueConstraint,
    text,
)
from sqlmodel import Field, SQLModel

from .base import ShopRecord


class Category(ShopRecord, table=True):
    __tablename__ = "categories"

    name: str
    slug: str = Field(unique=True)


class Brand(ShopRecord, table=True):
    __tablename__ = "brands"

    name: str
    slug: str = Field(unique=True)
    logo_url: str | None = None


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


class BicycleSpecs(SQLModel, table=True):
    __tablename__ = "bicycle_specs"
    __table_args__ = (
        ForeignKeyConstraint(
            ["product_id", "product_type"], ["products.id", "products.product_type"]
        ),
        CheckConstraint("product_type = 'bicycle'", name="ck_bicycle_specs_type"),
        CheckConstraint("wheel_size_inches > 0", name="ck_bicycle_specs_wheel_size"),
        CheckConstraint("gear_count > 0", name="ck_bicycle_specs_gear_count"),
    )

    product_id: int = Field(primary_key=True)
    product_type: str = Field(default="bicycle", sa_column_kwargs={"server_default": "bicycle"})
    wheel_size_inches: Decimal | None = Field(default=None, max_digits=5, decimal_places=2)
    frame_material: str | None = None
    brake_type: str | None = None
    gear_count: int | None = None


class ProductVariant(ShopRecord, table=True):
    __tablename__ = "product_variants"
    __table_args__ = (
        UniqueConstraint("id", "product_id", name="uq_product_variants_id_product"),
        CheckConstraint("unit_price_minor >= 0", name="ck_product_variants_price"),
        CheckConstraint("btrim(size) <> ''", name="ck_product_variants_size"),
        CheckConstraint("btrim(color) <> ''", name="ck_product_variants_color"),
        Index(
            "uq_product_variants_options",
            "product_id",
            text("lower(btrim(size))"),
            text("lower(btrim(color))"),
            unique=True,
            postgresql_nulls_not_distinct=True,
        ),
    )

    product_id: int = Field(foreign_key="products.id")
    sku: str = Field(unique=True)
    size: str | None = None
    color: str | None = None
    unit_price_minor: int = Field(sa_type=BigInteger)
    is_active: bool = Field(default=True, sa_column_kwargs={"server_default": text("true")})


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
