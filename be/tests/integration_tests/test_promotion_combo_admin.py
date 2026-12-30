from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.main import db as app_db
from app.model.product import Product
from app.model.product_variant import ProductVariant
from app.model.promotion import Promotion
from app.model.promotion_product import PromotionProduct
from app.model.vip_tier import VipTier
from tests.integration_tests.test_checkout_promotions import add_helmet, quote
from tests.integration_tests.test_checkout_shipping import shipping  # noqa: F401
from tests.integration_tests.test_promotion_sale import (  # noqa: F401
    API,
    _auth,
    _payload,
    _product_id,
    _public_variants,
    admin,
    customer,
    db,
    engine,
)

BIKE_SLUG = "demo-trail-x1"
HELMET_SLUG = "demo-trail-helmet"




def _combo_payload(engine, **overrides):
    body = _payload(
        engine,
        name="Combo test",
        kind="combo",
        discount_value=450_000,
        product_ids=[_product_id(engine, BIKE_SLUG), _product_id(engine, HELMET_SLUG)],
    )
    body.pop("discount_type", None)
    body.update(overrides)
    return body


def _create(client, admin, body):
    return client.post(f"{API}/admin/promotions", json=body, headers=admin)


# AC-1/AC-3: admin tạo combo: kind=combo, giảm cố định, số lượng tối thiểu, đủ ≥ 2 sản phẩm.
def test_admin_creates_combo_with_fixed_discount(client, db, admin):
    response = _create(client, admin, _combo_payload(db, min_quantity=2))
    assert response.status_code == 201, response.text
    body = response.json()["data"]
    assert body["kind"] == "combo"
    assert body["discount_type"] == "fixed"
    assert body["discount_value"] == 450_000
    assert body["min_quantity"] == 2
    assert len(body["product_ids"]) == 2


def test_combo_defaults_to_fixed_and_sale_defaults_to_percent(client, db, admin):
    combo = _create(client, admin, _combo_payload(db)).json()["data"]
    assert combo["discount_type"] == "fixed"
    sale = _create(client, admin, _payload(db)).json()["data"]
    assert sale["kind"] == "sale"
    assert sale["discount_type"] == "percent"
    assert sale["min_quantity"] == 1


def test_invalid_combo_payload_returns_422_and_writes_nothing(client, db, admin, engine):
    bike = _product_id(db, BIKE_SLUG)
    helmet = _product_id(db, HELMET_SLUG)
    cases = [
        _combo_payload(db, discount_type="percent", discount_value=1000),  # combo phải fixed
        _combo_payload(db, product_ids=[bike]),  # combo cần ≥ 2 sản phẩm
        _combo_payload(db, product_ids=[bike, bike]),  # trùng sản phẩm
        _combo_payload(db, min_quantity=0),  # số lượng tối thiểu > 0
        _combo_payload(db, kind="vip"),  # kind không hỗ trợ
        _combo_payload(db, product_ids=[bike, 999_999]),  # sản phẩm không tồn tại
    ]
    for body in cases:
        response = _create(client, admin, body)
        assert response.status_code == 422, body
        assert response.json()["errors"]

    with Session(engine) as session:
        assert session.query(Promotion).count() == 0
        assert session.query(PromotionProduct).count() == 0


def test_sale_still_rejects_fixed_discount(client, db, admin):
    response = _create(client, admin, _payload(db, discount_type="fixed", discount_value=1000))
    assert response.status_code == 422


# AC-4 (admin): list lọc được theo kind, kind không hợp lệ bị từ chối.
def test_admin_list_filters_by_kind(client, db, admin):
    sale_id = _create(client, admin, _payload(db)).json()["data"]["id"]
    combo_id = _create(client, admin, _combo_payload(db)).json()["data"]["id"]

    def ids(query: str) -> set[int]:
        response = client.get(f"{API}/admin/promotions{query}", headers=admin)
        assert response.status_code == 200
        return {item["id"] for item in response.json()["data"]["items"]}

    everything = ids("")
    assert {sale_id, combo_id} <= everything
    assert combo_id in ids("?kind=combo")
    assert sale_id not in ids("?kind=combo")
    assert sale_id in ids("?kind=sale")
    assert combo_id not in ids("?kind=sale")
    assert client.get(f"{API}/admin/promotions?kind=vip", headers=admin).status_code == 200
    assert client.get(f"{API}/admin/promotions?kind=invalid", headers=admin).status_code == 422


