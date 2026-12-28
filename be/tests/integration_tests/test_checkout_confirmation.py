from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import Mock

from sqlalchemy import select

from app.core.config import configs
from app.main import db
from app.model.cart_item import CartItem
from app.model.inventory import Inventory
from app.model.inventory_reservation import InventoryReservation
from app.model.order import Order
from app.model.payment import Payment
from app.model.product_variant import ProductVariant
from app.model.user_address import UserAddress
from tests.integration_tests.test_checkout_shipping import shipping  # noqa: F401
from tests.integration_tests.test_checkout_promotions import add_helmet, quote


def place(client, seed, preview, key="confirm-order"):
    return client.post("/api/v1/orders", headers=seed["headers"], json={
        "address_id": seed["address_id"], "checkout_key": key,
        "delivery_method": preview["delivery_method"],
        "expected_total_minor": preview["total_minor"],
        "expected_shipping_fee_minor": preview["shipping_fee_minor"],
        "expected_quote_fingerprint": preview["quote_fingerprint"],
    })


def test_changed_prices_with_identical_total_require_confirmation(client, shipping):
    add_helmet(shipping)
    before = quote(client, shipping)
    with db.session() as session:
        bike = session.get(ProductVariant, shipping["variant_id"])
        helmet = session.scalar(select(ProductVariant).where(ProductVariant.sku == "PROMO-HELMET"))
        bike.unit_price_minor = 1_400_000
        helmet.unit_price_minor = 500_000
        session.commit()
    after = quote(client, shipping)
    assert before["total_minor"] == after["total_minor"]
    assert before["quote_fingerprint"] != after["quote_fingerprint"]
    response = place(client, shipping, before)
    assert response.status_code == 409
    assert response.json()["message"] == "checkout_quote_changed"
    with db.session() as session:
        assert session.scalars(select(Order)).all() == []
        assert session.get(Inventory, shipping["variant_id"]).reserved == 0
    assert place(client, shipping, after).status_code == 200


def test_changed_sku_with_identical_total_requires_confirmation(client, shipping):
    before = quote(client, shipping)
    with db.session() as session:
        original = session.get(ProductVariant, shipping["variant_id"])
        variant = ProductVariant(product_id=original.product_id, sku="ALTERNATE-SKU", color="Blue",
                                 unit_price_minor=original.unit_price_minor)
        session.add(variant)
        session.flush()
        session.add(Inventory(variant_id=variant.id, on_hand=3))
        session.scalar(select(CartItem)).variant_id = variant.id
        session.commit()
    after = quote(client, shipping)
    assert before["total_minor"] == after["total_minor"]
    assert place(client, shipping, before).status_code == 409
    assert place(client, shipping, after).status_code == 200


def test_changed_recipient_requires_confirmation(client, shipping):
    before = quote(client, shipping)
    with db.session() as session:
        session.get(UserAddress, shipping["address_id"]).recipient_name = "Updated recipient"
        session.commit()
    response = place(client, shipping, before)
    assert response.status_code == 409
    response = place(client, shipping, quote(client, shipping))
    assert response.status_code == 200
    assert response.json()["data"]["recipient_name"] == "Updated recipient"


def test_changed_sku_label_requires_confirmation(client, shipping):
    before = quote(client, shipping)
    with db.session() as session:
        session.get(ProductVariant, shipping["variant_id"]).sku = "RENAMED-SKU"
        session.commit()
    assert place(client, shipping, before).status_code == 409
    current = quote(client, shipping)
    assert current["items"][0]["sku"] == "RENAMED-SKU"
    assert place(client, shipping, current).status_code == 200


def test_stock_is_checked_again_and_retry_reuses_created_order(client, shipping):
    preview = quote(client, shipping)
    with db.session() as session:
        session.get(Inventory, shipping["variant_id"]).on_hand = 1
        session.commit()
    response = place(client, shipping, preview)
    assert response.status_code == 409
    assert response.json()["message"] == "insufficient_stock"
    with db.session() as session:
        session.get(Inventory, shipping["variant_id"]).on_hand = 3
        session.commit()
    first = place(client, shipping, preview)
    assert first.status_code == 200
    # A retried HTTP request must recover the original order after a lost response.
    retry = place(client, shipping, preview)
    assert retry.status_code == 200
    assert retry.json()["data"] == first.json()["data"]
    with db.session() as session:
        assert len(session.scalars(select(Order)).all()) == 1
        assert session.get(Inventory, shipping["variant_id"]).reserved == 2


def test_one_order_opens_one_session_and_expiry_prevents_reopening(client, shipping, monkeypatch):
    order = place(client, shipping, quote(client, shipping)).json()["data"]
    monkeypatch.setattr(configs, "STRIPE_SECRET_KEY", "sk_test_confirmation")
    monkeypatch.setattr(configs, "STRIPE_SUCCESS_URL", "https://example.test/account/orders?order_code={order_code}")
    monkeypatch.setattr(configs, "STRIPE_CANCEL_URL", "https://example.test/account/orders/{order_code}?cancelled=1")
    session_result = SimpleNamespace(
        id="cs_confirmation", url="https://example.test/stripe", status="open", payment_status="unpaid",
        amount_total=order["total_minor"], currency="vnd", client_reference_id=order["order_code"],
    )
    create_session = Mock(return_value=session_result)
    retrieve = Mock(return_value=session_result)
    monkeypatch.setattr("stripe.checkout.Session.create", create_session)
    monkeypatch.setattr("stripe.checkout.Session.retrieve", retrieve)
    path = "/api/v1/payments/stripe/checkout-session"
    for _ in range(2):
        response = client.post(path, headers=shipping["headers"], json={"order_code": order["order_code"]})
        assert response.status_code == 200
        assert response.json()["data"]["session_id"] == "cs_confirmation"
    create_session.assert_called_once()
    retrieve.assert_called_once()
    with db.session() as session:
        assert len(session.scalars(select(Payment)).all()) == 1
        hold = session.scalar(select(InventoryReservation))
        hold.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        session.commit()
    response = client.post(path, headers=shipping["headers"], json={"order_code": order["order_code"]})
    assert response.status_code == 409
    assert response.json()["message"] == "order_reservation_expired"
    assert create_session.call_count == retrieve.call_count == 1


def test_retry_after_lost_response_can_identify_the_expired_order(client, shipping):
    preview = quote(client, shipping)
    first = place(client, shipping, preview)
    assert first.status_code == 200
    with db.session() as session:
        session.scalar(select(InventoryReservation)).expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        session.commit()
    response = place(client, shipping, preview)
    assert response.status_code == 409
    assert response.json()["errors"] == [{
        "order_code": first.json()["data"]["order_code"], "message": "existing_order",
    }]
    with db.session() as session:
        assert len(session.scalars(select(Order)).all()) == 1
