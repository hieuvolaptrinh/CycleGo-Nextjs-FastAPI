from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from sqlalchemy import select

from app.core.config import configs
from app.main import db
from app.model.cart import Cart
from app.model.cart_item import CartItem
from app.model.inventory import Inventory
from app.model.order import Order
from app.model.order_discount import OrderDiscount
from app.model.payment import Payment
from app.model.product import Product
from app.model.product_variant import ProductVariant
from app.model.promotion import Promotion
from app.model.promotion_product import PromotionProduct
from app.model.vip_tier import VipTier
from tests.integration_tests.test_checkout_shipping import shipping  # noqa: F401


def offer(seed, *, kind="sale", value=1000, fixed=False, helmet=False):
    now = datetime.now(timezone.utc)
    with db.session() as session:
        variant = session.get(ProductVariant, seed["variant_id"])
        vip_id = None
        if kind == "vip":
            tier = VipTier(code="VIP1", min_completed_spend_minor=10_000_000)
            session.add(tier)
            session.flush()
            vip_id = tier.id
        promotion = Promotion(
            name=f"Checkout {kind}", kind=kind,
            discount_type="fixed" if fixed else "percent", discount_value=value,
            starts_at=now - timedelta(days=1), ends_at=now + timedelta(days=1),
            vip_tier_id=vip_id,
        )
        session.add(promotion)
        session.flush()
        if kind != "vip":
            session.add(PromotionProduct(promotion_id=promotion.id, product_id=variant.product_id, min_quantity=1))
        if helmet:
            product = session.scalar(select(Product).where(Product.slug == "promotion-helmet"))
            session.add(PromotionProduct(promotion_id=promotion.id, product_id=product.id, min_quantity=1))
        promotion_id = promotion.id
        session.commit()
        return promotion_id


def add_helmet(seed):
    with db.session() as session:
        bike = session.get(Product, session.get(ProductVariant, seed["variant_id"]).product_id)
        helmet = Product(category_id=bike.category_id, name="Helmet", slug="promotion-helmet", product_type="accessory")
        session.add(helmet)
        session.flush()
        variant = ProductVariant(product_id=helmet.id, sku="PROMO-HELMET", unit_price_minor=300_000)
        session.add(variant)
        session.flush()
        session.add(Inventory(variant_id=variant.id, on_hand=10))
        cart = session.scalar(select(Cart).where(Cart.user_id == seed["buyer_id"]))
        item = CartItem(cart_id=cart.id, variant_id=variant.id, quantity=1)
        session.add(item)
        session.flush()
        item_id = item.id
        session.commit()
        return item_id


def completed_spend(seed, *, status="COMPLETED"):
    with db.session() as session:
        session.add(Order(
            user_id=seed["buyer_id"], order_code="HISTORY-1", checkout_key="history",
            checkout_fingerprint="history", status=status, currency="VND",
            recipient_name="Buyer", recipient_phone="0900000000", shipping_address_text="HCM",
            subtotal_minor=10_000_000, discount_minor=0, shipping_fee_minor=0, total_minor=10_000_000,
        ))
        session.commit()


def quote(client, seed, method="standard"):
    response = client.post("/api/v1/orders/quote", headers=seed["headers"], json={
        "address_id": seed["address_id"], "delivery_method": method,
    })
    assert response.status_code == 200, response.text
    return response.json()["data"]


def create(client, seed, total=None, key="promotion-checkout"):
    return client.post("/api/v1/orders", headers=seed["headers"], json={
        "address_id": seed["address_id"], "checkout_key": key,
        "expected_total_minor": total, "expected_shipping_fee_minor": 60_000,
    })


def test_combo_discount_is_saved_and_matches_stripe(client, shipping, monkeypatch):
    add_helmet(shipping)
    promotion_id = offer(shipping, kind="combo", value=450_000, fixed=True, helmet=True)
    preview = quote(client, shipping)
    assert preview["subtotal_minor"] == 3_300_000
    assert preview["discount_minor"] == 450_000
    assert preview["total_minor"] == 2_910_000
    response = create(client, shipping, preview["total_minor"])
    assert response.status_code == 200
    order = response.json()["data"]
    assert order["discounts"] == preview["discounts"]
    assert order["total_minor"] == preview["total_minor"]
    with db.session() as session:
        saved = session.scalar(select(OrderDiscount))
        assert (saved.order_id, saved.promotion_id, saved.amount_minor) == (order["id"], promotion_id, 450_000)
    monkeypatch.setattr(configs, "STRIPE_SECRET_KEY", "sk_test_promotion")
    monkeypatch.setattr(configs, "STRIPE_SUCCESS_URL", "https://example.test/success")
    monkeypatch.setattr(configs, "STRIPE_CANCEL_URL", "https://example.test/cancel")
    sdk = Mock(return_value=SimpleNamespace(id="cs_promotion", url="https://example.test/checkout"))
    monkeypatch.setattr("stripe.checkout.Session.create", sdk)
    response = client.post("/api/v1/payments/stripe/checkout-session", headers=shipping["headers"], json={"order_code": order["order_code"]})
    assert response.status_code == 200
    assert sdk.call_args.kwargs["line_items"][0]["price_data"]["unit_amount"] == preview["total_minor"]
    with db.session() as session:
        assert session.scalar(select(Payment)).amount_minor == preview["total_minor"]


