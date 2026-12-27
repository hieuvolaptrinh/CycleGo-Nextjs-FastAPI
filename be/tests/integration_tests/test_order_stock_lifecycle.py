"""Order cancellation and the expiry command must preserve stock atomically."""

import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier

import pytest
from sqlalchemy import select

from app.core.config import configs
from app.main import db
from app.model.inventory import Inventory
from app.model.inventory_reservation import InventoryReservation
from app.model.order import Order
from app.model.payment import Payment
from app.model.payment_event import PaymentEvent
from app.services.inventory_service import InventoryService, ReservationConflict
from tests.integration_tests.test_admin_order import _register
from tests.integration_tests.test_checkout_order_api import checkout, register, seed_checkout
from tests.integration_tests.test_payment_webhook import SECRET, send


@pytest.fixture
def pending_order(client, mail_outbox, monkeypatch):
    monkeypatch.setattr(configs, "SECRET_KEY", "lifecycle-test-key")
    seed = seed_checkout(client, mail_outbox)
    response = checkout(client, seed)
    assert response.status_code == 200
    return {**seed, "order": response.json()["data"]}


def order_path(seed):
    return f"/api/v1/orders/{seed['order']['order_code']}"


@pytest.fixture
def admin(client, mail_outbox):
    return _register(client, "orders-admin@example.com", mail_outbox, role="admin", full_name="Quan Tri")


def admin_path(seed):
    return f"/api/v1/admin/orders/{seed['order']['order_code']}"


def test_admin_detail_reports_delivery_and_hold(client, pending_order, admin):
    path = admin_path(pending_order)
    detail = client.get(path, headers=admin["headers"]).json()["data"]
    assert detail["delivery_method"] == "standard"
    assert detail["reservation_status"] == "held"
    assert detail["expires_at"] == pending_order["order"]["expires_at"]
    assert detail["payment_needs_review"] is False
    with db.session() as session, session.begin():
        order = session.get(Order, pending_order["order"]["id"])
        order.delivery_method = "express"
        session.scalar(select(InventoryReservation)).expires_at = datetime.now(timezone.utc) - timedelta(seconds=5)
    detail = client.get(path, headers=admin["headers"]).json()["data"]
    assert detail["delivery_method"] == "express"
    assert detail["reservation_status"] == "expired"
    customer = client.get(order_path(pending_order), headers=pending_order["headers"]).json()["data"]
    assert detail["expires_at"] == customer["expires_at"]


def test_delayed_and_duplicate_webhook_syncs_history_detail_and_stock(client, pending_order, monkeypatch):
    monkeypatch.setattr(configs, "STRIPE_WEBHOOK_SECRET", SECRET)
    monkeypatch.setattr(configs, "STRIPE_SECRET_KEY", "sk_test_fixture")
    order = pending_order["order"]
    headers = pending_order["headers"]
    with db.session() as session, session.begin():
        session.add(Payment(
            order_id=order["id"], method="stripe", external_session_id="cs_test",
            amount_minor=order["total_minor"], currency="VND", status="PENDING",
        ))

    def check_state(status, payment, reservation, on_hand, reserved):
        detail = client.get(order_path(pending_order), headers=headers).json()["data"]
        summary, = client.get("/api/v1/orders", headers=headers).json()["data"]["items"]
        for record in (summary, detail):
            assert record["order_code"] == order["order_code"]
            assert (record["status"], record["payment_status"]) == (status, payment)
        assert detail["reservation_status"] == reservation
        with db.session() as session:
            stock = session.get(Inventory, pending_order["variant_id"])
            assert (stock.on_hand, stock.reserved) == (on_hand, reserved)

    # The browser can return before the signed event arrives.
    check_state("PENDING_PAYMENT", "PENDING", "held", 3, 2)
    assert client.get("/api/v1/cart", headers=headers).json()["data"]["items"][0]["quantity"] == 2
    for _ in range(2):
        response = send(
            client, event_id="evt_mc07", client_reference_id=order["order_code"],
            metadata={"order_code": order["order_code"]}, amount_total=order["total_minor"],
        )
        assert response.status_code == 200
        check_state("PAID", "PAID", "captured", 1, 0)
        assert client.get("/api/v1/cart", headers=headers).json()["data"]["items"] == []


