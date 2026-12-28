"""HH11: exercise the documented demo using the real catalog/promotion seed.

Run only against a disposable *_test database: the client fixture resets schema.
Stripe session creation is mocked; webhook signature verification is real.
"""

import hmac
import json
import time
from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from sqlalchemy import select

from app.core.config import configs
from app.main import db
from app.model.cart import Cart
from app.model.cart_item import CartItem
from app.model.inventory import Inventory
from app.model.inventory_reservation import InventoryReservation
from app.model.order import Order
from app.model.order_discount import OrderDiscount
from app.model.payment import Payment
from app.model.product_variant import ProductVariant
from app.model.promotion import Promotion
from app.model.user_address import UserAddress
from app.repository.order_repository import OrderRepository
from app.seed_shop import seed_catalog, seed_promotions
from tests.integration_tests.test_checkout_order_api import register


@pytest.fixture(autouse=True)
def require_disposable_database():
    if not configs.DB_NAME.endswith("_test"):
        pytest.skip("Use a disposable PostgreSQL database ending in _test")


@pytest.fixture
def demo(client, mail_outbox, monkeypatch):
    monkeypatch.setattr(configs, "SECRET_KEY", "hh11-test-only")
    monkeypatch.setattr(configs, "SHIPPING_STANDARD_FEE_MINOR", 60_000)
    monkeypatch.setattr(configs, "SHIPPING_EXPRESS_FEE_MINOR", 120_000)
    buyer = register(client, "hh11-buyer@example.com", mail_outbox)
    with db.session() as session, session.begin():
        bicycle_id, helmet_id = seed_catalog(session.connection())
        seed_promotions(session.connection(), bicycle_id, helmet_id)
        # Make pricing tests independent of the seed's calendar window (2026–2027).
        now = OrderRepository.database_time(session)
        for promotion in session.scalars(select(Promotion)):
            promotion.starts_at = now - timedelta(days=1)
            promotion.ends_at = now + timedelta(days=1)
        variants = {
            variant.sku: variant.id
            for variant in session.scalars(select(ProductVariant))
        }
        address = UserAddress(
            user_id=buyer["user_info"]["id"], recipient_name="Khach Demo HH11",
            recipient_phone="0900000000", address_text="1 Vo Van Ngan, Linh Chieu",
            city="Ho Chi Minh City", label="Demo", is_default=True,
        )
        session.add(address)
        session.flush()
        address_id = address.id
    headers = {"Authorization": f"Bearer {buyer['access_token']}"}
    for sku in ("DEMO-X1-M-BLK", "DEMO-HELMET"):
        response = client.post("/api/v1/cart/items", headers=headers, json={
            "variant_id": variants[sku], "quantity": 1,
        })
        assert response.status_code == 201, response.text
    return {"headers": headers, "address_id": address_id, "variants": variants}


def preview(client, demo, method="standard"):
    response = client.post("/api/v1/orders/quote", headers=demo["headers"], json={
        "address_id": demo["address_id"], "delivery_method": method,
    })
    assert response.status_code == 200, response.text
    return response.json()["data"]


def confirm(client, demo, quote):
    return client.post("/api/v1/orders", headers=demo["headers"], json={
        "checkout_key": "hh11-demo-attempt", "address_id": demo["address_id"],
        "delivery_method": quote["delivery_method"],
        "expected_total_minor": quote["total_minor"],
        "expected_shipping_fee_minor": quote["shipping_fee_minor"],
        "expected_quote_fingerprint": quote["quote_fingerprint"],
    })


def expire_promotions(*, all_promotions=False):
    with db.session() as session, session.begin():
        now = OrderRepository.database_time(session)
        for promotion in session.scalars(select(Promotion)):
            if all_promotions or promotion.kind == "sale":
                promotion.starts_at = now - timedelta(days=2)
                promotion.ends_at = now - timedelta(days=1)