def test_public_price_list_excludes_combo(client, db, admin):
    _create(client, admin, _combo_payload(db))
    assert _public_variants(client) == {}


# PATCH: combo giữ kind và discount_type; percent vẫn bị giới hạn 1–10000.
def test_patch_combo_value_and_percent_cap(client, db, admin):
    combo = _create(client, admin, _combo_payload(db)).json()["data"]
    response = client.patch(
        f"{API}/admin/promotions/{combo['id']}", json={"discount_value": 250_000}, headers=admin
    )
    assert response.status_code == 200
    assert response.json()["data"]["discount_value"] == 250_000
    assert response.json()["data"]["kind"] == "combo"

    sale = _create(client, admin, _payload(db)).json()["data"]
    response = client.patch(
        f"{API}/admin/promotions/{sale['id']}", json={"discount_value": 10_001}, headers=admin
    )
    assert response.status_code == 422


def test_patch_combo_rejects_single_product_and_orphan_min_quantity(client, db, admin):
    combo = _create(client, admin, _combo_payload(db)).json()["data"]
    url = f"{API}/admin/promotions/{combo['id']}"
    bike = _product_id(db, BIKE_SLUG)
    assert client.patch(url, json={"product_ids": [bike]}, headers=admin).status_code == 422
    assert client.patch(url, json={"min_quantity": 2}, headers=admin).status_code == 422


# AC-1/AC-2 end-to-end: combo do admin tạo được áp dụng ở giỏ/báo giá khi đủ món.
def test_admin_created_combo_applies_at_quote_and_drops_when_item_removed(client, shipping, engine):
    item_id = add_helmet(shipping)
    with app_db.session() as session:
        bike_product = session.get(ProductVariant, shipping["variant_id"]).product_id
        helmet_product = session.scalar(select(Product.id).where(Product.slug == "promotion-helmet"))
    now = datetime.now(timezone.utc)
    body = {
        "name": "Combo admin checkout",
        "kind": "combo",
        "discount_value": 450_000,
        "starts_at": (now - timedelta(days=1)).isoformat(),
        "ends_at": (now + timedelta(days=1)).isoformat(),
        "product_ids": [bike_product, helmet_product],
    }
    response = client.post(f"{API}/admin/promotions", json=body, headers=_auth(engine, "admin"))
    assert response.status_code == 201, response.text
    promotion_id = response.json()["data"]["id"]

    with app_db.session() as session:
        assert session.get(Promotion, promotion_id).kind == "combo"

    previous = quote(client, shipping)
    assert previous["discount_minor"] == 450_000
    assert previous["discounts"][0]["promotion_kind"] == "combo"

    assert client.delete(f"/api/v1/cart/items/{item_id}", headers=shipping["headers"]).status_code == 204
    current = quote(client, shipping)
    assert current["discount_minor"] == 0
    assert current["discounts"] == []


def test_admin_list_includes_managed_vip_promotions(client, db, admin):
    now = datetime.now(timezone.utc)
    with app_db.session() as session:
        tier = VipTier(code="VIPHIDE", min_completed_spend_minor=1)
        session.add(tier)
        session.flush()
        session.add(Promotion(
            name="VIP hidden", kind="vip", discount_type="percent", discount_value=500,
            starts_at=now - timedelta(days=1), ends_at=now + timedelta(days=1), vip_tier_id=tier.id,
        ))
        session.commit()
    response = client.get(f"{API}/admin/promotions", headers=admin)
    assert response.status_code == 200, response.text
    assert "VIP hidden" in {item["name"] for item in response.json()["data"]["items"]}
