from datetime import datetime, timezone

import pytest
from sqlalchemy import select

from app.core.config import configs
from app.main import db
from app.model.category import Category
from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.payment import Payment
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant


@pytest.fixture(autouse=True)
def auth_key(monkeypatch, mail_outbox):
    monkeypatch.setattr(configs, "SECRET_KEY", "order-read-test-secret")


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


def make_order(
    *,
    user_id: int,
    order_code: str,
    checkout_key: str,
    status: str,
    created_at: datetime,
) -> Order:
    return Order(
        user_id=user_id,
        order_code=order_code,
        checkout_key=checkout_key,
        checkout_fingerprint=f"fingerprint-{checkout_key}",
        status=status,
        created_at=created_at,
        recipient_name="Nguyen Van A",
        recipient_phone="0900000000",
        shipping_address_text="1 Nguyen Hue, Quan 1, Ho Chi Minh City",
        currency="VND",
        subtotal_minor=200_000,
        discount_minor=10_000,
        shipping_fee_minor=20_000,
        total_minor=210_000,
    )


@pytest.fixture
def order_read_seed(client, mail_outbox):
    buyer = register(client, "buyer@example.com", mail_outbox)
    other_buyer = register(client, "other@example.com", mail_outbox)
    buyer_id = buyer["user_info"]["id"]
    other_buyer_id = other_buyer["user_info"]["id"]

    with db.session() as session:
        category = Category(name="Bikes", slug="bikes")
        session.add(category)
        session.flush()
        product = Product(
            category_id=category.id,
            name="Trail X1",
            slug="trail-x1",
            product_type="bicycle",
        )
        session.add(product)
        session.flush()
        variant = ProductVariant(
            product_id=product.id,
            sku="TRAIL-X1-M-BLK",
            size="M",
            color="Black",
            unit_price_minor=100_000,
        )
        session.add(variant)
        session.flush()

        session.add_all([
            ProductImage(product_id=product.id, url="/default.webp", sort_order=0),
            ProductImage(product_id=product.id, variant_id=variant.id, url="/trail-black.webp", sort_order=1),
        ])

        older_order = make_order(
            user_id=buyer_id,
            order_code="CG-20122026-OLDER1",
            checkout_key="older-order",
            status="PENDING_PAYMENT",
            created_at=datetime(2026, 12, 20, 8, tzinfo=timezone.utc),
        )
        latest_order = make_order(
            user_id=buyer_id,
            order_code="CG-20122026-LATEST",
            checkout_key="latest-order",
            status="PAID",
            created_at=datetime(2026, 12, 20, 9, tzinfo=timezone.utc),
        )
        other_order = make_order(
            user_id=other_buyer_id,
            order_code="CG-20122026-PRIVATE",
            checkout_key="private-order",
            status="PAID",
            created_at=datetime(2026, 12, 20, 10, tzinfo=timezone.utc),
        )
        session.add_all([older_order, latest_order, other_order])
        session.flush()
        session.add_all(
            [
                OrderItem(
                    order_id=latest_order.id,
                    variant_id=variant.id,
                    sku_at_purchase="TRAIL-X1-M-BLK",
                    product_name_at_purchase="Trail X1",
                    size_at_purchase="M",
                    color_at_purchase="Black",
                    unit_price_minor=100_000,
                    quantity=2,
                ),
                Payment(
                    order_id=latest_order.id,
                    method="stripe",
                    external_session_id="cs_latest",
                    status="PAID",
                    amount_minor=210_000,
                    currency="VND",
                ),
                Payment(
                    order_id=other_order.id,
                    method="stripe",
                    external_session_id="cs_private",
                    status="PAID",
                    amount_minor=210_000,
                    currency="VND",
                ),
            ]
        )
        session.commit()

    return {
        "headers": {"Authorization": f"Bearer {buyer['access_token']}"},
        "other_order_code": "CG-20122026-PRIVATE",
        "latest_order_code": "CG-20122026-LATEST",
    }


def data(response):
    return response.json()["data"]


def test_list_orders_is_paginated_and_scoped_to_current_user(client, order_read_seed):
    response = client.get("/api/v1/orders?page=1&page_size=1", headers=order_read_seed["headers"])

    assert response.status_code == 200
    page = data(response)
    assert page["page"] == 1
    assert page["page_size"] == 1
    assert page["total"] == 2
    assert len(page["items"]) == 1
    item = page["items"][0]
    assert item["order_code"] == "CG-20122026-LATEST"
    assert item["status"] == "PAID"
    assert item["payment_status"] == "PAID"
    assert item["created_at"].startswith("2026-12-20T09:00:00")
    assert item["completed_at"] is None
    assert item["currency"] == "VND"
    assert item["total_minor"] == 210_000
    assert item["item_count"] == 1

    second_page = client.get("/api/v1/orders?page=2&page_size=1", headers=order_read_seed["headers"])
    assert data(second_page)["items"][0]["order_code"] == "CG-20122026-OLDER1"
    assert data(second_page)["items"][0]["payment_status"] is None


def test_order_detail_returns_snapshot_and_payment_status(client, order_read_seed):
    response = client.get(
        f"/api/v1/orders/{order_read_seed['latest_order_code']}",
        headers=order_read_seed["headers"],
    )

    assert response.status_code == 200
    order = data(response)
    assert order["order_code"] == "CG-20122026-LATEST"
    assert order["payment_status"] == "PAID"
    assert order["shipping_address_text"] == "1 Nguyen Hue, Quan 1, Ho Chi Minh City"
    assert order["subtotal_minor"] == 200_000
    assert order["discount_minor"] == 10_000
    assert order["shipping_fee_minor"] == 20_000
    assert order["total_minor"] == 210_000
    assert order["server_time"]
    assert order["items"] == [
        {
            "product_slug": "trail-x1",
            "image_url": "/trail-black.webp",
            "variant_id": 1,
            "sku_at_purchase": "TRAIL-X1-M-BLK",
            "product_name_at_purchase": "Trail X1",
            "size_at_purchase": "M",
            "color_at_purchase": "Black",
            "options_at_purchase": {},
            "color_hex_at_purchase": None,
            "unit_price_minor": 100_000,
            "quantity": 2,
            "line_subtotal_minor": 200_000,
        }
    ]


def test_other_users_order_is_hidden_and_guest_is_rejected(client, order_read_seed):
    other_users_order = client.get(
        f"/api/v1/orders/{order_read_seed['other_order_code']}",
        headers=order_read_seed["headers"],
    )
    missing_credentials = client.get("/api/v1/orders")

    assert other_users_order.status_code == 404
    assert missing_credentials.status_code == 401


def test_missing_order_is_not_found(client, order_read_seed):
    response = client.get(
        "/api/v1/orders/CG-20122026-MISSING",
        headers=order_read_seed["headers"],
    )

    assert response.status_code == 404
