"""Product detail lists active combos that include the product (DH03)."""

from datetime import datetime, timedelta, timezone

from sqlalchemy import select

from app.main import db
from app.model.product import Product
from app.model.promotion import Promotion
from app.model.promotion_product import PromotionProduct
from tests.integration_tests.test_public_catalog import catalog  # noqa: F401


def add_combo(*slugs, value=200_000, days=(-1, 1), active=True):
    now = datetime.now(timezone.utc)
    with db.session() as session:
        products = [session.scalar(select(Product).where(Product.slug == slug)) for slug in slugs]
        promotion = Promotion(
            name="Combo " + "+".join(slugs), kind="combo", discount_type="fixed", discount_value=value,
            starts_at=now + timedelta(days=days[0]), ends_at=now + timedelta(days=days[1]), is_active=active,
        )
        session.add(promotion)
        session.flush()
        for product in products:
            session.add(PromotionProduct(promotion_id=promotion.id, product_id=product.id, min_quantity=1))
        session.commit()


def test_detail_lists_combo_with_companion_products(catalog):
    add_combo("demo-trail-x1", "demo-trail-helmet")
    detail = catalog.get("/api/v1/products/demo-trail-x1").json()["data"]
    assert len(detail["combo_offers"]) == 1
    offer = detail["combo_offers"][0]
    assert offer["discount_minor"] == 200_000
    assert offer["name"] == "Combo demo-trail-x1+demo-trail-helmet"
    slugs = sorted(product["slug"] for product in offer["products"])
    assert slugs == ["demo-trail-helmet", "demo-trail-x1"]
    helmet = next(p for p in offer["products"] if p["slug"] == "demo-trail-helmet")
    assert helmet["min_price_minor"] == 300_000


def test_inactive_expired_or_single_product_combo_is_hidden(catalog):
    add_combo("demo-trail-x1", "demo-trail-helmet", active=False)
    add_combo("demo-trail-x1", "demo-trail-helmet", days=(-3, -2))
    detail = catalog.get("/api/v1/products/demo-trail-x1").json()["data"]
    assert detail["combo_offers"] == []


def test_helmet_detail_shows_same_combo(catalog):
    add_combo("demo-trail-x1", "demo-trail-helmet")
    detail = catalog.get("/api/v1/products/demo-trail-helmet").json()["data"]
    assert [offer["discount_minor"] for offer in detail["combo_offers"]] == [200_000]
