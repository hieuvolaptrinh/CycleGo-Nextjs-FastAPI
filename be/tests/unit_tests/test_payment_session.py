from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from uuid import uuid4

import pytest
import stripe
from fastapi.testclient import TestClient

from app.api.v1.endpoints import payment
from app.core.config import configs
from app.core.dependencies import get_current_user
from app.main import app, container
from app.model.order import Order
from app.model.payment import Payment
from app.model.user import User
from app.repository.payment_repository import PaymentRepository
from app.services.payment_service import PaymentService

PATH = "/api/v1/payments/stripe/checkout-session"
CODE = "CG-17122026-K7M3QX"
BODY = {"order_code": CODE}
NOW = datetime(2026, 12, 17, tzinfo=timezone.utc)


@pytest.fixture
def checkout(monkeypatch):
    monkeypatch.setattr(configs, "STRIPE_SECRET_KEY", "sk_test_" + uuid4().hex)
    monkeypatch.setattr(configs, "STRIPE_SUCCESS_URL", "https://example.test/success")
    monkeypatch.setattr(configs, "STRIPE_CANCEL_URL", "https://example.test/cancel")
    order = Order(id=1, user_id=7, order_code=CODE, status="PENDING_PAYMENT",
                  total_minor=12_345_678, currency="VND")
    db = MagicMock()
    db.__enter__.return_value = db
    db.scalar.return_value = NOW
    repo = MagicMock(spec=PaymentRepository)
    repo.lock_order.return_value = order
    repo.stripe_attempts.return_value = []
    repo.live_hold_deadline.return_value = NOW + timedelta(minutes=35)
    service = PaymentService(repo, lambda: db)
    # Other tests instantiate Container(), which rewires the shared endpoint.
    container.wire(modules=[payment])
    monkeypatch.setitem(app.dependency_overrides, get_current_user, lambda: User(id=7))
    with (
        container.payment_service.override(service),
        patch("app.services.payment_service.OrderRepository.payment_needs_review", return_value=False),
        patch("stripe.checkout.Session") as sdk,
        TestClient(app) as client,
    ):
        sdk.create.return_value = SimpleNamespace(id="cs_new", url="https://example.test/new")
        sdk.retrieve.return_value = SimpleNamespace(
            id="cs_old", url="https://example.test/old", status="open", payment_status="unpaid",
            amount_total=order.total_minor, currency="vnd", client_reference_id=CODE,
        )
        yield client, sdk, db, repo, order


def test_session_from_pending_order(checkout):
    client, sdk, db, repo, order = checkout
    assert PATH in client.get("/api/openapi.json").json()["paths"]
    response = client.post(PATH, json=BODY)
    assert response.status_code == 200
    assert response.json()["data"] == {"session_id": "cs_new", "url": "https://example.test/new"}
    repo.lock_order.assert_called_once_with(db, 7, CODE)
    sdk.create.assert_called_once()
    params = sdk.create.call_args.kwargs
    assert params["mode"] == "payment"
    assert params["line_items"] == [{
        "quantity": 1,
        "price_data": {"currency": "vnd", "unit_amount": order.total_minor,
                       "product_data": {"name": f"Đơn hàng {CODE}"}},
    }]
    assert params["client_reference_id"] == CODE
    assert params["metadata"] == params["payment_intent_data"]["metadata"] == BODY
    assert params["success_url"] == configs.STRIPE_SUCCESS_URL
    assert params["cancel_url"] == configs.STRIPE_CANCEL_URL
    assert params["expires_at"] == int(NOW.timestamp()) + 31 * 60
    assert params["idempotency_key"] == f"checkout:{CODE}:1"
    payment = db.add.call_args.args[0]
    assert (payment.order_id, payment.method, payment.status) == (1, "stripe", "PENDING")
    assert (payment.external_session_id, payment.currency, payment.amount_minor) == (
        "cs_new", "VND", order.total_minor
    )