def open_stripe(client, demo, order, monkeypatch):
    monkeypatch.setattr(configs, "STRIPE_SECRET_KEY", "sk_test_hh11_mock")
    monkeypatch.setattr(configs, "STRIPE_SUCCESS_URL", "https://example.test/account/orders?order_code={order_code}")
    monkeypatch.setattr(configs, "STRIPE_CANCEL_URL", "https://example.test/account/orders/{order_code}?cancelled=1")
    create = Mock(return_value=SimpleNamespace(id="cs_hh11", url="https://example.test/stripe"))
    monkeypatch.setattr("stripe.checkout.Session.create", create)
    response = client.post("/api/v1/payments/stripe/checkout-session", headers=demo["headers"], json={
        "order_code": order["order_code"],
    })
    assert response.status_code == 200, response.text
    payload = create.call_args.kwargs
    assert payload["line_items"][0]["price_data"]["unit_amount"] == order["total_minor"]
    assert payload["line_items"][0]["price_data"]["currency"] == "vnd"
    assert order["order_code"] in payload["success_url"]
    assert order["order_code"] in payload["cancel_url"]
    return response.json()["data"]


@pytest.mark.parametrize("method,fee", [("standard", 60_000), ("express", 120_000)])
@pytest.mark.parametrize("scenario,discount,kind", [
    ("default", 450_000, "sale"),
    ("sale_expired", 200_000, "combo"),
    ("all_expired", 0, None),
])
def test_demo_totals_match_quote_snapshot_and_stripe(client, demo, monkeypatch, method, fee, scenario, discount, kind):
    if scenario != "default":
        expire_promotions(all_promotions=scenario == "all_expired")
    quote = preview(client, demo, method)
    assert {item["sku"]: item["quantity"] for item in quote["items"]} == {
        "DEMO-X1-M-BLK": 1, "DEMO-HELMET": 1,
    }
    assert quote["subtotal_minor"] == 4_800_000
    assert quote["discount_minor"] == discount
    assert quote["shipping_fee_minor"] == fee
    assert quote["total_minor"] == 4_800_000 - discount + fee
    assert [item["promotion_kind"] for item in quote["discounts"]] == ([kind] if kind else [])
    response = confirm(client, demo, quote)
    assert response.status_code == 200, response.text
    order = response.json()["data"]
    assert confirm(client, demo, quote).json()["data"] == order
    open_stripe(client, demo, order, monkeypatch)
    detail = client.get(f"/api/v1/orders/{order['order_code']}", headers=demo["headers"]).json()["data"]
    for field in ("subtotal_minor", "discount_minor", "shipping_fee_minor", "total_minor", "discounts"):
        assert quote[field] == order[field] == detail[field]
    with db.session() as session:
        assert session.scalar(select(Order)).total_minor == order["total_minor"]
        assert session.scalar(select(Payment)).amount_minor == order["total_minor"]
        assert len(session.scalars(select(OrderDiscount)).all()) == (1 if kind else 0)
        holds = session.scalars(select(InventoryReservation)).all()
        assert len(holds) == 2
        assert all(hold.quantity == 1 and hold.status == "held" for hold in holds)


def test_demo_expired_sale_requires_confirmation_before_combo_fallback(client, demo):
    old = preview(client, demo)
    expire_promotions()
    rejected = confirm(client, demo, old)
    assert rejected.status_code == 409
    assert rejected.json()["message"] == "checkout_quote_changed"
    with db.session() as session:
        assert session.scalars(select(Order)).all() == []
        assert all(item.reserved == 0 for item in session.scalars(select(Inventory)))
    current = preview(client, demo)
    assert current["total_minor"] == 4_660_000
    assert current["discounts"][0]["promotion_kind"] == "combo"
    assert confirm(client, demo, current).status_code == 200


