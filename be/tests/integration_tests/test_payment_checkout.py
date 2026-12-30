from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from types import SimpleNamespace
from unittest.mock import patch
from uuid import uuid4

import pytest
import stripe
from sqlalchemy import create_engine, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker
from sqlalchemy.schema import CreateSchema, DropSchema
from sqlmodel import SQLModel

from app.core.config import configs
from app.core.exceptions_handler import AppError, NotFoundError
from app.model.order import Order
from app.model.payment import Payment
from app.model.payment_event import PaymentEvent
from app.model.admin_commerce import CustomerGroup, InventoryMovement
from app.model.user import User
from app.model.shop import Brand, Category, Product, ProductVariant, Inventory, OrderItem, InventoryReservation
from app.services.inventory_service import InventoryService
from app.repository.order_repository import OrderRepository
from app.repository.payment_repository import PaymentRepository
from app.services.payment_service import PaymentService

CODE = "CG-17122026-K7M3QX"


@pytest.fixture
def sessions():
    if configs.DB_HOST not in {"localhost", "127.0.0.1", "::1"} or not configs.DB_NAME.endswith("_test"):
        pytest.skip("Requires a dedicated local PostgreSQL database ending in _test")
    schema = f"payment_{uuid4().hex}"
    engine = create_engine(
        configs.DATABASE_URI,
        connect_args={"options": f"-c search_path={schema} -c lock_timeout=5000"},
    )
    try:
        with engine.begin() as conn:
            conn.execute(CreateSchema(schema))
            SQLModel.metadata.create_all(conn, tables=[m.__table__ for m in (
                CustomerGroup, InventoryMovement, User, Brand, Category, Product, ProductVariant, Inventory, Order, OrderItem,
                InventoryReservation, Payment, PaymentEvent,
            )])
        factory = sessionmaker(engine, autoflush=False)
        with factory.begin() as db:
            db.add(User(id=1, auth_provider="google", provider_subject="buyer"))
            db.flush()
            db.add(Category(id=1, name="Bikes", slug="bikes"))
            db.flush()
            db.add(Product(id=1, category_id=1, name="Bike", slug="bike", product_type="bicycle"))
            db.flush()
            db.add(ProductVariant(id=1, product_id=1, sku="BIKE-1", unit_price_minor=120000))
            db.flush()
            db.add(Inventory(variant_id=1, on_hand=2))
            db.add(Order(
                id=1, user_id=1, order_code=CODE, checkout_key="checkout",
                checkout_fingerprint="snapshot", status="PENDING_PAYMENT",
                recipient_name="Buyer", recipient_phone="0900000000", shipping_address_text="HCM",
                currency="VND", subtotal_minor=120000, discount_minor=0,
                shipping_fee_minor=0, total_minor=120000,
            ))
            db.flush()
            db.add(OrderItem(order_id=1, variant_id=1, sku_at_purchase="BIKE-1",
                             product_name_at_purchase="Bike", unit_price_minor=120000, quantity=1))
            InventoryService(db).reserve(1)
        yield factory
    finally:
        with engine.begin() as conn:
            conn.execute(DropSchema(schema, cascade=True, if_exists=True))
        engine.dispose()


@pytest.fixture
def sdk(monkeypatch):
    monkeypatch.setattr(configs, "STRIPE_SECRET_KEY", "sk_test_" + uuid4().hex)
    monkeypatch.setattr(configs, "STRIPE_SUCCESS_URL", "https://example.test/success")
    monkeypatch.setattr(configs, "STRIPE_CANCEL_URL", "https://example.test/cancel")
    with patch("stripe.checkout.Session") as mock:
        mock.create.return_value = mock.retrieve.return_value = SimpleNamespace(
            id="cs_one", url="https://example.test/one", status="open",
            payment_status="unpaid", amount_total=120000, currency="vnd", client_reference_id=CODE,
        )
        yield mock