def test_admin_cancel_checks_reason_and_releases_only_once(client, pending_order, admin):
    path = admin_path(pending_order)
    headers = admin["headers"]
    payload = {"status": "cancelled", "reason": "  Customer requested  "}
    assert client.get(path + "/history", headers=headers).json()["data"] == []
    assert client.patch(path + "/status", headers=pending_order["headers"], json=payload).status_code == 403
    assert client.get(path, headers=headers).json()["data"]["can_cancel"] is True
    assert client.patch(path + "/status", headers=headers, json={"status": "cancelled"}).status_code == 422
    for reason in (None, "  ", "x" * 501):
        response = client.patch(path + "/status", headers=headers, json={**payload, "reason": reason})
        assert response.status_code == 422
    barrier = Barrier(2)

    def cancel():
        barrier.wait(timeout=10)
        return client.patch(path + "/status", headers=headers, json=payload).status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        attempts = [pool.submit(cancel) for _ in range(2)]
        assert sorted(attempt.result() for attempt in attempts) == [200, 409]
    event, = client.get(path + "/history", headers=headers).json()["data"]
    assert (event["previous_status"], event["next_status"]) == ("PENDING_PAYMENT", "CANCELLED")
    assert event["changed_by_user_id"] == admin["id"]
    assert event["changed_by_name"] == "Quan Tri"
    assert event["reason"] == "Customer requested"
    detail = client.get(path, headers=headers).json()["data"]
    assert detail["status"] == "CANCELLED" and detail["can_cancel"] is False
    assert detail["reservation_status"] == "released"
    with db.session() as session:
        stock = session.get(Inventory, pending_order["variant_id"])
        assert (stock.on_hand, stock.reserved) == (3, 0)


@pytest.mark.parametrize("paid_source", ["order", "payment"])
@pytest.mark.parametrize("payment_status", ["PAID", "REFUNDED"])
def test_admin_cancel_rejects_settled_pending_order(client, pending_order, admin, paid_source, payment_status):
    order = pending_order["order"]
    with db.session() as session, session.begin():
        if paid_source == "order":
            session.get(Order, order["id"]).payment_status = payment_status
        else:
            session.add(Payment(order_id=order["id"], method="stripe", amount_minor=order["total_minor"],
                                currency="VND", status=payment_status))
    path = admin_path(pending_order)
    response = client.patch(path + "/status", headers=admin["headers"],
                            json={"status": "cancelled", "reason": "Must not cancel"})
    assert response.status_code == 409
    assert client.get(path, headers=admin["headers"]).json()["data"]["can_cancel"] is False
    assert client.get(path + "/history", headers=admin["headers"]).json()["data"] == []
    with db.session() as session:
        assert session.get(Inventory, pending_order["variant_id"]).reserved == 2


def test_admin_cancel_rolls_back_release_on_audit_failure(client, pending_order, admin, monkeypatch):
    from app.repository.order_repository import OrderRepository
    from app.core.exceptions_handler import ConflictError

    def interrupt(*args, **kwargs):
        raise ConflictError("Audit unavailable")

    monkeypatch.setattr(OrderRepository, "add_status_history", interrupt)
    path = admin_path(pending_order)
    response = client.patch(path + "/status", headers=admin["headers"],
                            json={"status": "cancelled", "reason": "Check rollback"})
    assert response.status_code == 409
    with db.session() as session:
        assert session.get(Order, pending_order["order"]["id"]).status == "PENDING_PAYMENT"
        assert session.get(Inventory, pending_order["variant_id"]).reserved == 2
        assert session.scalar(select(InventoryReservation)).status == "held"


def test_cancel_releases_once_and_preserves_cart(client, pending_order):
    path = order_path(pending_order)
    for _ in range(2):
        response = client.post(path + "/cancel", headers=pending_order["headers"])
        assert response.status_code == 200
        assert response.json()["data"]["status"] == "CANCELLED"
    detail = client.get(path, headers=pending_order["headers"]).json()["data"]
    assert detail["reservation_status"] == "released"
    cart = client.get("/api/v1/cart", headers=pending_order["headers"]).json()["data"]
    assert cart["items"][0]["quantity"] == 2
    assert cart["items"][0]["available_quantity"] == 3
    with db.session() as session:
        stock = session.get(Inventory, pending_order["variant_id"])
        assert (stock.on_hand, stock.reserved) == (3, 0)
        assert session.scalar(select(InventoryReservation)).status == "released"