def test_removing_combo_item_recalculates_and_rejects_old_total(client, shipping):
    item_id = add_helmet(shipping)
    offer(shipping, kind="combo", value=450_000, fixed=True, helmet=True)
    previous = quote(client, shipping)
    assert client.delete(f"/api/v1/cart/items/{item_id}", headers=shipping["headers"]).status_code == 204
    current = quote(client, shipping)
    assert current["discount_minor"] == 0
    assert current["discounts"] == []
    assert create(client, shipping, previous["total_minor"]).status_code == 409
    assert create(client, shipping, current["total_minor"]).status_code == 200


@pytest.mark.parametrize("status,discount", [("COMPLETED", 150_000), ("PAID", 0), ("CANCELLED", 0)])
def test_vip_counts_only_completed_orders(client, shipping, status, discount):
    completed_spend(shipping, status=status)
    offer(shipping, kind="vip", value=500)
    assert quote(client, shipping)["discount_minor"] == discount


def test_largest_promotion_wins_without_stacking(client, shipping):
    add_helmet(shipping)
    completed_spend(shipping)
    offer(shipping)
    offer(shipping, kind="combo", value=450_000, fixed=True, helmet=True)
    vip_id = offer(shipping, kind="vip", value=1500)
    result = quote(client, shipping)
    assert result["discount_minor"] == 495_000
    assert [discount["promotion_id"] for discount in result["discounts"]] == [vip_id]


def test_tie_uses_lower_id_and_fixed_discount_is_capped(client, shipping):
    first = offer(shipping, value=9_000_000, fixed=True)
    offer(shipping, value=10000)
    result = quote(client, shipping)
    assert result["discount_minor"] == 3_000_000
    assert result["total_minor"] == 60_000
    assert result["discounts"][0]["promotion_id"] == first


def test_expired_promotion_requires_confirmation_and_leaves_no_partial_order(client, shipping):
    promotion_id = offer(shipping)
    previous = quote(client, shipping)
    with db.session() as session:
        promotion = session.get(Promotion, promotion_id)
        promotion.ends_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        session.commit()
    response = create(client, shipping, previous["total_minor"])
    assert response.status_code == 409
    assert response.json()["message"] == "checkout_quote_changed"
    with db.session() as session:
        assert session.scalars(select(Order)).all() == []
        assert session.scalars(select(OrderDiscount)).all() == []
        assert session.get(Inventory, shipping["variant_id"]).reserved == 0
    assert create(client, shipping, quote(client, shipping)["total_minor"]).status_code == 200


def test_retry_keeps_discount_snapshot_after_promotion_changes(client, shipping):
    promotion_id = offer(shipping)
    first = create(client, shipping, quote(client, shipping)["total_minor"])
    assert first.status_code == 200
    with db.session() as session:
        promotion = session.get(Promotion, promotion_id)
        promotion.name = "Updated name"
        promotion.is_active = False
        session.commit()
    retry = create(client, shipping, quote(client, shipping)["total_minor"])
    assert retry.status_code == 200
    assert retry.json()["data"] == first.json()["data"]
    detail = client.get(f"/api/v1/orders/{first.json()['data']['order_code']}", headers=shipping["headers"])
    assert detail.json()["data"]["discounts"][0]["promotion_name"] == "Checkout sale"
    with db.session() as session:
        assert len(session.scalars(select(OrderDiscount)).all()) == 1


def test_stock_failure_rolls_back_discount_snapshot(client, shipping):
    offer(shipping)
    with db.session() as session:
        session.get(Inventory, shipping["variant_id"]).on_hand = 1
        session.commit()
    assert create(client, shipping).status_code == 409
    with db.session() as session:
        assert session.scalars(select(OrderDiscount)).all() == []
        assert session.scalars(select(Order)).all() == []


@pytest.mark.parametrize("state", ["inactive", "upcoming", "expired"])
def test_ineligible_promotions_use_original_prices(client, shipping, state):
    promotion_id = offer(shipping)
    now = datetime.now(timezone.utc)
    with db.session() as session:
        promotion = session.get(Promotion, promotion_id)
        if state == "inactive":
            promotion.is_active = False
        elif state == "upcoming":
            promotion.starts_at = now + timedelta(hours=1)
        else:
            promotion.ends_at = now - timedelta(seconds=1)
        session.commit()
    preview = quote(client, shipping)
    assert preview["discount_minor"] == 0
    assert preview["total_minor"] == 3_060_000


def test_percentage_rounds_down_on_eligible_goods_and_excludes_shipping(client, shipping):
    offer(shipping)
    with db.session() as session:
        session.get(ProductVariant, shipping["variant_id"]).unit_price_minor = 100_005
        session.commit()
    preview = quote(client, shipping, "express")
    assert preview["subtotal_minor"] == 200_010
    assert preview["discount_minor"] == 20_001
    assert preview["shipping_fee_minor"] == 120_000
    assert preview["total_minor"] == 300_009


def test_minimum_product_quantity_is_required(client, shipping):
    promotion_id = offer(shipping)
    with db.session() as session:
        link = session.scalar(select(PromotionProduct).where(PromotionProduct.promotion_id == promotion_id))
        link.min_quantity = 3
        session.commit()
    assert quote(client, shipping)["discount_minor"] == 0


def test_quote_is_private_and_does_not_reserve_stock(client, shipping):
    assert client.post("/api/v1/orders/quote", json={"address_id": shipping["address_id"]}).status_code == 401
    quote(client, shipping)
    with db.session() as session:
        assert session.get(Inventory, shipping["variant_id"]).reserved == 0
        assert session.scalars(select(Order)).all() == []
    assert create(client, shipping, 1).status_code == 409
