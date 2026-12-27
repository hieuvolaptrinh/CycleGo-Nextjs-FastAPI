from sqlalchemy import create_engine, select, text

import pytest

from app.core.config import configs
from app.main import db
from app.model.order import Order
from app.model.order_status_history import OrderStatusHistory


@pytest.fixture(autouse=True)
def auth_key(monkeypatch, mail_outbox):
    monkeypatch.setattr(configs, "SECRET_KEY", "order-admin-test-secret")


def register(client, email: str, mail_outbox):
    response = client.post(
        "/api/v1/auth/sign-up",
        data={
            "email": email,
            "password": "test-password",
            "phone_number": "0123456789",
        },
    )
    assert response.status_code == 201
    verified = client.post("/api/v1/auth/verify-email", json={"email": email, "code": mail_outbox[-1]["code"]})
    assert verified.status_code == 200
    return verified.json()["data"]


@pytest.fixture
def order_admin_seed(client, mail_outbox):
    buyer = register(client, "buyer@example.com", mail_outbox)
    admin = register(client, "admin@example.com", mail_outbox)
    admin_id = admin["user_info"]["id"]
    buyer_id = buyer["user_info"]["id"]

    engine = create_engine(configs.DATABASE_URI)
    try:
        with engine.begin() as connection:
            connection.execute(
                text("UPDATE users SET role='admin' WHERE id=:id"), {"id": admin_id}
            )
    finally:
        engine.dispose()
    admin = client.post("/api/v1/auth/sign-in", json={
        "email": "admin@example.com", "password": "test-password",
    }).json()["data"]

    with db.session() as session:
        order = Order(
            user_id=buyer_id,
            order_code="CG-20122026-ADMIN1",
            checkout_key="admin-status-order",
            checkout_fingerprint="admin-status-fingerprint",
            status="PAID",
            recipient_name="Nguyen Van A",
            recipient_phone="0900000000",
            shipping_address_text="1 Nguyen Hue, Quan 1, Ho Chi Minh City",
            currency="VND",
            subtotal_minor=100_000,
            discount_minor=0,
            shipping_fee_minor=0,
            total_minor=100_000,
        )
        session.add(order)
        session.commit()
        order_id = order.id

    return {
        "admin_headers": {"Authorization": f"Bearer {admin['access_token']}"},
        "buyer_headers": {"Authorization": f"Bearer {buyer['access_token']}"},
        "admin_id": admin_id,
        "order_id": order_id,
        "order_code": "CG-20122026-ADMIN1",
    }


def order_data(response):
    return response.json()["data"]


def status_url(order_code: str) -> str:
    return f"/api/v1/admin/orders/{order_code}/status"


def test_admin_can_progress_paid_order_and_audits_each_transition(client, order_admin_seed):
    seed = order_admin_seed
    url = f"/api/v1/admin/orders/{seed['order_code']}/history"
    assert order_data(client.get(url, headers=seed["admin_headers"])) == []
    for requested, expected in (
        ("processing", "PROCESSING"),
        ("shipping", "SHIPPING"),
        ("completed", "COMPLETED"),
    ):
        response = client.patch(
            status_url(seed["order_code"]),
            headers=seed["admin_headers"],
            json={"status": requested},
        )
        assert response.status_code == 200
        assert order_data(response)["order_code"] == seed["order_code"]
        assert order_data(response)["status"] == expected

    assert order_data(response)["completed_at"] is not None
    assert client.get(url).status_code == 401
    assert client.get(url, headers=seed["buyer_headers"]).status_code == 403
    assert client.get("/api/v1/admin/orders/missing/history", headers=seed["admin_headers"]).status_code == 404
    events = order_data(client.get(url, headers=seed["admin_headers"]))
    assert [event["next_status"] for event in events] == ["PROCESSING", "SHIPPING", "COMPLETED"]
    assert all(event["changed_by_user_id"] == seed["admin_id"] for event in events)
    assert all(event["reason"] is None for event in events)
    assert events[-1]["changed_at"] == order_data(response)["completed_at"]
    with db.session() as session:
        order = session.get(Order, seed["order_id"])
        history = list(
            session.scalars(
                select(OrderStatusHistory)
                .where(OrderStatusHistory.order_id == seed["order_id"])
                .order_by(OrderStatusHistory.id)
            )
        )
        assert order.status == "COMPLETED"
        assert order.completed_at is not None
        assert [
            (entry.previous_status, entry.next_status, entry.changed_by_user_id)
            for entry in history
        ] == [
            ("PAID", "PROCESSING", seed["admin_id"]),
            ("PROCESSING", "SHIPPING", seed["admin_id"]),
            ("SHIPPING", "COMPLETED", seed["admin_id"]),
        ]


def test_invalid_status_jump_is_rejected_without_writing(client, order_admin_seed):
    seed = order_admin_seed
    assert client.patch(
        status_url(seed["order_code"]), headers=seed["admin_headers"],
        json={"status": "processing", "reason": "Not a cancellation"},
    ).status_code == 422
    assert client.patch(
        status_url(seed["order_code"]), headers=seed["admin_headers"],
        json={"status": "cancelled", "reason": "Already paid"},
    ).status_code == 409
    response = client.patch(
        status_url(seed["order_code"]),
        headers=seed["admin_headers"],
        json={"status": "shipping"},
    )

    assert response.status_code == 409
    with db.session() as session:
        assert session.get(Order, seed["order_id"]).status == "PAID"
        assert session.scalars(
            select(OrderStatusHistory).where(
                OrderStatusHistory.order_id == seed["order_id"]
            )
        ).all() == []


def test_customer_cannot_change_order_status(client, order_admin_seed):
    seed = order_admin_seed
    response = client.patch(
        status_url(seed["order_code"]),
        headers=seed["buyer_headers"],
        json={"status": "processing"},
    )

    assert response.status_code == 403
    with db.session() as session:
        assert session.get(Order, seed["order_id"]).status == "PAID"
        assert session.scalars(
            select(OrderStatusHistory).where(
                OrderStatusHistory.order_id == seed["order_id"]
            )
        ).all() == []


def test_missing_order_and_invalid_target_are_rejected(client, order_admin_seed):
    seed = order_admin_seed
    missing = client.patch(
        status_url("CG-20122026-MISSING"),
        headers=seed["admin_headers"],
        json={"status": "processing"},
    )
    invalid = client.patch(
        status_url(seed["order_code"]),
        headers=seed["admin_headers"],
        json={"status": "paid"},
    )

    assert missing.status_code == 404
    assert invalid.status_code == 422


def test_status_endpoint_requires_an_admin_session(client, order_admin_seed):
    seed = order_admin_seed
    response = client.patch(
        status_url(seed["order_code"]), json={"status": "processing"}
    )

    assert response.status_code == 401
