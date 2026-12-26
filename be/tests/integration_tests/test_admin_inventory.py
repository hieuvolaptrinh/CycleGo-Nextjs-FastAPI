from datetime import datetime, timezone

import pytest
from sqlalchemy import select

from app.core.config import configs
from app.main import db
from app.model.category import Category
from app.model.inventory import Inventory
from app.model.inventory_reservation import InventoryReservation
from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.product import Product
from app.model.product_variant import ProductVariant
from app.model.user import User
from app.model.user_address import UserAddress
from app.services.inventory_service import InventoryService


@pytest.fixture(autouse=True)
def auth_key(monkeypatch, mail_outbox):
    monkeypatch.setattr(configs, "SECRET_KEY", "admin-inventory-test-secret")


def _register(client, email: str, mail_outbox, *, role: str = "customer"):
    response = client.post(
        "/api/v1/auth/sign-up",
        data={"email": email, "password": "test-password", "phone_number": "0123456789"},
    )
    assert response.status_code == 201
    verified = client.post(
        "/api/v1/auth/verify-email",
        json={"email": email, "code": mail_outbox[-1]["code"]},
    )
    assert verified.status_code == 200
    payload = verified.json()["data"]
    user_id = payload["user_info"]["id"]
    with db.session() as session:
        user = session.get(User, user_id)
        user.role = role
        session.commit()
    if role == "admin":
        payload = client.post("/api/v1/auth/sign-in", json={"email": email, "password": "test-password"}).json()["data"]
    return {
        "id": user_id,
        "headers": {"Authorization": f"Bearer {payload['access_token']}"},
    }


@pytest.fixture
def inventory_seed(client, mail_outbox):
    admin = _register(client, "admin@example.com", mail_outbox, role="admin")
    customer = _register(client, "customer@example.com", mail_outbox, role="customer")

    with db.session() as session:
        category = Category(name="Xe địa hình", slug="xe-dia-hinh")
        session.add(category)
        session.flush()

        product = Product(
            category_id=category.id,
            name="Demo X1",
            slug="demo-x1",
            product_type="bicycle",
            is_active=True,
        )
        other_product = Product(
            category_id=category.id,
            name="Demo Helmet",
            slug="demo-helmet",
            product_type="accessory",
            is_active=True,
        )
        session.add_all([product, other_product])
        session.flush()

        variant = ProductVariant(
            product_id=product.id,
            sku="DEMO-X1-M-BLK",
            size="M",
            color="Black",
            unit_price_minor=4_500_000,
            is_active=True,
        )
        other_variant = ProductVariant(
            product_id=other_product.id,
            sku="DEMO-HELMET-STD",
            size=None,
            color="Matte Black",
            unit_price_minor=350_000,
            is_active=True,
        )
        session.add_all([variant, other_variant])
        session.flush()

        session.add_all(
            [
                Inventory(variant_id=variant.id, on_hand=1, reserved=0),
                Inventory(variant_id=other_variant.id, on_hand=3, reserved=0),
            ]
        )

        address = UserAddress(
            user_id=customer["id"],
            recipient_name="Nguyen Van A",
            recipient_phone="0901234567",
            address_text="12 Le Loi, Quan 1, TP HCM",
            is_default=True,
        )
        session.add(address)
        session.commit()

        return {
            "admin": admin,
            "customer": customer,
            "product_id": product.id,
            "product_slug": product.slug,
            "other_product_id": other_product.id,
            "variant_id": variant.id,
            "sku": variant.sku,
            "other_variant_id": other_variant.id,
            "address_id": address.id,
        }


def _create_pending_order(user_id: int, variant_id: int, sku: str, quantity: int, code: str) -> int:
    with db.session() as session, session.begin():
        order = Order(
            user_id=user_id,
            order_code=code,
            checkout_key=f"key-{code}",
            checkout_fingerprint=f"fp-{code}",
            status="PENDING_PAYMENT",
            payment_status="UNPAID",
            created_at=datetime(2026, 12, 23, 12, 0, tzinfo=timezone.utc),
            recipient_name="Nguyen Van A",
            recipient_phone="0901234567",
            shipping_address_text="12 Le Loi, Quan 1, TP HCM",
            currency="VND",
            subtotal_minor=4_500_000 * quantity,
            discount_minor=0,
            shipping_fee_minor=0,
            total_minor=4_500_000 * quantity,
        )
        session.add(order)
        session.flush()
        session.add(
            OrderItem(
                order_id=order.id,
                variant_id=variant_id,
                sku_at_purchase=sku,
                product_name_at_purchase="Demo X1",
                size_at_purchase="M",
                color_at_purchase="Black",
                unit_price_minor=4_500_000,
                quantity=quantity,
            )
        )
        session.flush()
        return order.id


