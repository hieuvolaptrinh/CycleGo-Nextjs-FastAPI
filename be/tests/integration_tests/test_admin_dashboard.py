from datetime import datetime, timedelta, timezone

import pytest

from app.core.config import configs
from app.main import db
from app.model.category import Category
from app.model.inventory import Inventory
from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.product import Product
from app.model.product_variant import ProductVariant
from app.model.user import User

URL = "/api/v1/admin/dashboard"


@pytest.fixture
def users(client, monkeypatch, mail_outbox):
    monkeypatch.setattr(configs, "SECRET_KEY", "dashboard-test-only-signing-key")
    result = {}
    for role in ("admin", "customer"):
        email = f"{role}@example.com"
        assert client.post("/api/v1/auth/sign-up", data={
            "email": email, "password": "test-password", "phone_number": "0123456789",
        }).status_code == 201
        verified = client.post("/api/v1/auth/verify-email", json={
            "email": email, "code": mail_outbox[-1]["code"],
        })
        assert verified.status_code == 200
        data = verified.json()["data"]
        user_id = data["user_info"]["id"]
        with db.session() as session:
            user = session.get(User, user_id)
            user.role = role
            user.full_name = "Admin User" if role == "admin" else "Khách hàng Test"
            session.commit()
        if role == "admin":
            data = client.post("/api/v1/auth/sign-in", json={
                "email": email, "password": "test-password",
            }).json()["data"]
        result[role] = {
            "id": user_id,
            "headers": {"Authorization": f"Bearer {data['access_token']}"},
        }
    return result


@pytest.mark.parametrize("role,expected", [(None, 401), ("customer", 403)])
def test_dashboard_requires_admin_permission(client, users, role, expected):
    headers = users[role]["headers"] if role else {}
    assert client.get(URL, headers=headers).status_code == expected


def test_dashboard_handles_empty_database(client, users):
    response = client.get(URL, headers=users["admin"]["headers"])
    assert response.status_code == 200, response.text
    data = response.json()["data"]
    assert data["active_products"] == 0
    assert data["total_orders"] == 0
    assert data["paid_orders"] == 0
    assert data["revenue_minor"] == 0
    assert data["inventory_summary"] == {
        "total_skus": 0,
        "total_available": 0,
        "healthy_skus": 0,
        "low_stock_skus": 0,
        "out_of_stock_skus": 0,
    }
    assert data["low_stock_items"] == []
    assert data["recent_orders"] == []


def test_dashboard_aggregates_paid_revenue_orders_and_low_stock(client, users):
    now = datetime.now(timezone.utc)
    with db.session() as session:
        category = Category(name="Xe đua", slug="xe-dua")
        session.add(category)
        session.flush()

        product = Product(
            category_id=category.id, name="Tempo Road", slug="tempo-road", product_type="bicycle", is_active=True
        )
        session.add(product)
        session.flush()

        v1 = ProductVariant(
            product_id=product.id, sku="ROAD-M", size="M", color="Đen", unit_price_minor=12000000, is_active=True
        )
        v2 = ProductVariant(
            product_id=product.id, sku="ROAD-L", size="L", color="Trắng", unit_price_minor=12000000, is_active=True
        )
        session.add_all([v1, v2])
        session.flush()

        session.add_all([
            Inventory(variant_id=v1.id, on_hand=2, reserved=1),  # available 1
            Inventory(variant_id=v2.id, on_hand=8, reserved=0),  # available 8
        ])

        paid_order = Order(
            user_id=users["customer"]["id"], order_code="CG-2026-001", checkout_key="key-1",
            checkout_fingerprint="fp-1", status="PAID", payment_status="PAID",
            created_at=now - timedelta(minutes=10), recipient_name="Nguyễn Văn A",
            recipient_phone="0901234567", shipping_address_text="Đà Nẵng",
            delivery_method="standard", currency="VND",
            subtotal_minor=12000000, discount_minor=0, shipping_fee_minor=0, total_minor=12000000,
        )
        unpaid_order = Order(
            user_id=users["customer"]["id"], order_code="CG-2026-002", checkout_key="key-2",
            checkout_fingerprint="fp-2", status="PENDING_PAYMENT", payment_status="UNPAID",
            created_at=now, recipient_name="Nguyễn Văn B",
            recipient_phone="0909876543", shipping_address_text="Huế",
            delivery_method="standard", currency="VND",
            subtotal_minor=9000000, discount_minor=0, shipping_fee_minor=0, total_minor=9000000,
        )
        session.add_all([paid_order, unpaid_order])
        session.flush()
        session.add(OrderItem(
            order_id=paid_order.id, variant_id=v1.id, sku_at_purchase="ROAD-M",
            product_name_at_purchase="Tempo Road", size_at_purchase="M", color_at_purchase="Đen",
            unit_price_minor=12000000, quantity=1, line_subtotal_minor=12000000,
        ))
        session.commit()

    response = client.get(URL, headers=users["admin"]["headers"])
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["active_products"] == 1
    assert data["total_orders"] == 2
    assert data["paid_orders"] == 1
    assert data["revenue_minor"] == 12000000
    assert data["inventory_summary"]["total_skus"] == 2
    assert data["inventory_summary"]["total_available"] == 9
    assert data["inventory_summary"]["low_stock_skus"] == 1
    assert [item["sku"] for item in data["low_stock_items"]] == ["ROAD-M"]
    assert [order["order_code"] for order in data["recent_orders"]] == ["CG-2026-002", "CG-2026-001"]
