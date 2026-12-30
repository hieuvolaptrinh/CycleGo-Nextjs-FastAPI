import json
from io import BytesIO
from unittest.mock import Mock

import pytest
from PIL import Image
from sqlalchemy import func, select

from app.core.config import configs
from app.main import db
from app.model.bicycle_specs import BicycleSpecs
from app.model.brand import Brand
from app.model.category import Category
from app.model.inventory import Inventory
from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant
from app.model.user import User

URL = "/api/v1/admin/products"
BRANDS_URL = "/api/v1/admin/brands"


def test_multipart_product_photos(client, users, catalog_refs, monkeypatch):
    from app.api.v1.endpoints import admin_product

    storage = Mock()
    monkeypatch.setattr(admin_product, "catalog_client", lambda: storage)
    monkeypatch.setattr(configs, "CATALOG_PUBLIC_URL", "https://shop.test/api/v1/media")
    headers = users["admin"]["headers"]
    buf = BytesIO()
    Image.new("RGB", (16, 10), "orange").save(buf, "PNG")
    file = ("files", ("photo.png", buf.getvalue(), "image/png"))
    photos = URL + "/photos"
    assert client.post(photos, files=[file], headers=users["customer"]["headers"]).status_code == 403
    storage.put_object.assert_not_called()
    uploaded = client.post(photos, files=[file, file], headers=headers)
    assert uploaded.status_code == 200, uploaded.text
    keys = [call.args[1] for call in storage.put_object.call_args_list]
    assert len(keys) == 2
    assert uploaded.json()["data"] == [
        f"https://shop.test/api/v1/media/{configs.CATALOG_MINIO_BUCKET}/{key}" for key in keys
    ]
    storage.reset_mock()
    payload = _bike_payload(catalog_refs, image_order=[None, None])
    del payload["image_urls"]
    url = URL + "/with-images"
    data = {"payload": json.dumps(payload)}
    assert client.post(url, data=data, files=[file, file], headers=users["customer"]["headers"]).status_code == 403
    storage.put_object.assert_not_called()
    result = client.post(url, data=data, files=[file, file], headers=headers)
    assert result.status_code == 200, result.text
    product = result.json()["data"]
    first, second = product["image_urls"]
    assert first != second and first.startswith("https://shop.test/api/v1/media/")
    assert storage.put_object.call_count == 2
    assert storage.put_object.call_args.args[2].getvalue()[8:12] == b"WEBP"
    path = f"{URL}/{product['id']}/with-images"
    result = client.patch(path, data={"payload": '{"image_order":[1,null,0]}'}, files=[file], headers=headers)
    images = result.json()["data"]["image_urls"]
    assert len(images) == 3 and images[0] == second and images[-1] == first
    assert client.get("/api/v1/products/trail-x2-pro").json()["data"]["image_urls"] == images
    bad = ("files", ("bad.jpg", b"not an image", "image/jpeg"))
    invalid = {"payload": '{"image_order":[null,null]}'}
    assert client.patch(path, data=invalid, files=[file, bad], headers=headers).status_code == 422
    storage.remove_object.assert_called_once()
    assert client.patch(path, data={"payload": '{"image_order":[9]}'}, headers=headers).status_code == 422
    assert client.get(f"{URL}/{product['id']}", headers=headers).json()["data"]["image_urls"] == images
    response = client.patch(path, data={"payload": '{"image_order":[]}'}, headers=headers)
    assert response.json()["data"]["image_urls"] == []


@pytest.fixture
def users(client, monkeypatch, mail_outbox):
    monkeypatch.setattr(configs, "SECRET_KEY", "product-test-only-signing-key")
    result = {}
    for role in ("admin", "customer"):
        email = f"{role}@example.com"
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
        data = verified.json()["data"]
        user_id = data["user_info"]["id"]
        with db.session() as session:
            user = session.get(User, user_id)
            user.role = role
            session.commit()
        if role == "admin":
            data = client.post("/api/v1/auth/sign-in", json={"email": email, "password": "test-password"}).json()["data"]
        result[role] = {
            "id": user_id,
            "headers": {"Authorization": f"Bearer {data['access_token']}"},
        }
    return result