# AC-1: Thêm biến thể size L -> GET /api/v1/products/{slug} trả SKU mới với tồn đúng;
# sửa biến thể & xóa mềm biến thể đã có trong đơn / xóa cứng biến thể chưa có tham chiếu.
def test_admin_variant_crud_and_soft_delete_reflects_in_storefront(
    client, inventory_seed, monkeypatch
):
    audit = []
    monkeypatch.setattr(
        "app.services.admin_inventory_service.log_admin_change",
        lambda *args: audit.append(args),
    )
    headers = inventory_seed["admin"]["headers"]
    product_id = inventory_seed["product_id"]

    created_resp = client.post(
        f"/api/v1/admin/products/{product_id}/variants",
        headers=headers,
        json={
            "sku": "DEMO-X1-L-RED",
            "size": "L",
            "color": "Red",
            "unit_price_minor": 4_750_000,
            "on_hand": 4,
        },
    )
    assert created_resp.status_code == 200, created_resp.text
    created = created_resp.json()["data"]
    assert created["sku"] == "DEMO-X1-L-RED"
    assert created["size"] == "L"
    assert created["color"] == "Red"
    assert created["unit_price_minor"] == 4_750_000
    assert created["on_hand"] == 4
    assert created["reserved"] == 0
    assert created["available_quantity"] == 4
    assert created["has_orders"] is False

    # Storefront GET /api/v1/products/{slug} immediately returns the new SKU with exact stock.
    public_resp = client.get(f"/api/v1/products/{inventory_seed['product_slug']}")
    assert public_resp.status_code == 200
    public_variants = {v["sku"]: v for v in public_resp.json()["data"]["variants"]}
    assert "DEMO-X1-L-RED" in public_variants
    assert public_variants["DEMO-X1-L-RED"]["size"] == "L"
    assert public_variants["DEMO-X1-L-RED"]["available_quantity"] == 4
    assert public_variants["DEMO-X1-L-RED"]["unit_price_minor"] == 4_750_000

    # Duplicate SKU or duplicate (size, color) on same product -> 409.
    dup_resp = client.post(
        f"/api/v1/admin/products/{product_id}/variants",
        headers=headers,
        json={
            "sku": "DEMO-X1-L-RED-DUP",
            "size": "l",
            "color": "red",
            "unit_price_minor": 4_750_000,
        },
    )
    assert dup_resp.status_code == 409

    # PATCH updates color and price.
    patched_resp = client.patch(
        f"/api/v1/admin/products/{product_id}/variants/{created['id']}",
        headers=headers,
        json={"color": "Crimson", "unit_price_minor": 4_900_000},
    )
    assert patched_resp.status_code == 200
    assert patched_resp.json()["data"]["color"] == "Crimson"
    assert patched_resp.json()["data"]["unit_price_minor"] == 4_900_000

    # List admin variants returns both existing and newly created variants.
    listed = client.get(f"/api/v1/admin/products/{product_id}/variants", headers=headers)
    assert listed.status_code == 200
    assert [v["sku"] for v in listed.json()["data"]] == ["DEMO-X1-M-BLK", "DEMO-X1-L-RED"]

    # Deleting an unreferenced variant hard-deletes it.
    hard_del = client.delete(
        f"/api/v1/admin/products/{product_id}/variants/{created['id']}",
        headers=headers,
    )
    assert hard_del.status_code == 200
    assert hard_del.json()["data"] == {
        "id": created["id"],
        "product_id": product_id,
        "deleted": True,
        "soft_deleted": False,
        "is_active": False,
    }
    with db.session() as session:
        assert session.get(ProductVariant, created["id"]) is None
        assert session.get(Inventory, created["id"]) is None

    # Deleting a variant referenced in an order soft-deletes it (is_active=False).
    _create_pending_order(
        inventory_seed["customer"]["id"],
        inventory_seed["variant_id"],
        inventory_seed["sku"],
        1,
        "CG-2026-SOFT1",
    )
    soft_del = client.delete(
        f"/api/v1/admin/products/{product_id}/variants/{inventory_seed['variant_id']}",
        headers=headers,
    )
    assert soft_del.status_code == 200
    assert soft_del.json()["data"] == {
        "id": inventory_seed["variant_id"],
        "product_id": product_id,
        "deleted": False,
        "soft_deleted": True,
        "is_active": False,
    }
    with db.session() as session:
        stored = session.get(ProductVariant, inventory_seed["variant_id"])
        assert stored is not None
        assert stored.is_active is False

    assert [entry[:3] for entry in audit] == [
        (inventory_seed["admin"]["id"], "create", "variant"),
        (inventory_seed["admin"]["id"], "update", "variant"),
        (inventory_seed["admin"]["id"], "delete", "variant"),
        (inventory_seed["admin"]["id"], "delete", "variant"),
    ]


