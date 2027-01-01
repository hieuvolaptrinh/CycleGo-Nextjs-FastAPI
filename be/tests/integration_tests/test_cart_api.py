import pytest

from app.core.config import configs
from app.main import db
from app.model.category import Category
from app.model.inventory import Inventory
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant


@pytest.fixture
def cart_seed(client, monkeypatch, mail_outbox):
    monkeypatch.setattr(configs, "SECRET_KEY", "cart-api-test-secret")
    tokens = []
    for email in ("cart-buyer@example.com", "other-buyer@example.com"):
        response = client.post(
            "/api/v1/auth/sign-up",
            data={"email": email, "password": "test-password", "phone_number": "0123456789"},
        )
        assert response.status_code == 201
        response = client.post(
            "/api/v1/auth/verify-email",
            json={"email": email, "code": mail_outbox[-1]["code"]},
        )
        assert response.status_code == 200
        tokens.append(response.json()["data"]["access_token"])
    with db.session() as session:
        category = Category(name="Bikes", slug="bikes")
        session.add(category)
        session.flush()

        bike = Product(
            category_id=category.id,
            name="Trail X1",
            slug="trail-x1",
            product_type="bicycle",
        )
        helmet = Product(
            category_id=category.id,
            name="CycleGo Helmet",
            slug="cyclego-helmet",
            product_type="accessory",
        )
        session.add_all([bike, helmet])
        session.flush()

        in_stock = ProductVariant(
            product_id=bike.id,
            sku="DEMO-X1-M-BLACK",
            size="M",
            color="Black",
            unit_price_minor=12_000_000,
        )
        accessory = ProductVariant(
            product_id=helmet.id,
            sku="DEMO-HELMET-ONE-BLACK",
            size="One size",
            color="Black",
            unit_price_minor=500_000,
        )
        sold_out = ProductVariant(
            product_id=bike.id,
            sku="DEMO-X1-L-RED",
            size="L",
            color="Red",
            unit_price_minor=12_000_000,
        )
        session.add_all([in_stock, accessory, sold_out])
        session.flush()
        session.add_all(
            [
                Inventory(variant_id=in_stock.id, on_hand=2, reserved=0),
                Inventory(variant_id=accessory.id, on_hand=10, reserved=2),
                Inventory(variant_id=sold_out.id, on_hand=0, reserved=0),
                ProductImage(product_id=bike.id, variant_id=in_stock.id, url="https://example.test/x1.jpg"),
            ]
        )
        in_stock_id, accessory_id, sold_out_id = (
            in_stock.id,
            accessory.id,
            sold_out.id,
        )
        session.commit()

    return {
        "headers": {"Authorization": f"Bearer {tokens[0]}"},
        "other_headers": {"Authorization": f"Bearer {tokens[1]}"},
        "in_stock_id": in_stock_id,
        "accessory_id": accessory_id,
        "sold_out_id": sold_out_id,
    }


def cart_data(response):
    return response.json()["data"]


def test_add_new_item_creates_row(client, cart_seed):
    response = client.post(
        "/api/v1/cart/items",
        headers=cart_seed["headers"],
        json={"variant_id": cart_seed["in_stock_id"], "quantity": 1},
    )

    assert response.status_code == 201
    cart = cart_data(response)
    assert cart["subtotal_minor"] == 12_000_000
    assert cart["items"] == [
        {
            "id": cart["items"][0]["id"],
            "variant_id": cart_seed["in_stock_id"],
            "sku": "DEMO-X1-M-BLACK",
            "product_name": "Trail X1",
            "size": "M",
            "color": "Black",
            "options": {"Size": "M", "Màu sắc": "Black"},
            "color_hex": None,
            "image_url": "https://example.test/x1.jpg",
            "unit_price_minor": 12_000_000,
            "available_quantity": 2,
            "quantity": 1,
            "line_subtotal_minor": 12_000_000,
        }
    ]


