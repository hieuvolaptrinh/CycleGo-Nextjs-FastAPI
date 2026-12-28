import hmac
import json
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from types import SimpleNamespace
from unittest.mock import Mock, patch

import pytest
import stripe
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlmodel import SQLModel

from app.core.config import configs
from app.main import app, container
from app.model.shop import (
    Cart, CartItem, Inventory, InventoryReservation, Order, OrderEmail, Payment, PaymentEvent,
)
from app.repository.payment_repository import PaymentRepository
from app.services.cart_service import CartService
from app.services.inventory_service import InventoryService
from app.services.payment_service import PaymentService
from app.services.order_email_service import OrderEmailService
from app.services.mail_service import MailService
from app.services.order_service import CheckoutOrderService, OrderSnapshotService
from app.repository.order_repository import OrderRepository
from fastapi import HTTPException
from tests.integration_tests.test_inventory_service import make_order, sessions  # noqa: F401

PATH = "/api/v1/payments/stripe/webhook"
SECRET = "whsec_local_fixture"
CODE = "CG-17122026-K7M3QX"


@pytest.fixture
def webhook(sessions, monkeypatch):
    monkeypatch.setattr(configs, "STRIPE_WEBHOOK_SECRET", SECRET)
    monkeypatch.setattr(configs, "STRIPE_SECRET_KEY", "sk_test_fixture")
    with sessions.begin() as db:
        SQLModel.metadata.create_all(db.connection(), tables=[
            model.__table__ for model in (Cart, CartItem, Payment, PaymentEvent, OrderEmail)
        ])
        order_id = make_order(db, variants=(1, 2))
        order = db.get(Order, order_id)
        order.order_code = CODE
        db.add_all([Cart(id=1, user_id=1), Cart(id=2, user_id=2)])
        db.flush()
        db.add_all([
            CartItem(cart_id=1, variant_id=1, quantity=1),
            CartItem(cart_id=1, variant_id=2, quantity=3),
            CartItem(cart_id=2, variant_id=1, quantity=1),
            Payment(order_id=order_id, method="stripe", external_session_id="cs_test",
                    amount_minor=2, currency="VND", status="PENDING"),
        ])
        InventoryService(db).reserve(order_id)
    service = PaymentService(PaymentRepository(), sessions)
    delivery = OrderEmailService(OrderRepository(sessions), Mock(spec=MailService))
    with (container.payment_service.override(service), container.order_email_service.override(delivery),
          TestClient(app, raise_server_exceptions=False) as client):
        yield client


def send(client, event_id="evt_1", *, intent=False, live=False, tamper=False, kind_override=None, **changes):
    if intent:
        kind = "payment_intent.succeeded"
        obj = dict(object="payment_intent", id="pi_test", status="succeeded", amount_received=2)
    else:
        kind = "checkout.session.completed"
        obj = dict(object="checkout.session", id="cs_test", payment_intent="pi_test",
                   client_reference_id=CODE, amount_total=2, payment_status="paid")
    obj.update(currency="vnd", metadata={"order_code": CODE})
    obj.update(changes)
    body = json.dumps(dict(id=event_id, type=kind_override or kind, object="event", livemode=live,
                           data={"object": obj})).encode()
    timestamp = int(time.time())
    signature = hmac.digest(SECRET.encode(), f"{timestamp}.".encode() + body, "sha256").hex()
    return client.post(PATH, content=body + b" " if tamper else body, headers={
        "Stripe-Signature": f"t={timestamp},v1={signature}", "Content-Type": "application/json",
    })


def assert_state(sessions, paid):
    with sessions() as db:
        order = db.scalars(select(Order)).one()
        payment = db.scalars(select(Payment)).one()
        assert (order.status, order.payment_status, payment.status, payment.external_transaction_id) == (
            ("PAID", "PAID", "PAID", "pi_test") if paid else ("PENDING_PAYMENT", "UNPAID", "PENDING", None)
        )
        assert [(s.on_hand, s.reserved) for s in db.scalars(select(Inventory))] == (
            [(0, 0)] * 2 if paid else [(1, 1)] * 2
        )
        items = sorted((i.cart_id, i.variant_id, i.quantity) for i in db.scalars(select(CartItem)))
        assert items == ([(1, 2, 2), (2, 1, 1)] if paid else [(1, 1, 1), (1, 2, 3), (2, 1, 1)])
        return {e.external_event_id: e.processing_status for e in db.scalars(select(PaymentEvent))}