# AC-2: Sửa on_hand của DEMO-X1-M-BLK 1 -> 5 -> available_quantity tăng 4;
# cửa hàng cho thêm 5 chiếc vào giỏ và checkout giữ được 5 chiếc.
def test_update_inventory_increases_availability_and_allows_cart_and_checkout(
    client, inventory_seed, monkeypatch
):
    audit = []
    monkeypatch.setattr(
        "app.services.admin_inventory_service.log_admin_change",
        lambda *args: audit.append(args),
    )
    admin_headers = inventory_seed["admin"]["headers"]
    customer_headers = inventory_seed["customer"]["headers"]

    updated = client.patch(
        f"/api/v1/admin/inventory/{inventory_seed['sku']}",
        headers=admin_headers,
        json={"on_hand": 5},
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["data"] == {
        "variant_id": inventory_seed["variant_id"],
        "product_id": inventory_seed["product_id"],
        "sku": "DEMO-X1-M-BLK",
        "on_hand": 5,
        "reserved": 0,
        "available_quantity": 5,
    }
    assert audit == [(inventory_seed["admin"]["id"], "update", "inventory", inventory_seed["variant_id"])]

    public_resp = client.get(f"/api/v1/products/{inventory_seed['product_slug']}")
    assert public_resp.status_code == 200
    assert public_resp.json()["data"]["variants"][0]["available_quantity"] == 5

    cart_resp = client.post(
        "/api/v1/cart/items",
        headers=customer_headers,
        json={"variant_id": inventory_seed["variant_id"], "quantity": 5},
    )
    assert cart_resp.status_code == 201
    cart_item = cart_resp.json()["data"]["items"][0]
    assert cart_item["quantity"] == 5
    assert cart_item["available_quantity"] == 5

    order_resp = client.post(
        "/api/v1/orders",
        headers=customer_headers,
        json={"checkout_key": "ac2-order-5-units", "address_id": inventory_seed["address_id"]},
    )
    assert order_resp.status_code == 200, order_resp.text
    with db.session() as session:
        inv = session.get(Inventory, inventory_seed["variant_id"])
        assert (inv.on_hand, inv.reserved) == (5, 5)


# AC-3: Nhập tồn âm -> 422; on_hand < reserved -> 409 kèm lý do, không ghi vào DB.
def test_inventory_rejects_negative_and_below_reserved_without_writing(client, inventory_seed):
    admin_headers = inventory_seed["admin"]["headers"]

    # Raise stock to 3, then reserve 2 units through InventoryService.
    assert (
        client.patch(
            f"/api/v1/admin/inventory/{inventory_seed['sku']}",
            headers=admin_headers,
            json={"on_hand": 3},
        ).status_code
        == 200
    )
    order_id = _create_pending_order(
        inventory_seed["customer"]["id"],
        inventory_seed["variant_id"],
        inventory_seed["sku"],
        2,
        "CG-2026-RES1",
    )
    with db.session() as session, session.begin():
        InventoryService(session).reserve(order_id)

    neg_resp = client.patch(
        f"/api/v1/admin/inventory/{inventory_seed['sku']}",
        headers=admin_headers,
        json={"on_hand": -1},
    )
    assert neg_resp.status_code == 422

    below_reserved = client.patch(
        f"/api/v1/admin/inventory/{inventory_seed['sku']}",
        headers=admin_headers,
        json={"on_hand": 1},
    )
    assert below_reserved.status_code == 409
    assert "reserved" in below_reserved.json()["message"].lower()

    with db.session() as session:
        inv = session.get(Inventory, inventory_seed["variant_id"])
        assert (inv.on_hand, inv.reserved) == (3, 2)


# AC-4: customer -> 403, chưa đăng nhập -> 401, SKU/product/variant lạ -> 404.
def test_variant_and_inventory_endpoints_enforce_auth_roles_and_not_found(client, inventory_seed):
    admin_headers = inventory_seed["admin"]["headers"]
    customer_headers = inventory_seed["customer"]["headers"]
    pid = inventory_seed["product_id"]
    vid = inventory_seed["variant_id"]
    sku = inventory_seed["sku"]

    # Unauthenticated -> 401
    assert client.get(f"/api/v1/admin/products/{pid}/variants").status_code == 401
    assert (
        client.post(f"/api/v1/admin/products/{pid}/variants", json={"unit_price_minor": 1000}).status_code
        == 401
    )
    assert (
        client.patch(f"/api/v1/admin/products/{pid}/variants/{vid}", json={"unit_price_minor": 1000}).status_code
        == 401
    )
    assert client.delete(f"/api/v1/admin/products/{pid}/variants/{vid}").status_code == 401
    assert client.patch(f"/api/v1/admin/inventory/{sku}", json={"on_hand": 2}).status_code == 401

    # Customer -> 403
    assert client.get(f"/api/v1/admin/products/{pid}/variants", headers=customer_headers).status_code == 403
    assert (
        client.post(
            f"/api/v1/admin/products/{pid}/variants",
            headers=customer_headers,
            json={"unit_price_minor": 1000},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/v1/admin/products/{pid}/variants/{vid}",
            headers=customer_headers,
            json={"unit_price_minor": 1000},
        ).status_code
        == 403
    )
    assert (
        client.delete(f"/api/v1/admin/products/{pid}/variants/{vid}", headers=customer_headers).status_code
        == 403
    )
    assert (
        client.patch(f"/api/v1/admin/inventory/{sku}", headers=customer_headers, json={"on_hand": 2}).status_code
        == 403
    )

    # Not found -> 404
    assert client.patch("/api/v1/admin/inventory/UNKNOWN-SKU", headers=admin_headers, json={"on_hand": 2}).status_code == 404
    assert client.get("/api/v1/admin/products/999999/variants", headers=admin_headers).status_code == 404
    assert (
        client.post(
            "/api/v1/admin/products/999999/variants",
            headers=admin_headers,
            json={"unit_price_minor": 1000},
        ).status_code
        == 404
    )
    # Variant belonging to another product -> 404
    assert (
        client.patch(
            f"/api/v1/admin/products/{pid}/variants/{inventory_seed['other_variant_id']}",
            headers=admin_headers,
            json={"unit_price_minor": 1000},
        ).status_code
        == 404
    )


# AC-5: Sửa on_hand không đụng reserved; chốt tồn (INV-2 capture) vẫn chạy đúng sau khi sửa tồn.
def test_inventory_update_preserves_reserved_and_webhook_capture_succeeds(client, inventory_seed):
    admin_headers = inventory_seed["admin"]["headers"]

    # Set initial on_hand=3 and reserve 2 units for a pending order.
    assert (
        client.patch(
            f"/api/v1/admin/inventory/{inventory_seed['sku']}",
            headers=admin_headers,
            json={"on_hand": 3},
        ).status_code
        == 200
    )
    order_id = _create_pending_order(
        inventory_seed["customer"]["id"],
        inventory_seed["variant_id"],
        inventory_seed["sku"],
        2,
        "CG-2026-CAP1",
    )
    with db.session() as session, session.begin():
        InventoryService(session).reserve(order_id)

    # Admin updates on_hand 3 -> 6 while hold is active.
    patched = client.patch(
        f"/api/v1/admin/inventory/{inventory_seed['sku']}",
        headers=admin_headers,
        json={"on_hand": 6},
    )
    assert patched.status_code == 200
    assert patched.json()["data"] == {
        "variant_id": inventory_seed["variant_id"],
        "product_id": inventory_seed["product_id"],
        "sku": inventory_seed["sku"],
        "on_hand": 6,
        "reserved": 2,
        "available_quantity": 4,
    }

    # Payment webhook settles the order by capturing the hold.
    with db.session() as session, session.begin():
        assert InventoryService(session).capture(order_id) is True

    with db.session() as session:
        inv = session.get(Inventory, inventory_seed["variant_id"])
        assert (inv.on_hand, inv.reserved) == (4, 0)
        states = list(
            session.scalars(
                select(InventoryReservation.status).where(
                    InventoryReservation.order_id == order_id
                )
            )
        )
        assert states == ["captured"]
