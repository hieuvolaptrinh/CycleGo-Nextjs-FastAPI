from datetime import datetime, timedelta, timezone
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest
from sqlalchemy import select

from app.core.config import configs

from app.main import db
from app.model.cart import Cart
from app.model.cart_item import CartItem
from app.model.category import Category
from app.model.inventory import Inventory
from app.model.inventory_reservation import InventoryReservation
from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.product import Product
from app.model.product_variant import ProductVariant
from app.model.user_address import UserAddress


@pytest.fixture(autouse=True)
def auth_settings(monkeypatch, mail_outbox):
    monkeypatch.setattr(configs, "SECRET_KEY", "checkout-email-test-key")
    monkeypatch.setattr(configs, "SHIPPING_STANDARD_FEE_MINOR", 60_000)


def register(client, email: str, mail_outbox) -> dict:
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


def seed_checkout(client, mail_outbox, *, on_hand: int = 3) -> dict:
    buyer = register(client, "checkout-buyer@example.com", mail_outbox)
    buyer_id = buyer["user_info"]["id"]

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
            unit_price_minor=1_500_000,
        )
        session.add(variant)
        session.flush()
        session.add(Inventory(variant_id=variant.id, on_hand=on_hand))

        cart = Cart(user_id=buyer_id, status="active")
        session.add(cart)
        session.flush()
        session.add(CartItem(cart_id=cart.id, variant_id=variant.id, quantity=2))

        address = UserAddress(
            user_id=buyer_id,
            recipient_name="Nguyen Van A",
            recipient_phone="0900000000",
            address_text="1 Nguyen Hue, Quan 1, Ho Chi Minh City",
            is_default=True,
        )
        session.add(address)
        session.commit()
        return {
            "address_id": address.id,
            "buyer_id": buyer_id,
            "headers": {"Authorization": f"Bearer {buyer['access_token']}"},
            "variant_id": variant.id,
        }


def checkout(client, seed: dict, checkout_key: str = "checkout-key-1"):
    return client.post(
        "/api/v1/orders",
        headers=seed["headers"],
        json={"checkout_key": checkout_key, "address_id": seed["address_id"]},
    )


def test_checkout_creates_server_priced_order_and_inventory_hold(client, mail_outbox):
    seed = seed_checkout(client, mail_outbox)

    response = checkout(client, seed)

    assert response.status_code == 200
    order_data = response.json()["data"]
    assert order_data["status"] == "PENDING_PAYMENT"
    assert order_data["subtotal_minor"] == 3_000_000
    assert order_data["discount_minor"] == 0
    assert order_data["shipping_fee_minor"] == 60_000
    assert order_data["total_minor"] == 3_060_000
    assert order_data["expires_at"]
    assert order_data["items"] == [
        {
            "variant_id": seed["variant_id"],
            "sku_at_purchase": "TRAIL-X1-M-BLK",
            "product_name_at_purchase": "Trail X1",
            "size_at_purchase": "M",
            "color_at_purchase": "Black",
            "options_at_purchase": {"Size": "M", "Màu sắc": "Black"},
            "color_hex_at_purchase": None,
            "unit_price_minor": 1_500_000,
            "quantity": 2,
            "line_subtotal_minor": 3_000_000,
        }
    ]

    with db.session() as session:
        order = session.scalar(select(Order).where(Order.order_code == order_data["order_code"]))
        assert order is not None
        assert order.user_id == seed["buyer_id"]
        assert order.recipient_name == "Nguyen Van A"
        assert session.scalar(select(OrderItem).where(OrderItem.order_id == order.id)).quantity == 2
        hold = session.scalar(
            select(InventoryReservation).where(InventoryReservation.order_id == order.id)
        )
        assert hold is not None
        assert hold.status == "held"
        assert hold.quantity == 2
        assert session.get(Inventory, seed["variant_id"]).reserved == 2


def test_checkout_retry_reuses_order_but_changed_cart_conflicts(client, mail_outbox):
    seed = seed_checkout(client, mail_outbox)
    first = checkout(client, seed, "retry-key")
    retry = checkout(client, seed, "retry-key")

    assert first.status_code == retry.status_code == 200
    assert retry.json()["data"]["order_code"] == first.json()["data"]["order_code"]

    with db.session() as session:
        cart_item = session.scalar(select(CartItem))
        cart_item.quantity = 1
        session.commit()

    conflict = checkout(client, seed, "retry-key")
    assert conflict.status_code == 409
    assert conflict.json()["message"] == "checkout_key_reused"

    with db.session() as session:
        assert len(session.scalars(select(Order)).all()) == 1
        assert len(session.scalars(select(InventoryReservation)).all()) == 1
        assert session.get(Inventory, seed["variant_id"]).reserved == 2


def test_checkout_retry_with_an_expired_hold_returns_a_conflict(client, mail_outbox):
    seed = seed_checkout(client, mail_outbox)
    assert checkout(client, seed, "expired-retry").status_code == 200

    with db.session() as session:
        hold = session.scalar(select(InventoryReservation))
        hold.expires_at = datetime.now(timezone.utc) - timedelta(seconds=1)
        session.commit()

    response = checkout(client, seed, "expired-retry")
    assert response.status_code == 409
    assert response.json()["message"] == "This order already has a different or closed reservation"
    with db.session() as session:
        assert len(session.scalars(select(Order)).all()) == 1