@pytest.fixture
def catalog_refs(client):
    with db.session() as session:
        bike_cat = Category(name="Xe địa hình", slug="xe-dia-hinh")
        acc_cat = Category(name="Phụ kiện", slug="phu-kien")
        brand = Brand(name="Trail Demo", slug="trail-demo", logo_url="https://cdn.example.com/logo.png")
        session.add_all([bike_cat, acc_cat, brand])
        session.commit()
        session.refresh(bike_cat)
        session.refresh(acc_cat)
        session.refresh(brand)
        return {
            "bike_category_id": bike_cat.id,
            "accessory_category_id": acc_cat.id,
            "brand_id": brand.id,
        }


def _bike_payload(refs: dict, **overrides):
    payload = {
        "name": "Trail X2 Pro",
        "slug": "trail-x2-pro",
        "category_id": refs["bike_category_id"],
        "brand_id": refs["brand_id"],
        "product_type": "bicycle",
        "unit_price_minor": 5_200_000,
        "initial_stock": 4,
        "bicycle_specs": {
            "wheel_size_inches": 29,
            "frame_material": "Nhôm",
            "brake_type": "Phanh đĩa",
            "gear_count": 21,
        },
        "image_urls": ["https://cdn.example.com/trail-x2.jpg"],
    }
    payload.update(overrides)
    return payload


def _accessory_payload(refs: dict, **overrides):
    payload = {
        "name": "Mũ bảo hiểm Aero",
        "slug": "mu-aero",
        "category_id": refs["accessory_category_id"],
        "product_type": "accessory",
        "unit_price_minor": 350_000,
        "initial_stock": 10,
        "image_urls": ["/images/mu-aero.png"],
    }
    payload.update(overrides)
    return payload


# AC-1 & AC-2: tạo xe + phụ kiện → 200, sửa tên/giá/thông số → cửa hàng phản ánh ngay.
def test_create_and_update_bicycle_and_accessory_reflects_in_public_catalog(
    client, users, catalog_refs, monkeypatch
):
    audit = []
    monkeypatch.setattr(
        "app.services.admin_product_service.log_admin_change",
        lambda *args: audit.append(args),
    )

    created_bike = client.post(
        URL, headers=users["admin"]["headers"], json=_bike_payload(catalog_refs)
    )
    assert created_bike.status_code == 200, created_bike.text
    bike = created_bike.json()["data"]
    assert bike["product_type"] == "bicycle"
    assert bike["min_price_minor"] == 5_200_000
    assert bike["total_on_hand"] == 4
    assert bike["bicycle_specs"]["gear_count"] == 21
    assert bike["image_urls"] == ["https://cdn.example.com/trail-x2.jpg"]

    created_acc = client.post(
        URL, headers=users["admin"]["headers"], json=_accessory_payload(catalog_refs)
    )
    assert created_acc.status_code == 200, created_acc.text
    acc = created_acc.json()["data"]
    assert acc["product_type"] == "accessory"
    assert acc["bicycle_specs"] is None

    public_list = client.get("/api/v1/products").json()["data"]
    slugs = {item["slug"]: item for item in public_list["items"]}
    assert "trail-x2-pro" in slugs and slugs["trail-x2-pro"]["min_price_minor"] == 5_200_000
    assert "mu-aero" in slugs and slugs["mu-aero"]["min_price_minor"] == 350_000

    # AC-2: sửa tên + giá + ảnh → API công khai phản ánh giá mới.
    patched = client.patch(
        f"{URL}/{bike['id']}",
        headers=users["admin"]["headers"],
        json={
            "name": "Trail X2 Carbon",
            "unit_price_minor": 6_900_000,
            "image_urls": ["https://cdn.example.com/trail-x2-new.jpg"],
        },
    )
    assert patched.status_code == 200, patched.text
    updated = patched.json()["data"]
    assert updated["name"] == "Trail X2 Carbon"
    assert updated["min_price_minor"] == 6_900_000
    assert updated["image_urls"] == ["https://cdn.example.com/trail-x2-new.jpg"]

    detail = client.get("/api/v1/products/trail-x2-pro").json()["data"]
    assert detail["name"] == "Trail X2 Carbon"
    assert detail["variants"][0]["unit_price_minor"] == 6_900_000
    assert detail["image_urls"] == ["https://cdn.example.com/trail-x2-new.jpg"]

    assert [(a[0], a[1], a[2], a[3]) for a in audit] == [
        (users["admin"]["id"], "create", "product", bike["id"]),
        (users["admin"]["id"], "create", "product", acc["id"]),
        (users["admin"]["id"], "update", "product", bike["id"]),
    ]


