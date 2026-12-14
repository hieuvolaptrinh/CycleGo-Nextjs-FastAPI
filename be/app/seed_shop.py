"""Seed the CycleGo demo catalog with `python -m app.seed_shop`."""

from base64 import b64encode
from decimal import Decimal

from sqlalchemy import create_engine, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.engine import Connection

from app.commerce.bicycle_specs.model import BicycleSpecs
from app.commerce.brand.model import Brand
from app.commerce.category.model import Category
from app.commerce.inventory.model import Inventory
from app.commerce.product.model import Product
from app.commerce.product_variant.model import ProductVariant
from app.core.config import configs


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


def seed_catalog(connection: Connection) -> None:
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
        variant_id = insert_or_find(
            connection,
            ProductVariant.__table__,
            "sku",
            product_id=product_id,
            sku=sku,
            size=size,
            color=color,
            unit_price_minor=price,
        )
        connection.execute(
            insert(Inventory.__table__)
            .values(variant_id=variant_id, on_hand=on_hand)
            .on_conflict_do_nothing(index_elements=["variant_id"])
        )


def main() -> None:
    engine = create_engine(configs.DATABASE_URI)
    with engine.begin() as connection:
        seed_catalog(connection)
    print("CycleGo demo catalog is ready.")


if __name__ == "__main__":
    main()