def test_contract_and_signature(webhook, sessions, monkeypatch):
    operation = webhook.get("/api/openapi.json").json()["paths"][PATH]["post"]
    assert not operation.get("security")
    assert operation["parameters"][0]["name"].lower() == "stripe-signature"
    assert "application/json" in operation["requestBody"]["content"]
    assert {"200", "400", "500", "503"} <= operation["responses"].keys()
    for headers in ({}, {"Stripe-Signature": "t=1,v1=invalid"}):
        response = webhook.post(PATH, content=b"{}", headers=headers)
        assert response.status_code == 400
        assert response.json()["message"] == "invalid_stripe_webhook"
    assert send(webhook, tamper=True).status_code == 400
    monkeypatch.setattr(configs, "STRIPE_WEBHOOK_SECRET", "")
    assert send(webhook).status_code == 503
    assert assert_state(sessions, False) == {}


def test_concurrent_deliveries(webhook, sessions):
    barrier = Barrier(3)

    def deliver(event_id):
        barrier.wait(timeout=5)
        response = send(webhook, event_id)
        assert response.status_code == 200
        assert response.json()["data"] == {"received": True}

    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(deliver, ["evt_1", "evt_1", "evt_2"]))
    with sessions() as db:
        email = db.scalars(select(OrderEmail)).one()
        assert (email.status, email.attempt_count) == ("SENT", 1)
    assert sorted(assert_state(sessions, True).values()) == ["already_processed", "processed"]
    with patch("stripe.checkout.Session.list") as lookup:
        assert send(webhook, "evt_3", intent=True).status_code == 200
        lookup.assert_not_called()
    assert assert_state(sessions, True)["evt_3"] == "already_processed"


def test_intent_arrives_first(webhook, sessions):
    with patch("stripe.checkout.Session.list") as lookup:
        lookup.return_value.data = [SimpleNamespace(id="cs_other")]
        assert send(webhook, "evt_unrelated", intent=True).status_code == 200
        assert assert_state(sessions, False) == {"evt_unrelated": "needs_review"}
        lookup.return_value.data = [SimpleNamespace(id="cs_test")]
        assert send(webhook, intent=True).status_code == 200
        assert lookup.call_args.kwargs["payment_intent"] == "pi_test"
    assert assert_state(sessions, True)["evt_1"] == "processed"
    with sessions() as db:
        event = db.scalar(select(PaymentEvent).where(PaymentEvent.external_event_id == "evt_1"))
        assert event.processed_at and event.payment_id == db.scalar(select(Payment.id))


def test_decline_retry_success_and_late_failure(webhook, sessions, monkeypatch):
    monkeypatch.setattr(configs, "STRIPE_SUCCESS_URL", "https://example.test/success")
    monkeypatch.setattr(configs, "STRIPE_CANCEL_URL", "https://example.test/cancel")
    failure = dict(intent=True, kind_override="payment_intent.payment_failed",
                   amount=2, status="requires_payment_method")
    with patch("stripe.checkout.Session") as sdk:
        sdk.list.return_value.data = [SimpleNamespace(id="cs_test")]
        assert send(webhook, "evt_failed", **failure).status_code == 200
        with sessions() as db:
            assert db.scalar(select(Payment.status)) == "FAILED"
            assert db.scalar(select(OrderEmail)) is None
            assert db.scalar(select(Order.status)) == "PENDING_PAYMENT"
            assert list(db.scalars(select(Inventory.reserved))) == [1, 1]
        sdk.retrieve.return_value = SimpleNamespace(id="cs_test", status="open", payment_status="unpaid",
            client_reference_id=CODE, amount_total=2, currency="vnd", url="https://checkout.stripe.com/c/test")
        service = PaymentService(PaymentRepository(), sessions)
        assert service.create_checkout_session(1, CODE).session_id == "cs_test"
        sdk.create.assert_not_called()
        assert send(webhook).status_code == 200
        assert send(webhook).status_code == 200
        assert send(webhook, "evt_late", **failure).status_code == 200
    assert assert_state(sessions, True)["evt_late"] == "ignored"