def test_cancel_requires_owner_and_rejects_paid_order(client, pending_order, mail_outbox):
    path = order_path(pending_order)
    other = register(client, "lifecycle-other@example.com", mail_outbox)
    assert client.post(path + "/cancel").status_code == 401
    response = client.post(path + "/cancel", headers={"Authorization": f"Bearer {other['access_token']}"})
    assert response.status_code == 404
    with db.session() as session:
        order = session.get(Order, pending_order["order"]["id"])
        InventoryService(session).capture(order.id)
        order.status = order.payment_status = "PAID"
        session.commit()
    response = client.post(path + "/cancel", headers=pending_order["headers"])
    assert response.status_code == 409
    with db.session() as session:
        stock = session.get(Inventory, pending_order["variant_id"])
        assert (stock.on_hand, stock.reserved) == (1, 0)


def test_cancel_rolls_back_if_release_fails(client, pending_order, monkeypatch):
    release = InventoryService.release

    def fail_after_release(service, order_id):
        release(service, order_id)
        raise ReservationConflict("test interruption")

    monkeypatch.setattr(InventoryService, "release", fail_after_release)
    response = client.post(order_path(pending_order) + "/cancel", headers=pending_order["headers"])
    assert response.status_code == 409
    with db.session() as session:
        assert session.get(Order, pending_order["order"]["id"]).status == "PENDING_PAYMENT"
        assert session.get(Inventory, pending_order["variant_id"]).reserved == 2
        assert session.scalar(select(InventoryReservation)).status == "held"


def test_expiry_command_and_detail_report_expired_hold(client, pending_order):
    path = order_path(pending_order)
    detail = client.get(path, headers=pending_order["headers"]).json()["data"]
    assert detail["reservation_status"] == "held"
    assert detail["expires_at"] == pending_order["order"]["expires_at"]
    with db.session() as session:
        hold = session.scalar(select(InventoryReservation))
        hold.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        session.commit()
    detail = client.get(path, headers=pending_order["headers"]).json()["data"]
    assert detail["reservation_status"] == "expired"
    for expected in ("1 order(s)", "0 order(s)"):
        result = subprocess.run(
            [sys.executable, "-m", "app.expire_inventory", "--limit", "100"],
            capture_output=True, text=True, timeout=20,
        )
        assert result.returncode == 0, result.stderr
        assert expected in result.stdout
    with db.session() as session:
        assert session.get(Inventory, pending_order["variant_id"]).reserved == 0
        assert session.scalar(select(InventoryReservation)).status == "expired"
    cart = client.get("/api/v1/cart", headers=pending_order["headers"]).json()["data"]
    assert cart["items"][0]["available_quantity"] == 3
    assert client.post(path + "/cancel", headers=pending_order["headers"]).status_code == 200


def test_detail_reports_payment_review_until_paid(client, pending_order, admin):
    with db.session() as session:
        payment = Payment(
            order_id=pending_order["order"]["id"], method="stripe", status="PENDING",
            amount_minor=pending_order["order"]["total_minor"], currency="VND",
        )
        session.add(payment)
        session.flush()
        session.add(PaymentEvent(
            payment_id=payment.id, method="stripe", external_event_id="evt_review",
            event_type="checkout.session.completed", processing_status="needs_review",
        ))
        session.commit()
    path = order_path(pending_order)
    assert client.get(path, headers=pending_order["headers"]).json()["data"]["payment_needs_review"] is True
    detail = client.get(admin_path(pending_order), headers=admin["headers"]).json()["data"]
    assert detail["payment_needs_review"] is True and detail["can_cancel"] is False
    response = client.patch(admin_path(pending_order) + "/status", headers=admin["headers"],
                            json={"status": "cancelled", "reason": "Payment is under review"})
    assert response.status_code == 409
    with db.session() as session:
        order = session.get(Order, pending_order["order"]["id"])
        order.payment_status = "PAID"
        session.commit()
    assert client.get(path, headers=pending_order["headers"]).json()["data"]["payment_needs_review"] is False
    assert client.get(admin_path(pending_order), headers=admin["headers"]).json()["data"]["payment_needs_review"] is False