# AC-3 & AC-5: xóa sản phẩm đã có trong đơn → xóa mềm is_active=false, đơn cũ vẫn đọc được đúng snapshot.
def test_delete_ordered_product_soft_deletes_and_preserves_order_snapshot(
    client, users, catalog_refs, monkeypatch
):
    audit = []
    monkeypatch.setattr(
        "app.services.admin_product_service.log_admin_change",
        lambda *args: audit.append(args),
    )

    bike = client.post(
        URL, headers=users["admin"]["headers"], json=_bike_payload(catalog_refs)
    ).json()["data"]

    with db.session() as session:
        variant = session.scalar(
            select(ProductVariant).where(ProductVariant.product_id == bike["id"])
        )
        assert variant is not None
        order = Order(
            user_id=users["customer"]["id"],
            order_code="CG-22122026-VH03OK",
            checkout_key="vh03-order-key",
            checkout_fingerprint="vh03-order-fp",
            status="PAID",
            payment_status="PAID",
            recipient_name="Khach Hang",
            recipient_phone="0901234567",
            shipping_address_text="123 Le Loi, Da Nang",
            currency="VND",
            subtotal_minor=5_200_000,
            discount_minor=0,
            shipping_fee_minor=0,
            total_minor=5_200_000,
        )
        session.add(order)
        session.flush()
        session.add(
            OrderItem(
                order_id=order.id,
                variant_id=variant.id,
                sku_at_purchase=variant.sku,
                product_name_at_purchase="Trail X2 Pro",
                unit_price_minor=5_200_000,
                quantity=1,
            )
        )
        session.commit()

    deleted = client.delete(f"{URL}/{bike['id']}", headers=users["admin"]["headers"])
    assert deleted.status_code == 200, deleted.text
    assert deleted.json()["data"] == {
        "id": bike["id"],
        "deleted": False,
        "soft_deleted": True,
        "is_active": False,
    }

    # DB row still exists (not hard deleted) with is_active=False.
    with db.session() as session:
        product_row = session.get(Product, bike["id"])
        assert product_row is not None and product_row.is_active is False
        variant_row = session.scalar(
            select(ProductVariant).where(ProductVariant.product_id == bike["id"])
        )
        assert variant_row is not None and variant_row.is_active is False

    # Hidden from public catalog.
    public_items = client.get("/api/v1/products").json()["data"]["items"]
    assert all(item["id"] != bike["id"] for item in public_items)
    assert client.get("/api/v1/products/trail-x2-pro").status_code == 404

    # Customer order snapshot remains intact.
    order_detail = client.get(
        "/api/v1/orders/CG-22122026-VH03OK", headers=users["customer"]["headers"]
    )
    assert order_detail.status_code == 200, order_detail.text
    item = order_detail.json()["data"]["items"][0]
    assert item["product_name_at_purchase"] == "Trail X2 Pro"
    assert item["unit_price_minor"] == 5_200_000

    # Admin list can still see the hidden product with is_active=False and has_orders=True.
    hidden_list = client.get(
        f"{URL}?is_active=false", headers=users["admin"]["headers"]
    ).json()["data"]
    assert hidden_list["total"] == 1
    assert hidden_list["items"][0]["id"] == bike["id"]
    assert hidden_list["items"][0]["has_orders"] is True

    assert audit[-1] == (users["admin"]["id"], "delete", "product", bike["id"])