@pytest.mark.parametrize("field,value", [
    ("status", "PAID"), ("payment_status", "PAID"), ("status", "CANCELLED"),
])
def test_block_order(checkout, field, value):
    client, sdk, db, _, order = checkout
    setattr(order, field, value)
    response = client.post(PATH, json=BODY)
    assert response.status_code == 409
    assert response.json()["message"] == "order_not_payable"
    assert not sdk.mock_calls
    db.add.assert_not_called()


def test_hidden_order(checkout):
    client, sdk, _, repo, _ = checkout
    repo.lock_order.return_value = None
    assert client.post(PATH, json=BODY).status_code == 404
    assert not sdk.mock_calls


@pytest.mark.parametrize("remaining", [5, 35, 45])
def test_first_session_only_extends_short_holds(checkout, remaining):
    client, sdk, db, repo, _ = checkout
    repo.live_hold_deadline.return_value = NOW + timedelta(minutes=remaining)
    assert client.post(PATH, json=BODY).status_code == 200
    assert sdk.create.call_args.kwargs["expires_at"] == int(NOW.timestamp()) + 31 * 60
    if remaining < 35:
        repo.extend_holds.assert_called_once_with(db, 1, NOW + timedelta(minutes=35))
    else:
        repo.extend_holds.assert_not_called()


@pytest.mark.parametrize("remaining", [30, 31, 32])
def test_replacement_must_fit_without_extending_hold(checkout, remaining):
    client, sdk, _, repo, _ = checkout
    repo.live_hold_deadline.return_value = NOW + timedelta(minutes=remaining)
    repo.stripe_attempts.return_value = [Payment(status="EXPIRED", external_session_id="cs_old")]
    response = client.post(PATH, json=BODY)
    repo.extend_holds.assert_not_called()
    if remaining < 31:
        assert response.status_code == 409
        assert response.json()["message"] == "order_hold_too_short"
        sdk.create.assert_not_called()
    else:
        assert response.status_code == 200
        sdk.create.assert_called_once()


def test_expired_reservation_blocks_stripe(checkout):
    client, sdk, _, repo, _ = checkout
    repo.live_hold_deadline.return_value = None
    response = client.post(PATH, json=BODY)
    assert response.status_code == 409
    assert response.json()["message"] == "order_reservation_expired"
    assert not sdk.mock_calls


@pytest.mark.parametrize("stripe_status", ["open", "expired"])
def test_hold_expires_during_stripe_lookup(checkout, stripe_status):
    client, sdk, db, repo, _ = checkout
    repo.stripe_attempts.return_value = [Payment(status="PENDING", external_session_id="cs_old")]
    sdk.retrieve.return_value.status = stripe_status
    db.scalar.return_value = repo.live_hold_deadline.return_value
    response = client.post(PATH, json=BODY)
    assert response.status_code == 409
    assert response.json()["message"] == "order_reservation_expired"
    sdk.retrieve.assert_called_once()
    sdk.create.assert_not_called()


def test_return_url_templates_use_the_order_code(checkout, monkeypatch):
    client, sdk, _, _, _ = checkout
    monkeypatch.setattr(configs, "STRIPE_SUCCESS_URL", "https://example.test/checkout/result/{order_code}")
    monkeypatch.setattr(configs, "STRIPE_CANCEL_URL", "https://example.test/checkout/payment?order_code={order_code}&cancelled=1")
    assert client.post(PATH, json=BODY).status_code == 200
    assert sdk.create.call_args.kwargs["success_url"] == f"https://example.test/checkout/result/{CODE}"
    assert sdk.create.call_args.kwargs["cancel_url"] == f"https://example.test/checkout/payment?order_code={CODE}&cancelled=1"


def test_paid_attempt_blocks_before_webhook_updates_order(checkout):
    client, sdk, _, repo, _ = checkout
    repo.stripe_attempts.return_value = [Payment(status="PAID")]
    assert client.post(PATH, json=BODY).status_code == 409
    assert not sdk.mock_calls


def test_missing_configuration(checkout, monkeypatch):
    client, sdk, _, _, _ = checkout
    monkeypatch.setattr(configs, "STRIPE_SECRET_KEY", "")
    assert client.post(PATH, json=BODY).status_code == 503
    assert not sdk.mock_calls


