"""Storefront product prices show the best active sale (DH02)."""

from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.main import db
from app.model.product import Product
from app.model.promotion import Promotion
from app.model.promotion_product import PromotionProduct
from tests.integration_tests.test_public_catalog import catalog  # noqa: F401


def add_sale(slug, *, value=1000, days=(-1, 1)):
    now = datetime.now(timezone.utc)
    with db.session() as session:
        product = session.scalar(select(Product).where(Product.slug == slug))
        promotion = Promotion(
            name=f"Sale {slug}", kind="sale", discount_type="percent", discount_value=value,
            starts_at=now + timedelta(days=days[0]), ends_at=now + timedelta(days=days[1]),
            is_active=True,
        )
        session.add(promotion)
        session.flush()
        session.add(PromotionProduct(promotion_id=promotion.id, product_id=product.id, min_quantity=1))
        session.commit()


def test_detail_shows_final_price_and_promotion(catalog):
    add_sale("demo-trail-x1")
    detail = catalog.get("/api/v1/products/demo-trail-x1").json()["data"]
    for variant in detail["variants"]:
        expected_discount = variant["unit_price_minor"] * 1000 // 10_000
        assert variant["discount_minor"] == expected_discount
        assert variant["final_price_minor"] == variant["unit_price_minor"] - expected_discount
        assert variant["promotion_name"] == "Sale demo-trail-x1"


def test_card_min_final_price_uses_cheapest_discounted_variant(catalog):
    add_sale("demo-trail-x1")
    item = catalog.get("/api/v1/products", params={"q": "Trail X1"}).json()["data"]["items"][0]
    detail = catalog.get("/api/v1/products/demo-trail-x1").json()["data"]
    assert item["min_final_price_minor"] == min(v["final_price_minor"] for v in detail["variants"])
    assert item["min_final_price_minor"] < item["min_price_minor"]


def test_upcoming_and_expired_sales_keep_original_price(catalog):
    add_sale("demo-trail-x1", days=(1, 2))
    add_sale("demo-trail-x1", days=(-3, -2))
    detail = catalog.get("/api/v1/products/demo-trail-x1").json()["data"]
    for variant in detail["variants"]:
        assert variant["discount_minor"] == 0
        assert variant["final_price_minor"] == variant["unit_price_minor"]
        assert variant["promotion_name"] is None
    item = catalog.get("/api/v1/products", params={"q": "Trail X1"}).json()["data"]["items"][0]
    assert item["min_final_price_minor"] == item["min_price_minor"]