def test_delete_unused_product_hard_deletes_and_logs(client, users, catalog_refs, monkeypatch):
    audit = []
    monkeypatch.setattr(
        "app.services.admin_product_service.log_admin_change",
        lambda *args: audit.append(args),
    )

    bike = client.post(
        URL, headers=users["admin"]["headers"], json=_bike_payload(catalog_refs)
    ).json()["data"]

    deleted = client.delete(f"{URL}/{bike['id']}", headers=users["admin"]["headers"])
    assert deleted.status_code == 200
    assert deleted.json()["data"] == {
        "id": bike["id"],
        "deleted": True,
        "soft_deleted": False,
        "is_active": False,
    }

    with db.session() as session:
        assert session.get(Product, bike["id"]) is None
        assert session.get(BicycleSpecs, bike["id"]) is None
        assert session.scalar(select(func.count()).select_from(ProductVariant)) == 0
        assert session.scalar(select(func.count()).select_from(Inventory)) == 0
        assert session.scalar(select(func.count()).select_from(ProductImage)) == 0

    assert audit[-1] == (users["admin"]["id"], "delete", "product", bike["id"])


# AC-4: customer → 403, chưa đăng nhập → 401, thiếu tên/giá → 422, không ghi DB.
@pytest.mark.parametrize("role,expected", [(None, 401), ("customer", 403)])
def test_permissions_block_non_admin_without_mutating_db(client, users, catalog_refs, role, expected):
    bike = client.post(
        URL, headers=users["admin"]["headers"], json=_bike_payload(catalog_refs)
    ).json()["data"]
    headers = users[role]["headers"] if role else {}

    for method, path, body in [
        ("GET", URL, None),
        ("GET", BRANDS_URL, None),
        ("GET", f"{URL}/{bike['id']}", None),
        ("POST", URL, _accessory_payload(catalog_refs)),
        ("PATCH", f"{URL}/{bike['id']}", {"name": "Unauthorized Edit"}),
        ("DELETE", f"{URL}/{bike['id']}", None),
    ]:
        assert client.request(method, path, headers=headers, json=body).status_code == expected

    with db.session() as session:
        assert session.scalar(select(func.count()).select_from(Product)) == 1
        assert session.get(Product, bike["id"]).name == "Trail X2 Pro"


def test_validation_conflicts_missing_refs_and_filters(client, users, catalog_refs, monkeypatch):
    audit = []
    monkeypatch.setattr(
        "app.services.admin_product_service.log_admin_change",
        lambda *args: audit.append(args),
    )

    # Missing name or price → 422, nothing written.
    for bad in [
        {"slug": "no-name", "category_id": catalog_refs["bike_category_id"], "product_type": "accessory", "unit_price_minor": 100_000},
        {"name": "No Price", "slug": "no-price", "category_id": catalog_refs["bike_category_id"], "product_type": "accessory"},
        _accessory_payload(catalog_refs, bicycle_specs={"wheel_size_inches": 29}),
    ]:
        assert client.post(URL, headers=users["admin"]["headers"], json=bad).status_code == 422

    # Missing category/brand → 404.
    assert (
        client.post(
            URL,
            headers=users["admin"]["headers"],
            json=_accessory_payload(catalog_refs, category_id=99999),
        ).status_code
        == 404
    )
    assert (
        client.post(
            URL,
            headers=users["admin"]["headers"],
            json=_bike_payload(catalog_refs, brand_id=99999),
        ).status_code
        == 404
    )

    with db.session() as session:
        assert session.scalar(select(func.count()).select_from(Product)) == 0
    assert audit == []

    # Create 2 products and verify duplicate slug → 409 + filters + brands endpoint.
    bike = client.post(
        URL, headers=users["admin"]["headers"], json=_bike_payload(catalog_refs)
    ).json()["data"]
    acc = client.post(
        URL, headers=users["admin"]["headers"], json=_accessory_payload(catalog_refs)
    ).json()["data"]

    dup = client.post(
        URL,
        headers=users["admin"]["headers"],
        json=_accessory_payload(catalog_refs, name="Trùng slug", slug="trail-x2-pro"),
    )
    assert dup.status_code == 409

    # Trying to add bicycle_specs onto an accessory via PATCH → 422.
    bad_patch = client.patch(
        f"{URL}/{acc['id']}",
        headers=users["admin"]["headers"],
        json={"bicycle_specs": {"gear_count": 12}},
    )
    assert bad_patch.status_code == 422

    # Filters and pagination.
    filtered = client.get(
        f"{URL}?q=Aero&product_type=accessory&category_id={catalog_refs['accessory_category_id']}",
        headers=users["admin"]["headers"],
    ).json()["data"]
    assert filtered["total"] == 1 and filtered["items"][0]["id"] == acc["id"]

    brands = client.get(BRANDS_URL, headers=users["admin"]["headers"]).json()["data"]
    assert len(brands) == 1 and brands[0]["slug"] == "trail-demo"

    # Missing product → 404.
    assert client.get(f"{URL}/99999", headers=users["admin"]["headers"]).status_code == 404
    assert client.patch(f"{URL}/99999", headers=users["admin"]["headers"], json={"name": "X"}).status_code == 404
    assert client.delete(f"{URL}/99999", headers=users["admin"]["headers"]).status_code == 404
    assert bike["id"] != acc["id"]


