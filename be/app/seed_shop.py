"""Seed the CycleGo demo catalog with `python -m app.seed_shop`."""

from base64 import b64encode
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import create_engine, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.engine import Connection

from app.core.config import configs
from app.model.bicycle_specs import BicycleSpecs
from app.model.brand import Brand
from app.model.category import Category
from app.model.inventory import Inventory
from app.model.product import Product
from app.model.promotion import Promotion
from app.model.promotion_product import PromotionProduct
from app.model.vip_tier import VipTier
from app.model.product_variant import ProductVariant, option_signature


def insert_or_find(connection: Connection, table, key: str, **values) -> int:
    key_column = table.c[key]
    statement = (
        insert(table)
        .values(**values)
        .on_conflict_do_nothing(index_elements=[key_column])
        .returning(table.c.id)
    )
    inserted_id = connection.execute(statement).scalar_one_or_none()
    if inserted_id is not None:
        return inserted_id
    return connection.execute(select(table.c.id).where(key_column == values[key])).scalar_one()


def find_or_insert_promotion(connection: Connection, name: str, **values) -> int:
    # promotions has no unique key besides id, so look up by name instead of ON CONFLICT.
    table = Promotion.__table__
    existing_id = connection.execute(
        select(table.c.id).where(table.c.name == name)
    ).scalar_one_or_none()
    if existing_id is not None:
        return existing_id
    return connection.execute(
        insert(table).values(name=name, **values).returning(table.c.id)
    ).scalar_one()


def seed_promotions(connection: Connection, bicycle_id: int, helmet_id: int) -> None:
    starts_at = datetime(2026, 1, 1, tzinfo=timezone.utc)
    ends_at = datetime(2027, 12, 31, 23, 59, 59, tzinfo=timezone.utc)

    # MEMBER is the default tier (threshold 0): every customer reaches it.
    insert_or_find(
        connection,
        VipTier.__table__,
        "code",
        code="MEMBER",
        min_completed_spend_minor=0,
    )
    vip_tier_id = insert_or_find(
        connection,
        VipTier.__table__,
        "code",
        code="VIP1",
        min_completed_spend_minor=10_000_000,
    )

    sale_id = find_or_insert_promotion(
        connection,
        "Sale 10% Trail X1",
        kind="sale",
        discount_type="percent",
        discount_value=1000,
        starts_at=starts_at,
        ends_at=ends_at,
        is_active=True,
    )
    combo_id = find_or_insert_promotion(
        connection,
        "Combo xe + mũ Trail",
        kind="combo",
        discount_type="fixed",
        discount_value=200_000,
        starts_at=starts_at,
        ends_at=ends_at,
        is_active=True,
    )
    find_or_insert_promotion(
        connection,
        "VIP1 giảm 5%",
        kind="vip",
        discount_type="percent",
        discount_value=500,
        vip_tier_id=vip_tier_id,
        starts_at=starts_at,
        ends_at=ends_at,
        is_active=True,
    )

    # VIP has no promotion_products rows: it applies to the whole cart.
    links = (
        (sale_id, bicycle_id),
        (combo_id, bicycle_id),
        (combo_id, helmet_id),
    )
    for promotion_id, product_id in links:
        connection.execute(
            insert(PromotionProduct.__table__)
            .values(promotion_id=promotion_id, product_id=product_id, min_quantity=1)
            .on_conflict_do_nothing(index_elements=["promotion_id", "product_id"])
        )


def seed_catalog(connection: Connection) -> tuple[int, int]:
    # Keep the demo logo self-contained so it works without an external image host.
    logo = (
        '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="64">'
        '<rect width="128" height="64" rx="8" fill="#123b30"/>'
        '<text x="64" y="39" text-anchor="middle" fill="white" '
        'font-family="sans-serif" font-size="20">TRAIL</text></svg>'
    )
    brand_id = insert_or_find(
        connection,
        Brand.__table__,
        "slug",
        name="Trail Demo",
        slug="demo-trail",
        logo_url="data:image/svg+xml;base64," + b64encode(logo.encode()).decode("ascii"),
    )
    bicycle_category_id = insert_or_find(
        connection, Category.__table__, "slug", name="Xe địa hình", slug="demo-mtb"
    )
    helmet_category_id = insert_or_find(
        connection, Category.__table__, "slug", name="Mũ bảo hiểm", slug="demo-helmets"
    )
    bicycle_id = insert_or_find(
        connection,
        Product.__table__,
        "slug",
        name="Trail X1",
        slug="demo-trail-x1",
        category_id=bicycle_category_id,
        brand_id=brand_id,
        product_type="bicycle",
    )
    helmet_id = insert_or_find(
        connection,
        Product.__table__,
        "slug",
        name="Mũ Trail",
        slug="demo-trail-helmet",
        category_id=helmet_category_id,
        brand_id=brand_id,
        product_type="accessory",
    )
    connection.execute(
        insert(BicycleSpecs.__table__)
        .values(
            product_id=bicycle_id,
            wheel_size_inches=Decimal(29),
            frame_material="Nhôm",
            brake_type="Phanh đĩa",
            gear_count=18,
        )
        .on_conflict_do_nothing(index_elements=["product_id"])
    )

    variants = (
        (bicycle_id, "DEMO-X1-M-BLK", "M", "Đen", 4_500_000, 1),
        (bicycle_id, "DEMO-X1-L-RED", "L", "Đỏ", 4_600_000, 0),
        (helmet_id, "DEMO-HELMET", None, None, 300_000, 8),
    )
    for product_id, sku, size, color, price, on_hand in variants:
        # Core inserts bypass the ProductVariant ORM listener.
        options = {key: value for key, value in (("Size", size), ("Màu sắc", color)) if value}
        variant_id = insert_or_find(
            connection,
            ProductVariant.__table__,
            "sku",
            product_id=product_id,
            sku=sku,
            size=size,
            color=color,
            options=options,
            option_signature=option_signature(options),
            unit_price_minor=price,
        )
        connection.execute(
            insert(Inventory.__table__)
            .values(variant_id=variant_id, on_hand=on_hand)
            .on_conflict_do_nothing(index_elements=["variant_id"])
        )
    return bicycle_id, helmet_id


def main() -> None:
    engine = create_engine(configs.DATABASE_URI)
    with engine.begin() as connection:
        bicycle_id, helmet_id = seed_catalog(connection)
        seed_promotions(connection, bicycle_id, helmet_id)
    print("CycleGo demo catalog is ready.")


if __name__ == "__main__":
    main()
