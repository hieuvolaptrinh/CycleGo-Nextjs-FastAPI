"""BS-11: historical order lines stay readable as the catalog changes."""

import pytest
from sqlalchemy import delete, select

from app.main import db
from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant
from tests.integration_tests.test_order_read_api import (
    auth_key,  # noqa: F401
    order_read_seed,  # noqa: F401
)


def detail(client, seed):
    response = client.get(
        f"/api/v1/orders/{seed['latest_order_code']}", headers=seed["headers"]
    )
    assert response.status_code == 200
    return response.json()["data"]


@pytest.mark.parametrize("inactive", ["product", "variant"])
def test_order_keeps_image_but_does_not_link_to_unavailable_catalog_item(
    client, order_read_seed, inactive
):
    before = detail(client, order_read_seed)
    original = before["items"][0]
    with db.session() as session, session.begin():
        variant = session.get(ProductVariant, original["variant_id"])
        product = session.get(Product, variant.product_id)
        (product if inactive == "product" else variant).is_active = False
        product.name = "Renamed after purchase"
        variant.unit_price_minor = 999_000
        variant.sku = "NEW-CATALOG-SKU"
        variant.color = "New color"

    after = detail(client, order_read_seed)
    assert after["items"] == [{**original, "product_slug": None}]
    for field in ("subtotal_minor", "discount_minor", "shipping_fee_minor", "total_minor"):
        assert after[field] == before[field]


def test_multiple_order_lines_use_their_own_images_and_allow_missing_images(
    client, order_read_seed
):
    first = detail(client, order_read_seed)["items"][0]
    with db.session() as session, session.begin():
        order = session.scalar(select(Order).where(
            Order.order_code == order_read_seed["latest_order_code"]
        ))
        bike = session.get(ProductVariant, first["variant_id"])
        product = session.get(Product, bike.product_id)
        blue = ProductVariant(
            product_id=product.id, sku="TRAIL-X1-BLUE",
            color="Blue", unit_price_minor=50_000,
        )
        helmet = Product(
            category_id=product.category_id, name="Helmet",
            slug="order-helmet", product_type="accessory",
        )
        session.add_all([blue, helmet])
        session.flush()
        black_helmet = ProductVariant(
            product_id=helmet.id, sku="HELMET-BLACK", color="Black", unit_price_minor=20_000,
        )
        red_helmet = ProductVariant(
            product_id=helmet.id, sku="HELMET-RED", color="Red", unit_price_minor=20_000,
        )
        session.add_all([black_helmet, red_helmet])
        session.flush()
        session.add_all([
            ProductImage(product_id=product.id, url="/later.webp", sort_order=0),
            ProductImage(
                product_id=helmet.id, variant_id=red_helmet.id,
                url="/red-helmet.webp",
            ),
            OrderItem(
                order_id=order.id, variant_id=blue.id, sku_at_purchase=blue.sku,
                product_name_at_purchase=product.name, color_at_purchase="Blue",
                unit_price_minor=50_000, quantity=1,
            ),
            OrderItem(
                order_id=order.id, variant_id=black_helmet.id,
                sku_at_purchase=black_helmet.sku, product_name_at_purchase="Helmet",
                color_at_purchase="Black", unit_price_minor=20_000, quantity=1,
            ),
        ])
        order.subtotal_minor += 70_000
        order.total_minor += 70_000
        product_id, blue_id, helmet_id = product.id, blue.id, black_helmet.id

    before = detail(client, order_read_seed)
    items = {item["variant_id"]: item for item in before["items"]}
    assert before["item_count"] == 3
    assert items[first["variant_id"]]["image_url"] == "/trail-black.webp"
    assert items[blue_id]["image_url"] == "/default.webp"
    assert items[helmet_id]["image_url"] is None
    assert sum(item["line_subtotal_minor"] for item in items.values()) == before["subtotal_minor"]

    with db.session() as session, session.begin():
        session.execute(delete(ProductImage).where(
            ProductImage.product_id == product_id,
            ProductImage.variant_id.is_(None),
        ))
    after = detail(client, order_read_seed)
    expected = [{**item, "image_url": None} if item["variant_id"] == blue_id else item
                for item in before["items"]]
    assert after["items"] == expected
    assert after["total_minor"] == before["total_minor"]


def test_order_without_images_or_discount_records_still_returns_its_snapshot(
    client, order_read_seed
):
    before = detail(client, order_read_seed)
    with db.session() as session, session.begin():
        session.execute(delete(ProductImage))
    after = detail(client, order_read_seed)
    assert after["discounts"] == []
    assert after["items"] == [{**before["items"][0], "image_url": None}]
    assert after["total_minor"] == before["total_minor"]
    assert client.get(f"/api/v1/orders/{order_read_seed['latest_order_code']}").status_code == 401
    assert client.get(
        f"/api/v1/orders/{order_read_seed['other_order_code']}",
        headers=order_read_seed["headers"],
    ).status_code == 404
