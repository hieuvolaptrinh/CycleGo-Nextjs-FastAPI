import hashlib
import json
import unicodedata

from sqlalchemy import BigInteger, CheckConstraint, JSON, event, UniqueConstraint, text
from sqlmodel import Field

from app.model.shop_record import ShopRecord


class ProductVariant(ShopRecord, table=True):
    __tablename__ = "product_variants"
    __table_args__ = (
        UniqueConstraint("id", "product_id", name="uq_product_variants_id_product"),
        CheckConstraint("unit_price_minor >= 0", name="ck_product_variants_price"),
        CheckConstraint("btrim(size) <> ''", name="ck_product_variants_size"),
        CheckConstraint("btrim(color) <> ''", name="ck_product_variants_color"),
        UniqueConstraint("product_id", "option_signature", name="uq_product_variants_options"),
    )

    product_id: int = Field(foreign_key="products.id")
    sku: str = Field(unique=True)
    size: str | None = None
    color: str | None = None
    unit_price_minor: int = Field(sa_type=BigInteger)
    is_active: bool = Field(default=True, sa_column_kwargs={"server_default": text("true")})

    options: dict[str, str] = Field(default_factory=dict, sa_type=JSON)
    color_hex: str | None = None
    option_signature: str = Field(default="", max_length=64)


def option_signature(options: dict[str, str]) -> str:
    def normalize(value: str) -> str:
        return unicodedata.normalize("NFC", value.strip()).casefold()

    pairs = sorted((normalize(k), normalize(v)) for k, v in options.items())
    return hashlib.sha256(json.dumps(pairs, ensure_ascii=False).encode()).hexdigest()


@event.listens_for(ProductVariant, "before_insert")
@event.listens_for(ProductVariant, "before_update")
def synchronize_options(mapper, connection, variant: ProductVariant) -> None:
    options = dict(variant.options or {})
    for key, value in (("Size", variant.size), ("Màu sắc", variant.color)):
        if value is None:
            options.pop(key, None)
        else:
            options[key] = value
    variant.options = options
    variant.option_signature = option_signature(options)