def test_checkout_stock_shortage_rolls_back_everything(client, mail_outbox):
    seed = seed_checkout(client, mail_outbox, on_hand=1)

    response = checkout(client, seed)

    assert response.status_code == 409
    assert response.json()["message"] == "insufficient_stock"
    assert response.json()["errors"] == [
        {"variant_id": seed["variant_id"], "requested": 2, "available": 1}
    ]
    with db.session() as session:
        assert session.scalars(select(Order)).all() == []
        assert session.scalars(select(OrderItem)).all() == []
        assert session.scalars(select(InventoryReservation)).all() == []
        assert session.get(Inventory, seed["variant_id"]).reserved == 0


def test_checkout_shortage_can_be_fixed_through_cart_api(client, mail_outbox):
    seed = seed_checkout(client, mail_outbox, on_hand=1)
    response = checkout(client, seed, "fix-shortage")
    assert response.status_code == 409
    cart = client.get("/api/v1/cart", headers=seed["headers"]).json()["data"]
    item = cart["items"][0]
    assert item["variant_id"] == seed["variant_id"]
    assert item["quantity"] == 2
    assert item["available_quantity"] == 1
    updated = client.patch(
        f"/api/v1/cart/items/{item['id']}", headers=seed["headers"],
        json={"quantity": 1},
    )
    assert updated.status_code == 200
    response = checkout(client, seed, "fix-shortage")
    assert response.status_code == 200
    assert response.json()["data"]["items"][0]["quantity"] == 1
    with db.session() as session:
        assert len(session.scalars(select(Order)).all()) == 1
        assert session.get(Inventory, seed["variant_id"]).reserved == 1


def test_checkout_shortage_does_not_hold_other_cart_items(client, mail_outbox):
    seed = seed_checkout(client, mail_outbox, on_hand=1)
    with db.session() as session:
        original = session.get(ProductVariant, seed["variant_id"])
        extra = ProductVariant(
            product_id=original.product_id, sku="TRAIL-X1-S-BLUE", size="S",
            color="Blue", unit_price_minor=1_500_000,
        )
        session.add(extra)
        session.flush()
        extra_id = extra.id
        session.add(Inventory(variant_id=extra_id, on_hand=3))
        cart = session.scalar(select(Cart).where(Cart.user_id == seed["buyer_id"]))
        session.add(CartItem(cart_id=cart.id, variant_id=extra_id, quantity=1))
        session.commit()
    response = checkout(client, seed)
    assert response.status_code == 409
    assert response.json()["errors"] == [
        {"variant_id": seed["variant_id"], "requested": 2, "available": 1}
    ]
    with db.session() as session:
        assert session.scalars(select(Order)).all() == []
        assert session.scalars(select(OrderItem)).all() == []
        assert session.scalars(select(InventoryReservation)).all() == []
        assert session.get(Inventory, extra_id).reserved == 0
        assert session.get(Inventory, seed["variant_id"]).reserved == 0


def test_two_buyers_checkout_the_last_unit(client, mail_outbox):
    first = seed_checkout(client, mail_outbox, on_hand=1)
    second_user = register(client, "second-checkout@example.com", mail_outbox)
    with db.session() as session:
        first_item = session.scalar(select(CartItem))
        first_item.quantity = 1
        second_cart = Cart(user_id=second_user["user_info"]["id"], status="active")
        session.add(second_cart)
        session.flush()
        session.add(CartItem(cart_id=second_cart.id, variant_id=first["variant_id"], quantity=1))
        address = UserAddress(
            user_id=second_user["user_info"]["id"], recipient_name="Second buyer",
            recipient_phone="0900000001", address_text="2 Nguyen Hue",
        )
        session.add(address)
        session.flush()
        second = {"address_id": address.id, "headers": {
            "Authorization": f"Bearer {second_user['access_token']}"
        }}
        session.commit()
    barrier = Barrier(2)

    def buy(seed):
        barrier.wait(timeout=10)
        return checkout(client, seed)

    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(buy, [first, second]))
    assert sorted(response.status_code for response in responses) == [200, 409]
    failure = next(response for response in responses if response.status_code == 409)
    assert failure.json()["errors"] == [
        {"variant_id": first["variant_id"], "requested": 1, "available": 0}
    ]
    with db.session() as session:
        assert len(session.scalars(select(Order)).all()) == 1
        assert len(session.scalars(select(InventoryReservation)).all()) == 1
        stock = session.get(Inventory, first["variant_id"])
        assert (stock.on_hand, stock.reserved) == (1, 1)


def test_checkout_rejects_client_supplied_totals(client, mail_outbox):
    seed = seed_checkout(client, mail_outbox)

    response = client.post(
        "/api/v1/orders",
        headers=seed["headers"],
        json={
            "checkout_key": "forged-total",
            "address_id": seed["address_id"],
            "total_minor": 1,
        },
    )

    assert response.status_code == 422
    with db.session() as session:
        assert session.scalars(select(Order)).all() == []
        assert session.get(Inventory, seed["variant_id"]).reserved == 0


def test_checkout_requires_authentication_and_owned_address(client, mail_outbox):
    seed = seed_checkout(client, mail_outbox)
    assert client.post(
        "/api/v1/orders",
        json={"checkout_key": "anonymous", "address_id": seed["address_id"]},
    ).status_code == 401

    other = register(client, "another-buyer@example.com", mail_outbox)
    with db.session() as session:
        other_address = UserAddress(
            user_id=other["user_info"]["id"],
            recipient_name="Other Buyer",
            recipient_phone="0900000001",
            address_text="2 Nguyen Hue, Ho Chi Minh City",
        )
        session.add(other_address)
        session.flush()
        other_address_id = other_address.id
        session.commit()

    response = client.post(
        "/api/v1/orders",
        headers=seed["headers"],
        json={"checkout_key": "other-address", "address_id": other_address_id},
    )
    assert response.status_code == 404
    with db.session() as session:
        assert session.scalars(select(Order)).all() == []
