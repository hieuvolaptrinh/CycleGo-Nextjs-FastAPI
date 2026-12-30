from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, func, select, update
from sqlalchemy.orm import sessionmaker
from sqlalchemy.schema import CreateSchema, DropSchema
from sqlmodel import SQLModel

from app.core.config import configs
from app.model.admin_commerce import CustomerGroup, InventoryMovement
from app.model.shop import (
    Brand,
    Category,
    Inventory,
    InventoryReservation,
    Order,
    OrderItem,
    Payment,
    PaymentEvent,
    Product,
    ProductVariant,
    User,
)
from app.services.inventory_service import (
    InsufficientStock,
    InventoryService,
    ReservationConflict,
    StockShortage,
)


@pytest.fixture
def sessions():
    if not configs.DB_NAME.endswith("_test"):
        pytest.skip("Set DB_NAME to a dedicated PostgreSQL database ending in _test")
    # Separate connections must see the same committed rows during contention.
    schema = f"inventory_{uuid4().hex}"
    engine = create_engine(
        configs.DATABASE_URI,
        connect_args={"options": f"-c search_path={schema} -c lock_timeout=5000"},
    )
    try:
        with engine.begin() as conn:
            conn.execute(CreateSchema(schema))
            models = (
                CustomerGroup,
                InventoryMovement,
                User,
                Category,
                Brand,
                Product,
                ProductVariant,
                Inventory,
                Order,
                OrderItem,
                InventoryReservation,
                Payment,
                PaymentEvent,
            )
            SQLModel.metadata.create_all(
                conn, tables=[model.__table__ for model in models]
            )
        factory = sessionmaker(engine, autoflush=False)
        with factory.begin() as session:
            session.add(Category(id=1, name="Bikes", slug="bikes"))
            session.flush()
            session.add(
                Product(
                    id=1,
                    category_id=1,
                    name="Bike",
                    slug="bike",
                    product_type="bicycle",
                )
            )
            session.flush()
            for key in (1, 2):
                session.add(
                    User(id=key, email=f"buyer{key}@example.com", password="test")
                )
                session.add(
                    ProductVariant(
                        id=key,
                        product_id=1,
                        sku=str(key),
                        size=str(key),
                        unit_price_minor=1,
                    )
                )
                session.flush()
                session.add(Inventory(variant_id=key, on_hand=1))
        yield factory
    finally:
        with engine.begin() as conn:
            conn.execute(DropSchema(schema, cascade=True, if_exists=True))
        engine.dispose()


def make_order(session, buyer=1, variants=(1,)):
    order = Order(
        user_id=buyer,
        order_code=str(buyer),
        checkout_key=str(buyer),
        checkout_fingerprint=str(buyer),
        status="PENDING_PAYMENT",
        recipient_name="Buyer",
        recipient_phone="000",
        shipping_address_text="Test",
        currency="VND",
        subtotal_minor=len(variants),
        discount_minor=0,
        shipping_fee_minor=0,
        total_minor=len(variants),
    )
    session.add(order)
    session.flush()
    for variant in variants:
        session.add(
            OrderItem(
                order_id=order.id,
                variant_id=variant,
                sku_at_purchase=str(variant),
                product_name_at_purchase="Bike",
                unit_price_minor=1,
                quantity=1,
            )
        )
    return order.id


def assert_stock(sessions, on_hand, reserved, status, variant=1):
    with sessions() as session:
        stock = session.get(Inventory, variant)
        assert (stock.on_hand, stock.reserved) == (on_hand, reserved)
        states = session.scalars(
            select(InventoryReservation.status).where(
                InventoryReservation.variant_id == variant
            )
        ).all()
        assert states == ([] if status is None else [status])


