from sqlalchemy import func, select

from app.main import db
from app.model.cart import Cart
from app.model.cart_item import CartItem
from app.model.inventory import Inventory
from app.model.order import Order
from app.model.product_variant import ProductVariant
from tests.integration_tests.test_checkout_promotions import add_helmet, offer, quote as checkout_quote
from tests.integration_tests.test_checkout_shipping import shipping  # noqa: F401


def cart_quote(client, seed):
    return client.post("/api/v1/cart/quote", headers=seed["headers"])


def test_cart_quote_matches_checkout_quote_without_address(client, shipping):
    add_helmet(shipping)
    offer(shipping, kind="combo", value=450_000, fixed=True, helmet=True)
    response = cart_quote(client, shipping)
    assert response.status_code == 200, response.text
    preview = response.json()["data"]
    checkout = checkout_quote(client, shipping)
    assert preview["subtotal_minor"] == checkout["subtotal_minor"] == 3_300_000
    assert preview["discount_minor"] == checkout["discount_minor"] == 450_000
    assert preview["total_minor"] == 2_850_000
    assert checkout["total_minor"] - preview["total_minor"] == 60_000  # standard shipping only
    assert preview["discounts"] == checkout["discounts"]
    assert set(preview) == {"subtotal_minor", "discount_minor", "total_minor", "discounts", "not_applied"}


def test_cart_quote_without_promotion_returns_original_price(client, shipping):
    response = cart_quote(client, shipping)
    assert response.status_code == 200, response.text
    body = response.json()["data"]
    assert body["discount_minor"] == 0
    assert body["discounts"] == []
    assert body["total_minor"] == body["subtotal_minor"]


def test_cart_quote_rejects_empty_cart(client, shipping):
    with db.session() as session:
        cart = session.scalar(select(Cart).where(Cart.user_id == shipping["buyer_id"]))
        session.execute(CartItem.__table__.delete().where(CartItem.cart_id == cart.id))
        session.commit()
    response = cart_quote(client, shipping)
    assert response.status_code == 409
    assert "cart_empty" in response.text


def test_cart_quote_flags_inactive_variant(client, shipping):
    with db.session() as session:
        variant = session.get(ProductVariant, shipping["variant_id"])
        variant.is_active = False
        session.commit()
    response = cart_quote(client, shipping)
    assert response.status_code == 409
    assert "checkout_variant_unavailable" in response.text


def test_cart_quote_requires_auth(client, shipping):
    response = client.post("/api/v1/cart/quote")
    assert response.status_code == 401


def test_cart_quote_saves_nothing_and_reserves_no_stock(client, shipping):
    add_helmet(shipping)
    offer(shipping, kind="combo", value=450_000, fixed=True, helmet=True)
    with db.session() as session:
        before = (session.scalar(select(func.sum(Inventory.reserved))), session.scalar(select(func.count(Order.id))))
    assert cart_quote(client, shipping).status_code == 200
    with db.session() as session:
        after = (session.scalar(select(func.sum(Inventory.reserved))), session.scalar(select(func.count(Order.id))))
    assert before == after


def test_cart_quote_explains_promotions_not_applied(client, shipping):  # noqa: F811
    helmet_item = add_helmet(shipping)
    assert client.delete(f"/api/v1/cart/items/{helmet_item}", headers=shipping["headers"]).status_code == 204
    offer(shipping, kind="vip")
    offer(shipping, kind="combo", value=200_000, fixed=True, helmet=True)
    body = cart_quote(client, shipping).json()["data"]
    reasons = {item["promotion_kind"]: item["reason"] for item in body["not_applied"]}
    assert reasons == {"vip": "vip_tier_not_reached", "combo": "combo_products_missing"}
    assert body["discounts"] == []


def test_cart_quote_marks_smaller_offers_as_not_selected(client, shipping):  # noqa: F811
    add_helmet(shipping)
    offer(shipping, kind="sale")
    offer(shipping, kind="combo", value=200_000, fixed=True, helmet=True)
    body = cart_quote(client, shipping).json()["data"]
    assert [item["promotion_kind"] for item in body["discounts"]] == ["sale"]
    assert [(item["promotion_kind"], item["reason"]) for item in body["not_applied"]] == [
        ("combo", "lower_than_selected"),
    ]