def test_auto_sync_after_save_skips_price_and_handles_provider_failure(client, users, catalog_refs, monkeypatch):
    from app.clients.workers_ai import WorkersAI
    from app.model.ai import AIState, AIEvent
    from app.model.rag import Document

    with db.session() as session:
        session.add(AIState())
        session.commit()
    embed = Mock(side_effect=lambda texts: [[1.0] * 1024 for _ in texts])
    monkeypatch.setattr(WorkersAI, "embed", embed)
    headers = users["admin"]["headers"]
    created = client.post(URL, headers=headers, json=_bike_payload(catalog_refs))
    assert created.status_code == 200, created.text
    product_id = created.json()["data"]["id"]
    path = f"{URL}/{product_id}"
    assert embed.call_count == 1
    assert client.patch(path, headers=headers, json={"unit_price_minor": 100}).status_code == 200
    assert embed.call_count == 1
    version = client.get(path + "/editor", headers=headers).json()["data"]["version"]
    updated = client.patch(path + "/with-variants", headers=headers,
                           json={"version": version, "name": "Tên mới", "description": "Khung nhôm"})
    assert updated.status_code == 200, updated.text
    assert embed.call_count == 2
    with db.session() as session:
        doc = session.scalars(select(Document)).one()
        assert doc.catalog_product_id == product_id and "Khung nhôm" in doc.content
        assert "Tên mới" in doc.title
    embed.side_effect = RuntimeError("Offline")
    assert client.patch(path, headers=headers, json={"name": "Lưu thành công"}).status_code == 200
    with db.session() as session:
        assert session.get(Product, product_id).name == "Lưu thành công"
        assert session.scalar(select(AIEvent).where(AIEvent.action == "sync_failed"))
    assert client.patch(path, headers=headers, json={"is_active": False}).status_code == 200
    with db.session() as session:
        assert session.scalar(select(Document)) is None


def test_editor_round_trip_partial_ebike_matrix(client, users, catalog_refs):
    from itertools import product

    headers = users["admin"]["headers"]
    combinations = product(("Đen", "Đỏ", "Trắng"), ("M", "L"), ("10Ah", "15Ah"), ("Pro", "Standard"))
    rows = [
        dict(sku=f"EB-{index}", options={"Màu sắc": color, "Size": size, "Pin": battery, "Bản": edition},
             unit_price_minor=12_000_000 + index * 100_000, on_hand=index, is_active=True,
             image_urls=[f"/ebike-{index}.jpg"])
        for index, (color, size, battery, edition) in enumerate(combinations)
        if index != 7
    ]
    created = client.post(URL + "/with-variants", headers=headers, json=_bike_payload(catalog_refs, variants=rows))
    assert created.status_code == 201, created.text
    item = created.json()["data"]
    saved = client.get(f"{URL}/{item['id']}/editor", headers=headers).json()["data"]
    assert len(saved["variants"]) == 23
    by_sku = {v["sku"]: v for v in saved["variants"]}
    for row in rows:
        assert all(by_sku[row["sku"]][field] == value for field, value in row.items())
    public = client.get("/api/v1/products/" + item["slug"]).json()["data"]
    assert {v["sku"] for v in public["variants"]} == set(by_sku)


