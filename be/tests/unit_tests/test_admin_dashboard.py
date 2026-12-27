from datetime import datetime, timedelta, timezone

from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session

from app.model.category import Category
from app.model.inventory import Inventory
from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant
from app.model.user import User
from app.repository.admin_dashboard_repository import AdminDashboardRepository


def _memory_engine():
    engine = create_engine("sqlite:///:memory:")

    @event.listens_for(engine, "connect")
    def _register_btrim(dbapi_connection, _connection_record):
        dbapi_connection.create_function(
            "btrim",
            1,
            lambda value: value.strip() if isinstance(value, str) else value,
            deterministic=True,
        )

    for model in (User, Category, Product, ProductImage, ProductVariant, Inventory, Order, OrderItem):
        model.__table__.create(engine)
    return engine


def test_dashboard_returns_zero_metrics_when_database_is_empty():
    engine = _memory_engine()
    repo = AdminDashboardRepository()
    with Session(engine) as session:
        summary = repo.get_summary(session)

    assert summary.active_products == 0
    assert summary.total_orders == 0
    assert summary.paid_orders == 0
    assert summary.revenue_minor == 0
    assert summary.currency == "VND"
    assert summary.inventory_summary.total_skus == 0
    assert summary.inventory_summary.total_available == 0
    assert summary.inventory_summary.healthy_skus == 0
    assert summary.inventory_summary.low_stock_skus == 0
    assert summary.inventory_summary.out_of_stock_skus == 0
    assert summary.low_stock_items == []
    assert summary.recent_orders == []


def test_dashboard_counts_only_paid_non_cancelled_orders_and_active_inventory():
    engine = _memory_engine()
    repo = AdminDashboardRepository()
    now = datetime(2026, 12, 27, 10, 0, tzinfo=timezone.utc)

    with Session(engine) as session:
        customer = User(
            email="buyer@example.com",
            password="test-hash",
            full_name="Nguyễn Văn A",
            role="customer",
        )
        category = Category(name="Xe địa hình", slug="xe-dia-hinh")
        session.add_all([customer, category])
        session.flush()

        active_bike = Product(
            category_id=category.id,
            name="Ridge MTB",
            slug="ridge-mtb",
            product_type="bicycle",
            is_active=True,
        )
        hidden_bike = Product(
            category_id=category.id,
            name="Hidden Bike",
            slug="hidden-bike",
            product_type="bicycle",
            is_active=False,
        )
        session.add_all([active_bike, hidden_bike])
        session.flush()

        session.add(ProductImage(product_id=active_bike.id, url="/img/ridge.webp", sort_order=0))

        v_healthy = ProductVariant(
            product_id=active_bike.id, sku="MTB-L", size="L", color="Đen", unit_price_minor=5000000, is_active=True
        )
        v_low = ProductVariant(
            product_id=active_bike.id, sku="MTB-M", size="M", color="Xanh", unit_price_minor=5000000, is_active=True
        )
        v_empty = ProductVariant(
            product_id=active_bike.id, sku="MTB-S", size="S", color="Đỏ", unit_price_minor=5000000, is_active=True
        )
        v_inactive = ProductVariant(
            product_id=active_bike.id, sku="MTB-OLD", size="XS", color="Xám", unit_price_minor=5000000, is_active=False
        )
        v_hidden_prod = ProductVariant(
            product_id=hidden_bike.id, sku="HID-1", size="M", color="Đen", unit_price_minor=1000000, is_active=True
        )
        session.add_all([v_healthy, v_low, v_empty, v_inactive, v_hidden_prod])
        session.flush()

        session.add_all([
            Inventory(variant_id=v_healthy.id, on_hand=10, reserved=2),  # available 8 (healthy)
            Inventory(variant_id=v_low.id, on_hand=4, reserved=2),       # available 2 (low)
            Inventory(variant_id=v_empty.id, on_hand=1, reserved=1),     # available 0 (out)
            Inventory(variant_id=v_inactive.id, on_hand=0, reserved=0),  # ignored
            Inventory(variant_id=v_hidden_prod.id, on_hand=0, reserved=0),  # ignored
        ])

        orders = [
            Order(
                user_id=customer.id, order_code="CG-PAID-1", checkout_key="k1", checkout_fingerprint="f1",
                status="PAID", payment_status="PAID", created_at=now - timedelta(hours=3),
                recipient_name="A", recipient_phone="0901234567", shipping_address_text="Đà Nẵng",
                delivery_method="standard", currency="VND",
                subtotal_minor=5000000, discount_minor=0, shipping_fee_minor=50000, total_minor=5050000,
            ),
            Order(
                user_id=customer.id, order_code="CG-DONE-2", checkout_key="k2", checkout_fingerprint="f2",
                status="COMPLETED", payment_status="PAID", created_at=now - timedelta(hours=2),
                recipient_name="A", recipient_phone="0901234567", shipping_address_text="Đà Nẵng",
                delivery_method="express", currency="VND",
                subtotal_minor=3000000, discount_minor=100000, shipping_fee_minor=0, total_minor=2900000,
            ),
            Order(
                user_id=customer.id, order_code="CG-UNPAID-3", checkout_key="k3", checkout_fingerprint="f3",
                status="PENDING_PAYMENT", payment_status="UNPAID", created_at=now - timedelta(hours=1),
                recipient_name="A", recipient_phone="0901234567", shipping_address_text="Đà Nẵng",
                delivery_method="standard", currency="VND",
                subtotal_minor=9999000, discount_minor=0, shipping_fee_minor=0, total_minor=9999000,
            ),
            Order(
                user_id=customer.id, order_code="CG-CANCEL-4", checkout_key="k4", checkout_fingerprint="f4",
                status="CANCELLED", payment_status="PAID", created_at=now,
                recipient_name="A", recipient_phone="0901234567", shipping_address_text="Đà Nẵng",
                delivery_method="standard", currency="VND",
                subtotal_minor=4000000, discount_minor=0, shipping_fee_minor=0, total_minor=4000000,
            ),
        ]
        session.add_all(orders)
        session.flush()

        session.add(OrderItem(
            order_id=orders[0].id,
            variant_id=v_healthy.id,
            sku_at_purchase="MTB-L",
            product_name_at_purchase="Ridge MTB",
            size_at_purchase="L",
            color_at_purchase="Đen",
            unit_price_minor=5000000,
            quantity=2,
            line_subtotal_minor=10000000,
        ))
        session.commit()

        summary = repo.get_summary(session)

    assert summary.active_products == 1
    assert summary.total_orders == 4
    assert summary.paid_orders == 2
    assert summary.revenue_minor == 5050000 + 2900000
    assert summary.inventory_summary.total_skus == 3
    assert summary.inventory_summary.total_available == 10
    assert summary.inventory_summary.healthy_skus == 1
    assert summary.inventory_summary.low_stock_skus == 1
    assert summary.inventory_summary.out_of_stock_skus == 1
    assert [item.sku for item in summary.low_stock_items] == ["MTB-S", "MTB-M"]
    assert summary.low_stock_items[0].available_quantity == 0
    assert summary.low_stock_items[0].image_url == "/img/ridge.webp"
    assert [order.order_code for order in summary.recent_orders] == [
        "CG-CANCEL-4",
        "CG-UNPAID-3",
        "CG-DONE-2",
        "CG-PAID-1",
    ]
    assert summary.recent_orders[-1].item_count == 2
