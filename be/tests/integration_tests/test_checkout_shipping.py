import pytest
from sqlalchemy import select
from types import SimpleNamespace
from unittest.mock import Mock

from app.core.config import configs
from app.main import db
from app.model.inventory import Inventory
from app.model.order import Order
from app.model.payment import Payment
from app.model.user_address import UserAddress
from app.repository.order_repository import OrderRepository
from app.schema.order_schema import OrderSnapshotCreate, OrderSnapshotItemCreate
from app.services.inventory_service import InventoryService
from app.services.order_service import OrderSnapshotService
from tests.integration_tests.test_checkout_order_api import register, seed_checkout


@pytest.fixture
def shipping(client, mail_outbox, monkeypatch):
    monkeypatch.setattr(configs, "SECRET_KEY", "shipping-test-only-key")
    monkeypatch.setattr(configs, "SHIPPING_STANDARD_FEE_MINOR", 60_000)
    monkeypatch.setattr(configs, "SHIPPING_EXPRESS_FEE_MINOR", 120_000)
    seed = seed_checkout(client, mail_outbox)
    with db.session() as session:
        address = session.get(UserAddress, seed["address_id"])
        address.city = "Ho Chi Minh City"
        session.commit()
    return seed


def quote(client, seed, method="standard"):
    return client.post("/api/v1/orders/shipping-quote", headers=seed["headers"],
                       json={"address_id": seed["address_id"], "delivery_method": method})


def create(client, seed, method="standard", fee=60_000, key="shipping-order"):
    return client.post("/api/v1/orders", headers=seed["headers"], json={
        "address_id": seed["address_id"], "checkout_key": key,
        "delivery_method": method, "expected_shipping_fee_minor": fee,
    })


@pytest.mark.parametrize("method,fee", [("standard", 60_000), ("express", 120_000)])
def test_quote_matches_saved_order_and_total(client, shipping, method, fee, monkeypatch):
    response = quote(client, shipping, method)
    assert response.status_code == 200
    assert response.json()["data"] == {
        "address_id": shipping["address_id"], "delivery_method": method,
        "currency": "VND", "shipping_fee_minor": fee,
    }
    response = create(client, shipping, method, fee)
    assert response.status_code == 200
    order = response.json()["data"]
    assert order["shipping_fee_minor"] == fee
    assert order["total_minor"] == 3_000_000 + fee
    assert order["delivery_method"] == method
    detail = client.get(f"/api/v1/orders/{order['order_code']}", headers=shipping["headers"])
    assert detail.json()["data"]["delivery_method"] == method
    with db.session() as session:
        saved = session.get(Order, order["id"])
        assert saved.shipping_fee_minor == fee
        assert saved.delivery_method == method
        assert saved.shipping_address_text.endswith("Ho Chi Minh City")
    monkeypatch.setattr(configs, "STRIPE_SECRET_KEY", "sk_test_shipping_fixture")
    monkeypatch.setattr(configs, "STRIPE_SUCCESS_URL", "https://example.test/success")
    monkeypatch.setattr(configs, "STRIPE_CANCEL_URL", "https://example.test/cancel")
    stripe_create = Mock(return_value=SimpleNamespace(id="cs_shipping", url="https://example.test/checkout"))
    monkeypatch.setattr("stripe.checkout.Session.create", stripe_create)
    response = client.post("/api/v1/payments/stripe/checkout-session", headers=shipping["headers"],
                           json={"order_code": order["order_code"]})
    assert response.status_code == 200
    assert stripe_create.call_args.kwargs["line_items"][0]["price_data"]["unit_amount"] == order["total_minor"]
    with db.session() as session:
        assert session.scalar(select(Payment)).amount_minor == order["total_minor"]


def test_quote_works_for_another_city_without_changing_fee(client, shipping):
    with db.session() as session:
        address = session.get(UserAddress, shipping["address_id"])
        address.city = "Ha Noi"
        session.commit()
    assert quote(client, shipping).json()["data"]["shipping_fee_minor"] == 60_000


def test_quote_requires_owner_and_complete_address(client, shipping, mail_outbox):
    assert client.post("/api/v1/orders/shipping-quote", json={"address_id": shipping["address_id"]}).status_code == 401
    other = register(client, "shipping-other@example.com", mail_outbox)
    response = client.post("/api/v1/orders/shipping-quote", headers={
        "Authorization": f"Bearer {other['access_token']}"
    }, json={"address_id": shipping["address_id"]})
    assert response.status_code == 404
    with db.session() as session:
        address = session.get(UserAddress, shipping["address_id"])
        address.city = ""
        session.commit()
    assert quote(client, shipping).status_code == 422
    assert create(client, shipping).status_code == 422


def test_quote_rejects_unknown_method_and_client_prices(client, shipping):
    assert quote(client, shipping, "unknown").status_code == 422
    response = client.post("/api/v1/orders/shipping-quote", headers=shipping["headers"],
                           json={"address_id": shipping["address_id"], "shipping_fee_minor": 1})
    assert response.status_code == 422


def test_changed_shipping_quote_rolls_back_without_reserving_stock(client, shipping, monkeypatch):
    assert quote(client, shipping).status_code == 200
    monkeypatch.setattr(configs, "SHIPPING_STANDARD_FEE_MINOR", 70_000)
    response = create(client, shipping)
    assert response.status_code == 409
    assert response.json()["message"] == "shipping_quote_changed"
    with db.session() as session:
        assert session.scalars(select(Order)).all() == []
        assert session.get(Inventory, shipping["variant_id"]).reserved == 0
    assert create(client, shipping, fee=70_000).status_code == 200


def test_retry_preserves_original_fee_and_rejects_method_change(client, shipping, monkeypatch):
    first = create(client, shipping)
    assert first.status_code == 200
    monkeypatch.setattr(configs, "SHIPPING_STANDARD_FEE_MINOR", 70_000)
    retry = create(client, shipping, fee=70_000)
    assert retry.status_code == 200
    assert retry.json()["data"]["id"] == first.json()["data"]["id"]
    assert retry.json()["data"]["shipping_fee_minor"] == 60_000
    assert create(client, shipping, "express", 120_000).status_code == 409


def test_pre_shipping_orders_can_still_be_retried(client, shipping):
    with db.session() as session, session.begin():
        address = session.get(UserAddress, shipping["address_id"])
        snapshot = OrderSnapshotService(OrderRepository(db.session)).create_snapshot_in_session(
            session, shipping["buyer_id"], OrderSnapshotCreate(
                checkout_key="legacy-key", recipient_name=address.recipient_name,
                recipient_phone=address.recipient_phone, shipping_address_text=address.address_text,
                items=[OrderSnapshotItemCreate(variant_id=shipping["variant_id"], quantity=2)],
            ),
        )
        InventoryService(session).reserve(snapshot.id)
    response = create(client, shipping, key="legacy-key")
    assert response.status_code == 200
    assert response.json()["data"]["id"] == snapshot.id
    assert response.json()["data"]["shipping_fee_minor"] == 0