def test_dynamic_editor_atomicity_and_version(client, users, catalog_refs):
    headers = users["admin"]["headers"]
    row = {"sku": "L-1", "options": {"Size": "L", "Màu sắc": "Đỏ", "Phanh": "Đĩa"},
           "unit_price_minor": 100, "color_hex": "#ff0000", "on_hand": 4,
           "image_urls": ["/do.jpg"], "is_active": True}
    other = dict(row, sku="L-2", options={**row["options"], "Phanh": "Cơ"}, unit_price_minor=200)
    payload = dict(_bike_payload(catalog_refs), variants=[row, other], description="Mô tả")
    response = client.post(URL + "/with-variants", json=payload, headers=headers)
    assert response.status_code == 201, response.text
    data = response.json()["data"]
    path = f"{URL}/{data['id']}"
    assert data == client.get(path + "/editor", headers=headers).json()["data"]
    rows = data["variants"]
    update = {"version": data["version"], "variants": [dict(rows[0], options=other["options"])]}
    assert client.patch(path + "/with-variants", json=update, headers=headers).status_code == 409
    assert data == client.get(path + "/editor", headers=headers).json()["data"]
    update["variants"] = [dict(rows[0], sku=rows[1]["sku"]), dict(rows[1], sku=rows[0]["sku"])]
    saved = client.patch(path + "/with-variants", json=update, headers=headers)
    assert saved.status_code == 200, saved.text
    assert [v["id"] for v in saved.json()["data"]["variants"]] == [v["id"] for v in rows]
    assert client.patch(path + "/with-variants", json=update, headers=headers).status_code == 409
    detail = client.get("/api/v1/products/" + payload["slug"]).json()["data"]
    assert detail["description"] == "Mô tả"
    assert {v["options"]["Phanh"] for v in detail["variants"]} == {"Đĩa", "Cơ"}
    assert [v["unit_price_minor"] for v in detail["variants"]] == [100, 200]


def test_bulk_inventory_ledger_rollback(client, users, catalog_refs):
    """Trigger PostgreSQL phải cùng commit/rollback với thay đổi tồn kho."""
    from app.model.admin_commerce import InventoryMovement

    headers = users["admin"]["headers"]
    variant = dict(sku="LEDGER-1", options={}, color_hex=None, image_urls=[],
                   unit_price_minor=100, on_hand=5, is_active=True)
    response = client.post(URL + "/with-variants", headers=headers,
                           json=dict(_bike_payload(catalog_refs), variants=[variant]))
    assert response.status_code == 201, response.text
    product = response.json()["data"]
    vid = product["variants"][0]["id"]
    with db.session() as session:
        session.get(Inventory, vid).reserved = 3
        session.commit()
        before = session.scalar(select(func.count()).select_from(InventoryMovement))
    failed = client.post("/api/v1/admin/inventory/bulk", headers=headers,
                         json={"items": [{"sku": "LEDGER-1", "on_hand": 1}]})
    assert failed.status_code == 409, failed.text
    with db.session() as session:
        assert session.scalar(select(func.count()).select_from(InventoryMovement)) == before
        assert session.get(Inventory, vid).on_hand == 5
    saved = client.post("/api/v1/admin/inventory/bulk", headers=headers,
                        json={"items": [{"sku": "LEDGER-1", "on_hand": 8}]})
    assert saved.status_code == 200, saved.text
    movements = client.get("/api/v1/admin/inventory/movements?sku=LEDGER-1", headers=headers)
    assert movements.status_code == 200, movements.text
    latest = movements.json()["data"][0]
    assert (latest["on_hand_before"], latest["on_hand_after"], latest["reserved_after"]) == (5, 8, 3)