def test_demo_address_change_requires_confirmation_even_with_same_fee(client, demo):
    old = preview(client, demo)
    with db.session() as session, session.begin():
        address = session.get(UserAddress, demo["address_id"])
        address.address_text = "2 Nguyen Hue, Ben Nghe"
    current = preview(client, demo)
    assert old["total_minor"] == current["total_minor"] == 4_410_000
    assert old["quote_fingerprint"] != current["quote_fingerprint"]
    assert confirm(client, demo, old).status_code == 409
    assert confirm(client, demo, current).status_code == 200


def test_demo_stock_taken_after_quote_rolls_back_both_items(client, demo):
    quote = preview(client, demo)
    with db.session() as session, session.begin():
        session.get(Inventory, demo["variants"]["DEMO-X1-M-BLK"]).on_hand = 0
    response = confirm(client, demo, quote)
    assert response.status_code == 409
    assert response.json()["message"] == "insufficient_stock"
    with db.session() as session:
        assert session.scalars(select(Order)).all() == []
        assert session.scalars(select(InventoryReservation)).all() == []
        assert all(item.reserved == 0 for item in session.scalars(select(Inventory)))


@pytest.mark.parametrize("smtp_failure", [False, True])
def test_demo_signed_payment_captures_once_and_clears_cart(client, demo, monkeypatch, smtp_failure):
    response = confirm(client, demo, preview(client, demo))
    assert response.status_code == 200
    order = response.json()["data"]
    open_stripe(client, demo, order, monkeypatch)
    from app.services.mail_service import MailService
    sent = []
    def deliver(self, message):
        if smtp_failure:
            raise OSError("SMTP offline")
        sent.append(message)
    monkeypatch.setattr(MailService, "send_message", deliver)
    secret = "whsec_hh11_local_only"
    monkeypatch.setattr(configs, "STRIPE_WEBHOOK_SECRET", secret)
    body = json.dumps({
        "id": "evt_hh11", "type": "checkout.session.completed", "object": "event", "livemode": False,
        "data": {"object": {
            "id": "cs_hh11", "object": "checkout.session", "payment_intent": "pi_hh11",
            "payment_status": "paid", "client_reference_id": order["order_code"],
            "metadata": {"order_code": order["order_code"]},
            "amount_total": order["total_minor"], "currency": "vnd",
        }},
    }).encode()
    timestamp = int(time.time())
    signature = hmac.digest(secret.encode(), f"{timestamp}.".encode() + body, "sha256").hex()
    for _ in range(2):
        response = client.post("/api/v1/payments/stripe/webhook", content=body, headers={
            "Stripe-Signature": f"t={timestamp},v1={signature}", "Content-Type": "application/json",
        })
        assert response.status_code == 200, response.text
    detail = client.get(f"/api/v1/orders/{order['order_code']}", headers=demo["headers"]).json()["data"]
    assert detail["status"] == detail["payment_status"] == "PAID"
    path = f"/api/v1/orders/{order['order_code']}"
    retry = path + "/resend-email"
    if smtp_failure:
        assert not sent and detail["email_status"] == "FAILED" and detail["can_resend_email"]
        assert client.post(retry).status_code == 401
        smtp_failure = False
        assert client.post(retry, headers=demo["headers"]).status_code == 202
        detail = client.get(path, headers=demo["headers"]).json()["data"]
    assert client.post(retry, headers=demo["headers"]).status_code == 409
    assert detail["email_status"] == "SENT" and detail["email_sent_at"]
    assert len(sent) == 1 and order["order_code"] in sent[0]["Subject"]
    assert sent[0]["To"] == "hh11-buyer@example.com"
    assert detail["reservation_status"] == "captured"
    with db.session() as session:
        bike = session.get(Inventory, demo["variants"]["DEMO-X1-M-BLK"])
        helmet = session.get(Inventory, demo["variants"]["DEMO-HELMET"])
        assert (bike.on_hand, bike.reserved, helmet.on_hand, helmet.reserved) == (0, 0, 7, 0)
        cart = session.scalar(select(Cart))
        assert session.scalars(select(CartItem).where(CartItem.cart_id == cart.id)).all() == []