def test_only_owner_can_retry_and_only_one_request_claims_email(webhook, sessions):
    assert send(webhook).status_code == 200
    with sessions.begin() as db:
        db.scalar(select(OrderEmail)).status = "FAILED"
    mail = Mock(spec=MailService)
    service = OrderEmailService(OrderRepository(sessions), mail)
    with pytest.raises(HTTPException) as error:
        service.retry(2, CODE)
    assert error.value.status_code == 404
    barrier = Barrier(2)

    def retry():
        barrier.wait(timeout=5)
        try:
            service.retry(1, CODE)
            return 202
        except HTTPException as error:
            return error.status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(lambda _: retry(), range(2))) == [202, 409]
        list(pool.map(service.deliver, [CODE, CODE]))
    mail.send_message.assert_called_once()
    assert_state(sessions, True)


def test_checkout_expiry_does_not_cancel_order(webhook, sessions):
    assert send(webhook, kind_override="checkout.session.expired", status="expired",
                payment_status="unpaid", payment_intent=None).status_code == 200
    with sessions() as db:
        assert db.scalar(select(Payment.status)) == "EXPIRED"
        assert db.scalar(select(Order.status)) == "PENDING_PAYMENT"
        assert list(db.scalars(select(Inventory.reserved))) == [1, 1]


def test_reconciliation(webhook, sessions):
    cases = [{"amount_total": 3}, {"currency": "usd"}, {"metadata": {"order_code": "other"}},
             {"client_reference_id": "other"}, {"id": "different"}]
    for i, changes in enumerate(cases):
        assert send(webhook, f"evt_{i}", **changes).status_code == 200
    assert send(webhook, "evt_unpaid", payment_status="unpaid").status_code == 200
    assert send(webhook, "evt_live", live=True).status_code == 200
    expected = {f"evt_{i}": "needs_review" for i in range(len(cases))}
    assert assert_state(sessions, False) == {**expected, "evt_unpaid": "ignored", "evt_live": "ignored"}


@pytest.mark.parametrize("minutes", [16, 30])
def test_payment_during_checkout_window(webhook, sessions, minutes):
    # Advance the hold age without changing the clock used for Stripe signatures.
    with sessions.begin() as db:
        for hold in db.scalars(select(InventoryReservation)):
            hold.expires_at -= timedelta(minutes=minutes)
        db.flush()
        assert InventoryService(db).expire_next() is None
    assert send(webhook).status_code == 200
    assert send(webhook).status_code == 200
    assert assert_state(sessions, True) == {"evt_1": "processed"}


def checkout_state(*, paid=False):
    return SimpleNamespace(id="cs_test", livemode=False, client_reference_id=CODE,
                           metadata={"order_code": CODE}, currency="vnd", amount_total=2,
                           payment_intent="pi_test" if paid else None,
                           status="complete" if paid else "expired",
                           payment_status="paid" if paid else "unpaid")


def overdue(sessions):
    with sessions.begin() as db:
        for hold in db.scalars(select(InventoryReservation)):
            hold.expires_at -= timedelta(hours=1)


def test_paid_before_session_closed_late_webhook_captures_once(webhook, sessions):
    overdue(sessions)
    assert send(webhook).status_code == 200
    assert send(webhook).status_code == 200
    assert assert_state(sessions, True) == {"evt_1": "processed"}


@pytest.mark.parametrize("cancel", [False, True])
def test_complete_session_wins_before_release(webhook, sessions, cancel):
    if not cancel:
        overdue(sessions)
    with (patch("stripe.checkout.Session.expire", side_effect=stripe.InvalidRequestError("closed", "id")),
          patch("stripe.checkout.Session.retrieve", return_value=checkout_state(paid=True))):
        if cancel:
            service = CheckoutOrderService(OrderSnapshotService(OrderRepository(sessions)), sessions)
            assert service.cancel_order(1, CODE).status == "PAID"
        else:
            with sessions.begin() as db:
                assert InventoryService(db).expire_next() is not None
    assert assert_state(sessions, True) == {}
    assert send(webhook).status_code == 200
    assert assert_state(sessions, True) == {"evt_1": "already_processed"}
    with sessions() as db:
        assert len(db.scalars(select(OrderEmail)).all()) == 1