def test_two_buyers_compete_for_last_unit(sessions):
    with sessions.begin() as session:
        orders = [make_order(session, buyer) for buyer in (1, 2)]
    barrier = Barrier(2)

    def reserve(order_id):
        try:
            with sessions.begin() as session:
                session.connection()
                barrier.wait(timeout=10)
                InventoryService(session).reserve(order_id)
            return True
        except InsufficientStock as exc:
            assert exc.shortages == [StockShortage(1, 1, 0)]
            return False

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(reserve, orders)) == [False, True]
    assert_stock(sessions, 1, 1, "held")


def test_shortage_does_not_partially_reserve_other_skus(sessions):
    with sessions.begin() as session:
        order_id = make_order(session, variants=(1, 2, 2))
        with pytest.raises(InsufficientStock) as exc:
            InventoryService(session).reserve(order_id)
        assert exc.value.shortages == [StockShortage(2, 2, 1)]
    for variant in (1, 2):
        assert_stock(sessions, 1, 0, None, variant)


def test_default_deadline_and_retry(sessions):
    with sessions.begin() as session:
        order_id = make_order(session)
        before = session.scalar(select(func.clock_timestamp()))
        deadline = InventoryService(session).reserve(order_id)
        after = session.scalar(select(func.clock_timestamp()))
        assert before <= deadline - timedelta(minutes=35) <= after
    with sessions.begin() as session:
        service = InventoryService(session)
        assert service.reserve(order_id) == deadline
        assert (
            service.reserve(order_id, expires_at=deadline + timedelta(hours=1))
            == deadline
        )
    assert_stock(sessions, 1, 1, "held")


def test_caller_rollback_undoes_order_and_hold(sessions):
    with sessions() as session:
        order_id = make_order(session)
        InventoryService(session).reserve(order_id)
        session.rollback()
    with sessions() as session:
        assert session.get(Order, order_id) is None
    assert_stock(sessions, 1, 0, None)


@pytest.mark.parametrize("capture", [True, False], ids=["paid", "cancelled"])
def test_finish_only_once(sessions, capture):
    with sessions.begin() as session:
        order_id = make_order(session)
        deadline = session.scalar(select(func.clock_timestamp())) + timedelta(minutes=3)
        assert (
            InventoryService(session).reserve(order_id, expires_at=deadline) == deadline
        )
    for expected in (True, False):
        with sessions.begin() as session:
            service = InventoryService(session)
            finish = service.capture if capture else service.release
            assert finish(order_id) is expected
    if capture:
        assert_stock(sessions, 0, 0, "captured")
    else:
        assert_stock(sessions, 1, 0, "released")


def test_late_payment_and_expiry(sessions):
    with sessions.begin() as session:
        order_id = make_order(session)
        service = InventoryService(session)
        service.reserve(order_id)
        assert service.expire_next() is None
        session.execute(
            update(InventoryReservation)
            .where(InventoryReservation.order_id == order_id)
            .values(expires_at=func.clock_timestamp() - timedelta(seconds=1))
        )
    with sessions.begin() as session:
        service = InventoryService(session)
        with pytest.raises(ReservationConflict, match="expired"):
            service.capture(order_id)
        assert service.expire_next() == order_id
    with sessions.begin() as session:
        service = InventoryService(session)
        assert service.expire_next() is None
        assert service.release(order_id) is False
        with pytest.raises(ReservationConflict):
            service.capture(order_id)
    assert_stock(sessions, 1, 0, "expired")


def test_two_workers_expire_one_hold_once(sessions):
    with sessions.begin() as session:
        order_id = make_order(session)
        InventoryService(session).reserve(order_id)
        session.execute(
            update(InventoryReservation)
            .where(InventoryReservation.order_id == order_id)
            .values(expires_at=func.clock_timestamp() - timedelta(seconds=1))
        )
    barrier = Barrier(2)

    def expire():
        with sessions.begin() as session:
            session.connection()
            barrier.wait(timeout=10)
            return InventoryService(session).expire_next()

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: expire(), range(2)))
    assert results.count(order_id) == 1
    assert results.count(None) == 1
    assert_stock(sessions, 1, 0, "expired")