def test_retrieve_error_does_not_create_another_session(checkout):
    client, sdk, db, repo, _ = checkout
    repo.stripe_attempts.return_value = [Payment(status="PENDING", external_session_id="cs_old")]
    sdk.retrieve.side_effect = stripe.APIConnectionError("offline")
    assert client.post(PATH, json=BODY).status_code == 502
    sdk.create.assert_not_called()
    db.add.assert_not_called()


def test_auth_required(checkout):
    client, sdk, _, repo, _ = checkout
    del app.dependency_overrides[get_current_user]
    assert client.post(PATH, json=BODY).status_code == 401
    repo.lock_order.assert_not_called()
    assert not sdk.mock_calls


@pytest.mark.parametrize("field", ["total_minor", "unit_amount", "price"])
def test_reject_client_amount(checkout, field):
    client, sdk, _, _, _ = checkout
    assert client.post(PATH, json={**BODY, field: 1}).status_code == 422
    assert not sdk.mock_calls


def test_retry_expired_attempt(checkout):
    client, sdk, _, repo, _ = checkout
    repo.stripe_attempts.return_value = [Payment(status="EXPIRED", external_session_id="cs_old")]
    response = client.post(PATH, json=BODY)
    assert response.status_code == 200
    assert response.json()["data"]["session_id"] == "cs_new"
    sdk.retrieve.assert_not_called()
    assert sdk.create.call_args.kwargs["idempotency_key"] == f"checkout:{CODE}:2"


@pytest.mark.parametrize("field,value", [
    ("client_reference_id", "CG-17122026-K7M3QY"), ("amount_total", 1), ("currency", "usd"),
])
def test_reject_mismatched_open_session(checkout, field, value):
    client, sdk, db, repo, _ = checkout
    repo.stripe_attempts.return_value = [Payment(status="PENDING", external_session_id="cs_old")]
    setattr(sdk.retrieve.return_value, field, value)
    response = client.post(PATH, json=BODY)
    assert response.status_code == 409
    assert response.json()["message"] == "stripe_session_mismatch"
    sdk.create.assert_not_called()
    db.add.assert_not_called()


def test_review_blocks_retry(checkout):
    client, sdk, _, _, _ = checkout
    with patch("app.services.payment_service.OrderRepository.payment_needs_review", return_value=True):
        assert client.post(PATH, json=BODY).status_code == 409
    assert not sdk.mock_calls


@pytest.mark.parametrize("state", ["open", "expired", "complete"])
def test_pending_session(checkout, state):
    client, sdk, db, repo, _ = checkout
    old = Payment(status="PENDING", external_session_id="cs_old")
    repo.stripe_attempts.return_value = [old]
    sdk.retrieve.return_value.status = state
    response = client.post(PATH, json=BODY)
    sdk.retrieve.assert_called_once_with("cs_old", api_key=configs.STRIPE_SECRET_KEY)
    if state == "expired":
        assert response.json()["data"]["session_id"] == "cs_new"
        assert old.status == "EXPIRED"
        assert sdk.create.call_args.kwargs["idempotency_key"] == f"checkout:{CODE}:2"
        return
    sdk.create.assert_not_called()
    db.add.assert_not_called()
    if state == "complete":
        assert response.status_code == 409
    else:
        assert response.json()["data"] == {"session_id": "cs_old", "url": "https://example.test/old"}


@pytest.mark.parametrize("code,status,message", [
    ("amount_too_large", 422, "stripe_amount_too_large"),
    (None, 502, "stripe_checkout_failed"),
])
def test_stripe_failure(checkout, code, status, message):
    client, sdk, db, _, _ = checkout
    sdk.create.side_effect = stripe.InvalidRequestError("private detail", "amount", code=code)
    response = client.post(PATH, json=BODY)
    assert response.status_code == status
    assert response.json()["message"] == message
    assert "private detail" not in response.text
    db.add.assert_not_called()