def test_cancel_cannot_release_during_confirmation_or_network_error(webhook, sessions):
    service = CheckoutOrderService(OrderSnapshotService(OrderRepository(sessions)), sessions)
    pending = checkout_state()
    pending.status = "complete"
    with patch("stripe.checkout.Session.expire", return_value=pending):
        with pytest.raises(HTTPException) as failure:
            service.cancel_order(1, CODE)
        assert failure.value.status_code == 409
    with patch("stripe.checkout.Session.expire", side_effect=stripe.APIConnectionError("offline")):
        with pytest.raises(HTTPException) as failure:
            service.cancel_order(1, CODE)
        assert failure.value.status_code == 503
    assert assert_state(sessions, False) == {}


def test_expire_outage_preserves_holds_until_retry(webhook, sessions):
    overdue(sessions)
    with patch("stripe.checkout.Session.expire", side_effect=stripe.APIConnectionError("offline")):
        with pytest.raises(HTTPException) as failure, sessions.begin() as db:
            InventoryService(db).expire_next()
        assert failure.value.status_code == 503
    assert assert_state(sessions, False) == {}
    with patch("stripe.checkout.Session.expire", return_value=checkout_state()), sessions.begin() as db:
        assert InventoryService(db).expire_next() is not None
        assert all(stock.reserved == 0 for stock in db.scalars(select(Inventory)))


def test_payment_after_expiry_worker_preserves_stock_and_cart(webhook, sessions):
    with sessions.begin() as db:
        for hold in db.scalars(select(InventoryReservation)):
            hold.expires_at -= timedelta(hours=1)
        db.flush()
        with patch("stripe.checkout.Session.expire", return_value=checkout_state()):
            assert InventoryService(db).expire_next() is not None
    assert send(webhook).status_code == 200
    assert send(webhook).status_code == 200
    with sessions() as db:
        order = db.scalar(select(Order))
        assert (order.status, order.payment_status) == ("PENDING_PAYMENT", "UNPAID")
        assert db.scalar(select(Payment)).status == "EXPIRED"
        assert [(stock.on_hand, stock.reserved) for stock in db.scalars(select(Inventory))] == [(1, 0)] * 2
        assert len(db.scalars(select(CartItem)).all()) == 3
        events = db.scalars(select(PaymentEvent)).all()
        assert len(events) == 1
        assert events[0].processing_status == "needs_review"


def test_rollback_and_retry(webhook, sessions):
    clear = CartService.clear_purchased

    def fail(db, user_id, order_id):
        clear(db, user_id, order_id)
        db.flush()
        raise RuntimeError("after capture and cart update")

    with patch.object(CartService, "clear_purchased", side_effect=fail):
        assert send(webhook).status_code == 500
    assert assert_state(sessions, False) == {}
    assert send(webhook).status_code == 200
    assert assert_state(sessions, True) == {"evt_1": "processed"}


def test_cancel_competes_with_successful_payment(webhook, sessions):
    orders = CheckoutOrderService(OrderSnapshotService(OrderRepository(sessions)), sessions)
    barrier = Barrier(2)

    def cancel():
        barrier.wait(timeout=10)
        try:
            return orders.cancel_order(1, CODE).status
        except HTTPException as error:
            assert error.status_code == 409
            return "payment_won"

    def pay():
        barrier.wait(timeout=10)
        return send(webhook)

    with patch("stripe.checkout.Session.expire", return_value=checkout_state(paid=True)), ThreadPoolExecutor(max_workers=2) as pool:
        cancelled = pool.submit(cancel)
        paid = pool.submit(pay)
        cancellation = cancelled.result(timeout=20)
        assert paid.result(timeout=20).status_code == 200
    with sessions() as db:
        order = db.scalar(select(Order))
        event = db.scalar(select(PaymentEvent))
        stocks = [(s.on_hand, s.reserved) for s in db.scalars(select(Inventory))]
        assert cancellation in ("PAID", "payment_won")
        assert order.status == "PAID"
        assert stocks == [(0, 0)] * 2
        assert event.processing_status in ("processed", "already_processed")