def test_same_sku_merges(client, cart_seed):
    payload = {"variant_id": cart_seed["in_stock_id"], "quantity": 1}
    client.post("/api/v1/cart/items", headers=cart_seed["headers"], json=payload)
    response = client.post(
        "/api/v1/cart/items",
        headers=cart_seed["headers"],
        json=payload,
    )

    assert response.status_code == 201
    cart = cart_data(response)
    assert len(cart["items"]) == 1
    assert cart["items"][0]["quantity"] == 2
    assert cart["items"][0]["available_quantity"] == 2
    assert cart["subtotal_minor"] == 24_000_000


def test_different_sku_splits(client, cart_seed):
    client.post(
        "/api/v1/cart/items",
        headers=cart_seed["headers"],
        json={"variant_id": cart_seed["in_stock_id"], "quantity": 1},
    )
    response = client.post(
        "/api/v1/cart/items",
        headers=cart_seed["headers"],
        json={"variant_id": cart_seed["accessory_id"], "quantity": 2},
    )

    assert response.status_code == 201
    cart = cart_data(response)
    assert {item["variant_id"] for item in cart["items"]} == {
        cart_seed["in_stock_id"],
        cart_seed["accessory_id"],
    }
    assert cart["subtotal_minor"] == 13_000_000


def test_patch_updates_subtotal(client, cart_seed):
    added = client.post(
        "/api/v1/cart/items",
        headers=cart_seed["headers"],
        json={"variant_id": cart_seed["in_stock_id"], "quantity": 1},
    )
    item_id = cart_data(added)["items"][0]["id"]

    response = client.patch(
        f"/api/v1/cart/items/{item_id}",
        headers=cart_seed["headers"],
        json={"quantity": 2},
    )

    assert response.status_code == 200
    cart = cart_data(response)
    assert cart["items"][0]["quantity"] == 2
    assert cart["subtotal_minor"] == 24_000_000


def test_delete_removes_row(client, cart_seed):
    added = client.post(
        "/api/v1/cart/items",
        headers=cart_seed["headers"],
        json={"variant_id": cart_seed["in_stock_id"], "quantity": 1},
    )
    item_id = cart_data(added)["items"][0]["id"]

    response = client.delete(
        f"/api/v1/cart/items/{item_id}", headers=cart_seed["headers"]
    )

    assert response.status_code == 204
    cart = client.get("/api/v1/cart", headers=cart_seed["headers"])
    assert cart.status_code == 200
    assert cart_data(cart)["items"] == []
    assert cart_data(cart)["subtotal_minor"] == 0


def test_over_stock_rejected_without_changing_cart(client, cart_seed):
    headers = cart_seed["headers"]
    url = "/api/v1/cart/items"
    payload = {"variant_id": cart_seed["in_stock_id"], "quantity": 1}
    assert client.post(url, headers=headers, json={**payload, "quantity": 3}).status_code == 409
    bike = cart_data(client.post(url, headers=headers, json=payload))
    item_id = bike["items"][0]["id"]
    with db.session() as session:
        stock = session.get(Inventory, cart_seed["in_stock_id"])
        stock.reserved = 1
        session.commit()
    helmet = {"variant_id": cart_seed["accessory_id"], "quantity": 1}
    original = cart_data(client.post(url, headers=headers, json=helmet))
    assert client.post(url, headers=headers, json=payload).status_code == 409
    assert client.patch(f"{url}/{item_id}", headers=headers, json={"quantity": 2}).status_code == 409
    assert cart_data(client.get("/api/v1/cart", headers=headers)) == original


def test_out_of_stock_rejected(client, cart_seed):
    response = client.post(
        "/api/v1/cart/items",
        headers=cart_seed["headers"],
        json={"variant_id": cart_seed["sold_out_id"], "quantity": 1},
    )

    assert response.status_code == 409
    cart = client.get("/api/v1/cart", headers=cart_seed["headers"])
    assert cart.status_code == 200
    assert cart_data(cart) == {"id": None, "items": [], "subtotal_minor": 0}


def test_requires_auth(client, cart_seed):
    assert client.get("/api/v1/cart").status_code == 401
    assert (
        client.post(
            "/api/v1/cart/items",
            json={"variant_id": cart_seed["in_stock_id"], "quantity": 1},
        ).status_code
        == 401
    )
