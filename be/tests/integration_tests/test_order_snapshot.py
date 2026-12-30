import re
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.schema import CreateSchema, DropSchema
from sqlmodel import SQLModel

from app.core.config import configs
from app.model.brand import Brand
from app.model.category import Category
from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.product import Product
from app.model.product_variant import ProductVariant
from app.model.admin_commerce import CustomerGroup
from app.model.user import User
from app.repository.order_repository import OrderRepository
from app.schema.order_schema import OrderSnapshotCreate, OrderSnapshotItemCreate
from app.services.order_service import (
    CheckoutKeyConflict,
    OrderSnapshotService,
    OrderSnapshotValidationError,
)


@pytest.fixture
def sessions():
    if not configs.DB_NAME.endswith("_test"):
        pytest.skip("Set DB_NAME to a dedicated PostgreSQL database ending in _test")
    schema = f"order_snapshot_{uuid4().hex}"
    engine = create_engine(
        configs.DATABASE_URI,
        connect_args={"options": f"-c search_path={schema} -c lock_timeout=5000"},
    )
    try:
        with engine.begin() as connection:
            connection.execute(CreateSchema(schema))
            models = (CustomerGroup, User, Category, Brand, Product, ProductVariant, Order, OrderItem)
            SQLModel.metadata.create_all(
                connection, tables=[model.__table__ for model in models]
            )
        factory = sessionmaker(engine, autoflush=False)
        with factory.begin() as session:
            session.add_all(
                [
                    User(id=1, email="buyer@example.com", password="test"),
                    Category(id=1, name="Bikes", slug="bikes"),
                ]
            )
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
            session.add(
                ProductVariant(
                    id=1,
                    product_id=1,
                    sku="BIKE-1",
                    size="M",
                    color="Black",
                    unit_price_minor=1,
                )
            )
        yield factory
    finally:
        with engine.begin() as connection:
            connection.execute(DropSchema(schema, cascade=True, if_exists=True))
        engine.dispose()


def snapshot_payload(
    *,
    checkout_key: str = "checkout-1",
    discount_minor: int = 0,
    shipping_fee_minor: int = 0,
) -> OrderSnapshotCreate:
    return OrderSnapshotCreate(
        checkout_key=checkout_key,
        recipient_name="Nguyen Van A",
        recipient_phone="0900000000",
        shipping_address_text="1 Nguyen Hue, Quan 1, Ho Chi Minh City",
        discount_minor=discount_minor,
        shipping_fee_minor=shipping_fee_minor,
        items=[OrderSnapshotItemCreate(variant_id=1, quantity=1)],
    )


def make_service(sessions) -> OrderSnapshotService:
    return OrderSnapshotService(OrderRepository(session_factory=sessions))


def test_snapshot_captured_at_purchase(sessions):
    response = make_service(sessions).create_snapshot(1, snapshot_payload())
    assert re.fullmatch(r"CG-\d{8}-[A-Z2-9]{6}", response.order_code)

    with sessions.begin() as session:
        variant = session.get(ProductVariant, 1)
        product = session.get(Product, 1)
        variant.unit_price_minor = 999
        variant.sku = "BIKE-1-RENAMED"
        variant.size = "L"
        variant.color = "Red"
        product.name = "A later product name must not rewrite the order"
        user = session.get(User, 1)
        user.address = "A later address must not rewrite the order"

    with sessions() as session:
        order = session.get(Order, response.id)
        item = session.scalar(select(OrderItem).where(OrderItem.order_id == response.id))
        assert order.shipping_address_text == "1 Nguyen Hue, Quan 1, Ho Chi Minh City"
        assert item.sku_at_purchase == "BIKE-1"
        assert item.product_name_at_purchase == "Bike"
        assert item.size_at_purchase == "M"
        assert item.color_at_purchase == "Black"
        assert item.unit_price_minor == 1
        assert item.quantity == 1
        assert order.subtotal_minor == 1
        assert order.total_minor == 1


def test_totals_constraint_holds_for_server_calculated_snapshot(sessions):
    response = make_service(sessions).create_snapshot(
        1, snapshot_payload(discount_minor=1, shipping_fee_minor=7)
    )

    with sessions() as session:
        order = session.get(Order, response.id)
        assert order.total_minor == order.subtotal_minor - order.discount_minor + order.shipping_fee_minor
        assert response.total_minor == 7


def test_same_checkout_key_returns_same_snapshot(sessions):
    service = make_service(sessions)
    first = service.create_snapshot(1, snapshot_payload())
    retry = service.create_snapshot(1, snapshot_payload())

    assert retry.id == first.id
    assert retry.order_code == first.order_code
    with sessions() as session:
        assert session.query(Order).count() == 1


def test_same_checkout_key_with_different_snapshot_is_rejected(sessions):
    service = make_service(sessions)
    service.create_snapshot(1, snapshot_payload())

    changed = snapshot_payload(shipping_fee_minor=1)
    with pytest.raises(CheckoutKeyConflict, match="checkout_key_reused"):
        service.create_snapshot(1, changed)


def test_discount_cannot_exceed_server_calculated_subtotal(sessions):
    with pytest.raises(OrderSnapshotValidationError, match="discount_minor"):
        make_service(sessions).create_snapshot(1, snapshot_payload(discount_minor=2))