def shorten_hold(sessions):
    with sessions.begin() as db:
        deadline = OrderRepository.database_time(db) + timedelta(minutes=5)
        db.scalar(select(InventoryReservation)).expires_at = deadline
        return deadline


def test_late_first_session_and_retry_keep_one_deadline(sessions, sdk):
    original = shorten_hold(sessions)
    service = PaymentService(PaymentRepository(), sessions)
    service.create_checkout_session(1, CODE)
    with sessions() as db:
        assert db.scalar(select(InventoryReservation.expires_at)) == original
        assert sdk.create.call_args.kwargs["expires_at"] > original.timestamp()

    # Simulate a later click with only five minutes left on the original session.
    later = original - timedelta(minutes=1)
    with patch.object(OrderRepository, "database_time", return_value=later):
        assert service.create_checkout_session(1, CODE).session_id == "cs_one"
    with sessions() as db:
        assert db.scalar(select(InventoryReservation.expires_at)) == original
        assert db.scalar(select(Inventory.reserved)) == 1
    sdk.create.assert_called_once()


def test_concurrent_checkout(sessions, sdk):
    original = shorten_hold(sessions)
    service = PaymentService(PaymentRepository(), sessions)
    barrier = Barrier(2)

    def checkout():
        barrier.wait(timeout=5)
        return service.create_checkout_session(1, CODE)

    with ThreadPoolExecutor(max_workers=2) as pool:
        calls = [pool.submit(checkout) for _ in range(2)]
        assert [call.result().session_id for call in calls] == ["cs_one", "cs_one"]
    sdk.create.assert_called_once()
    sdk.retrieve.assert_called_once()
    with sessions() as db:
        deadline = db.scalar(select(InventoryReservation.expires_at))
        assert deadline == original
        payment = db.scalars(select(Payment)).one()
        assert (payment.external_session_id, payment.method, payment.status) == (
            "cs_one", "stripe", "PENDING"
        )
        assert (payment.amount_minor, payment.currency) == (120000, "VND")


def test_other_user_and_stripe_error_leave_no_payment(sessions, sdk):
    service = PaymentService(PaymentRepository(), sessions)
    with pytest.raises(NotFoundError):
        service.create_checkout_session(2, CODE)
    assert not sdk.mock_calls
    original = shorten_hold(sessions)
    sdk.create.side_effect = stripe.APIConnectionError("offline")
    with pytest.raises(AppError) as error:
        service.create_checkout_session(1, CODE)
    assert error.value.status_code == 502
    with sessions() as db:
        assert db.scalar(select(Payment)) is None
        assert db.scalar(select(InventoryReservation.expires_at)) == original


def test_caller_can_rollback(sessions, sdk):
    original = shorten_hold(sessions)
    with sessions() as db:
        PaymentService(PaymentRepository(), sessions).create_checkout_session(1, CODE, session=db)
        assert db.scalar(select(Payment)) is not None
        assert db.scalar(select(InventoryReservation.expires_at)) == original
        db.rollback()
        assert db.scalar(select(Payment)) is None
        assert db.scalar(select(InventoryReservation.expires_at)) == original


@pytest.mark.parametrize("model,field,value", [
    (Order, "currency", "USD"), (Order, "status", "INVALID"),
    (Order, "payment_status", "PENDING"), (Payment, "currency", "USD"),
    (Order, "delivery_method", "invalid"),
    (Payment, "status", "UNPAID"),
])
def test_payment_constraints(sessions, model, field, value):
    with pytest.raises(IntegrityError) as error, sessions.begin() as db:
        if model is Order:
            row = db.get(Order, 1)
        else:
            row = Payment(order_id=1, method="stripe", amount_minor=120000,
                          currency="VND", status="PENDING")
            db.add(row)
        setattr(row, field, value)
        db.flush()
    assert error.value.orig.diag.constraint_name == f"ck_{model.__tablename__}_{field}"
