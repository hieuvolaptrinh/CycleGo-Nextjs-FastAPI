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


def test_price_range_matches_discounted_sku_before_pagination(catalog):
    add_sale("demo-trail-x1")

    def search(**params):
        response = catalog.get("/api/v1/products", params={"q": "Trail X1", **params})
        assert response.status_code == 200
        return response.json()["data"]

    page = search(min_price=4050000, max_price=4050000, sort="price_desc", brand="demo-trail")
    assert page["price_filter_basis"] == "final"
    assert page["total"] == 1
    assert page["items"][0]["matched_final_price_minor"] == 4050000
    assert search(max_price=4049999)["total"] == 0
    assert search(min_price=4300000)["total"] == 0
    assert search(min_price=4100000)["items"][0]["matched_final_price_minor"] == 4140000
    assert search(min_price=4100000, in_stock=True)["total"] == 0
    assert search(max_price=4100000, page_size=1, page=2)["items"] == []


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


def test_brand_and_price_sort_across_pages(catalog):
    brands = catalog.get("/api/v1/brands").json()["data"]
    assert "demo-trail" in {brand["slug"] for brand in brands}
    add_sale("demo-trail-x1", value=9900)
    for direction, first in [("price_asc", "demo-trail-x1"), ("price_desc", "demo-trail-helmet")]:
        items = []
        for page in (1, 2):
            response = catalog.get("/api/v1/products", params={
                "brand": "demo-trail", "sort": direction, "page_size": 1, "page": page,
            })
            assert response.status_code == 200
            data = response.json()["data"]
            assert data["total"] == 2
            items.extend(data["items"])
        assert items[0]["slug"] == first
        assert len({item["id"] for item in items}) == 2
        assert all(item["brand"]["slug"] == "demo-trail" for item in items)
    assert catalog.get("/api/v1/products?sort=bad").status_code == 422
    assert catalog.get("/api/v1/products?brand=unknown").json()["data"]["total"] == 0
