from sqlalchemy import BigInteger, CheckConstraint, Index, UniqueConstraint, text
from sqlmodel import Field

from app.model.shop_record import ShopRecord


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
