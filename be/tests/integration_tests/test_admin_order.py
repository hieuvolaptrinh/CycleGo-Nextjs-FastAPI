from datetime import datetime, timezone

import pytest
from loguru import logger

from app.core.config import configs
from app.main import db
from app.model.category import Category
from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.payment import Payment
from app.model.product import Product
from app.model.product_variant import ProductVariant
from app.model.user import User

URL = "/api/v1/admin/orders"

SENSITIVE_KEYS = {
    "password",
    "password_hash",
    "provider_subject",
    "checkout_key",
    "checkout_fingerprint",
    "token",
    "access_token",
    "tax_number",
    "mobile_number",
    "secondary_address",
    "third_address",
}


def _collect_keys(value) -> set[str]:
    found: set[str] = set()
    if isinstance(value, dict):
        for key, nested in value.items():
            found.add(key)
            found.update(_collect_keys(nested))
    elif isinstance(value, list):
        for nested in value:
            found.update(_collect_keys(nested))
    return found


@pytest.fixture(autouse=True)
def auth_key(monkeypatch, mail_outbox):
    monkeypatch.setattr(configs, "SECRET_KEY", "admin-order-test-secret")


def _register(client, email: str, mail_outbox, *, role: str = "customer", full_name: str | None = None):
    response = client.post(
        "/api/v1/auth/sign-up",
        data={
            "email": email,
            "password": "test-password",
            "phone_number": "0123456789",
        },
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
        user.full_name = full_name
        user.tax_number = "SECRET-TAX-999"
        user.mobile_number = "0999888777"
        session.commit()
    if role == "admin":
        payload = client.post("/api/v1/auth/sign-in", json={"email": email, "password": "test-password"}).json()["data"]
    return {
        "id": user_id,
        "email": email,
        "token": payload["access_token"],
        "headers": {"Authorization": f"Bearer {payload['access_token']}"},
    }


@pytest.fixture
def admin_order_seed(client, mail_outbox):
    admin = _register(client, "admin@example.com", mail_outbox, role="admin", full_name="Quan Tri")
    alice = _register(client, "alice.vip@example.com", mail_outbox, role="customer", full_name="Tran Minh Alice")
    bob = _register(client, "bob.rider@example.com", mail_outbox, role="customer", full_name=None)

    with db.session() as session:
        oauth_user = User(
            auth_provider="google",
            provider_subject="google-sub-secret-001",
            email=None,
            full_name="Le Social OAuth",
            role="customer",
        )
        category = Category(name="Bikes", slug="bikes")
        session.add_all([oauth_user, category])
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
            sku="DEMO-X1-M-BLK",
            size="M",
            color="Black",
            unit_price_minor=4_500_000,
        )
        session.add(variant)
        session.flush()

        order_demo_paid = Order(
            user_id=alice["id"],
            order_code="DEMO-2026-0001",
            checkout_key="secret-checkout-key-1",
            checkout_fingerprint="secret-fingerprint-1",
            status="PAID",
            payment_status="PAID",
            created_at=datetime(2026, 12, 20, 10, 0, tzinfo=timezone.utc),
            recipient_name="Tran Minh Alice",
            recipient_phone="0901112222",
            shipping_address_text="12 Le Loi, Quan 1, TP HCM",
            currency="VND",
            subtotal_minor=9_000_000,
            discount_minor=500_000,
            shipping_fee_minor=50_000,
            total_minor=8_550_000,
        )
        order_demo_pending = Order(
            user_id=bob["id"],
            order_code="DEMO-2026-0002",
            checkout_key="secret-checkout-key-2",
            checkout_fingerprint="secret-fingerprint-2",
            status="PENDING_PAYMENT",
            payment_status="UNPAID",
            created_at=datetime(2026, 12, 21, 9, 0, tzinfo=timezone.utc),
            recipient_name="Pham Quang Recipient",
            recipient_phone="0903334444",
            shipping_address_text="88 Nguyen Trai, Ha Noi",
            currency="VND",
            subtotal_minor=4_500_000,
            discount_minor=0,
            shipping_fee_minor=0,
            total_minor=4_500_000,
        )
        order_oauth_shipping = Order(
            user_id=oauth_user.id,
            order_code="CG-2026-0003",
            checkout_key="secret-checkout-key-3",
            checkout_fingerprint="secret-fingerprint-3",
            status="SHIPPING",
            payment_status="PAID",
            created_at=datetime(2026, 12, 22, 8, 0, tzinfo=timezone.utc),
            recipient_name="Le Social OAuth",
            recipient_phone="0905556666",
            shipping_address_text="45 Bach Dang, Da Nang",
            currency="VND",
            subtotal_minor=4_500_000,
            discount_minor=0,
            shipping_fee_minor=30_000,
            total_minor=4_530_000,
        )
        session.add_all([order_demo_paid, order_demo_pending, order_oauth_shipping])
        session.flush()

        session.add_all(
            [
                OrderItem(
                    order_id=order_demo_paid.id,
                    variant_id=variant.id,
                    sku_at_purchase="DEMO-X1-M-BLK",
                    product_name_at_purchase="Trail X1",
                    size_at_purchase="M",
                    color_at_purchase="Black",
                    unit_price_minor=4_500_000,
                    quantity=2,
                ),
                OrderItem(
                    order_id=order_demo_pending.id,
                    variant_id=variant.id,
                    sku_at_purchase="DEMO-X1-M-BLK",
                    product_name_at_purchase="Trail X1",
                    size_at_purchase="M",
                    color_at_purchase="Black",
                    unit_price_minor=4_500_000,
                    quantity=1,
                ),
                OrderItem(
                    order_id=order_oauth_shipping.id,
                    variant_id=variant.id,
                    sku_at_purchase="DEMO-X1-M-BLK",
                    product_name_at_purchase="Trail X1",
                    size_at_purchase="M",
                    color_at_purchase="Black",
                    unit_price_minor=4_500_000,
                    quantity=1,
                ),
                Payment(
                    order_id=order_demo_paid.id,
                    method="stripe",
                    external_session_id="cs_demo_paid",
                    status="PAID",
                    amount_minor=8_550_000,
                    currency="VND",
                ),
                Payment(
                    order_id=order_oauth_shipping.id,
                    method="stripe",
                    external_session_id="cs_oauth_shipping",
                    status="PAID",
                    amount_minor=4_530_000,
                    currency="VND",
                ),
            ]
        )
        session.commit()
        variant_id = variant.id

    return {
        "admin": admin,
        "alice": alice,
        "bob": bob,
        "variant_id": variant_id,
    }


def _data(response):
    return response.json()["data"]


def test_admin_customers_search_detail_spend_and_customer_order_filter(client, admin_order_seed):
    admin = admin_order_seed["admin"]
    alice = admin_order_seed["alice"]
    bob = admin_order_seed["bob"]
    base = "/api/v1/admin/customers"
    detail = f"{base}/{alice['id']}"
    headers = admin["headers"]
    for path in (base, detail):
        assert client.get(path, headers=alice["headers"]).status_code == 403

    for query in ("  TRAN MINH  ", "VIP@EXAMPLE"):
        response = client.get(base, params={"q": query}, headers=headers)
        assert response.status_code == 200, response.text
        assert [item["id"] for item in _data(response)["items"]] == [alice["id"]]

    pages = [_data(client.get(base, params={"page": page, "page_size": 2}, headers=headers)) for page in (1, 2)]
    assert [page["total"] for page in pages] == [3, 3]
    assert len({row["id"] for page in pages for row in page["items"]}) == 3
    assert client.get(f"{base}/{admin['id']}", headers=headers).status_code == 404
    assert client.get(f"{base}/2147483647", headers=headers).status_code == 404

    with db.session() as session:
        unpaid = session.query(Order).filter_by(user_id=alice["id"]).one()
        values = unpaid.model_dump(exclude={"id", "created_at", "completed_at"})
        session.add(Order(**{**values, "order_code": "CUSTOMER-COMPLETED", "checkout_key": "completed-seed",
                            "status": "COMPLETED", "completed_at": datetime.now(timezone.utc)}))
        session.add(Order(**{**values, "user_id": bob["id"], "order_code": "OTHER-CUSTOMER-COMPLETED",
                            "checkout_key": "other-completed-seed", "status": "COMPLETED"}))
        empty = User(auth_provider="facebook", provider_subject="empty-customer-seed")
        session.add(empty)
        session.flush()
        empty_id = empty.id
        session.commit()

    data = _data(client.get(detail, headers=headers))
    assert data["order_count"] == 2
    assert data["total_spent_minor"] == 8_550_000
    assert not (_collect_keys(data) & SENSITIVE_KEYS)
    empty_data = _data(client.get(f"{base}/{empty_id}", headers=headers))
    assert (empty_data["order_count"], empty_data["total_spent_minor"]) == (0, 0)

    params = {"customer_id": alice["id"], "status": "COMPLETED"}
    order_page = _data(client.get(URL, params=params, headers=headers))
    assert order_page["total"] == 1
    assert [order["order_code"] for order in order_page["items"]] == ["CUSTOMER-COMPLETED"]


# AC-1: Tìm theo mã đơn (`q=DEMO-`), email/tên khách, lọc trạng thái và phân trang.
def test_admin_search_and_filter_orders_with_pagination(client, admin_order_seed):
    headers = admin_order_seed["admin"]["headers"]

    by_code = client.get(URL, params={"q": "DEMO-"}, headers=headers)
    assert by_code.status_code == 200
    page = _data(by_code)
    assert page["page"] == 1
    assert page["page_size"] == 20
    assert page["total"] == 2
    assert [item["order_code"] for item in page["items"]] == [
        "DEMO-2026-0002",
        "DEMO-2026-0001",
    ]
    assert page["items"][0]["payment_status"] is None
    assert page["items"][1]["payment_status"] == "PAID"
    assert page["items"][1]["customer"] == {
        "id": admin_order_seed["alice"]["id"],
        "email": "alice.vip@example.com",
        "full_name": "Tran Minh Alice",
    }

    by_email = client.get(URL, params={"q": "ALICE.VIP@"}, headers=headers)
    assert by_email.status_code == 200
    assert [item["order_code"] for item in _data(by_email)["items"]] == ["DEMO-2026-0001"]

    by_full_name = client.get(URL, params={"q": "Social OAuth"}, headers=headers)
    assert by_full_name.status_code == 200
    assert [item["order_code"] for item in _data(by_full_name)["items"]] == ["CG-2026-0003"]
    assert _data(by_full_name)["items"][0]["customer"]["email"] is None

    by_recipient = client.get(URL, params={"q": "Pham Quang"}, headers=headers)
    assert by_recipient.status_code == 200
    assert [item["order_code"] for item in _data(by_recipient)["items"]] == ["DEMO-2026-0002"]

    wildcard = client.get(URL, params={"q": "%"}, headers=headers)
    assert wildcard.status_code == 200
    assert _data(wildcard)["items"] == []
    assert _data(wildcard)["total"] == 0

    by_status_lower = client.get(URL, params={"status": "paid"}, headers=headers)
    assert by_status_lower.status_code == 200
    assert [item["order_code"] for item in _data(by_status_lower)["items"]] == ["DEMO-2026-0001"]

    combined = client.get(
        URL,
        params={"q": "demo-", "status": "PENDING_PAYMENT", "page": 1, "page_size": 1},
        headers=headers,
    )
    assert combined.status_code == 200
    combined_data = _data(combined)
    assert combined_data["total"] == 1
    assert [item["order_code"] for item in combined_data["items"]] == ["DEMO-2026-0002"]

    page_two = client.get(URL, params={"page": 2, "page_size": 2}, headers=headers)
    assert page_two.status_code == 200
    assert _data(page_two)["total"] == 3
    assert [item["order_code"] for item in _data(page_two)["items"]] == ["DEMO-2026-0001"]


# AC-2: Admin đọc chi tiết đơn của bất kỳ khách nào; không ảnh hưởng contract MC06 của khách.
def test_admin_can_read_any_customers_order_detail_without_breaking_mc06(client, admin_order_seed):
    admin_headers = admin_order_seed["admin"]["headers"]
    bob_headers = admin_order_seed["bob"]["headers"]

    response = client.get(f"{URL}/DEMO-2026-0001", headers=admin_headers)
    assert response.status_code == 200
    order = _data(response)
    assert order["order_code"] == "DEMO-2026-0001"
    assert order["status"] == "PAID"
    assert order["payment_status"] == "PAID"
    assert order["recipient_name"] == "Tran Minh Alice"
    assert order["recipient_phone"] == "0901112222"
    assert order["shipping_address_text"] == "12 Le Loi, Quan 1, TP HCM"
    assert order["subtotal_minor"] == 9_000_000
    assert order["discount_minor"] == 500_000
    assert order["shipping_fee_minor"] == 50_000
    assert order["total_minor"] == 8_550_000
    assert order["item_count"] == 1
    assert order["customer"] == {
        "id": admin_order_seed["alice"]["id"],
        "email": "alice.vip@example.com",
        "full_name": "Tran Minh Alice",
    }
    assert order["items"] == [
        {
            "variant_id": admin_order_seed["variant_id"],
            "sku_at_purchase": "DEMO-X1-M-BLK",
            "product_name_at_purchase": "Trail X1",
            "size_at_purchase": "M",
            "color_at_purchase": "Black",
            "options_at_purchase": {},
            "color_hex_at_purchase": None,
            "unit_price_minor": 4_500_000,
            "quantity": 2,
            "line_subtotal_minor": 9_000_000,
        }
    ]

    # MC06 contract stays intact: another customer still cannot read Alice's order.
    customer_probe = client.get("/api/v1/orders/DEMO-2026-0001", headers=bob_headers)
    assert customer_probe.status_code == 404


# AC-3: Đường lỗi — customer -> 403, chưa đăng nhập -> 401, mã đơn lạ -> 404, filter sai -> 422.
def test_admin_order_endpoints_enforce_auth_roles_and_validation(client, admin_order_seed):
    admin_headers = admin_order_seed["admin"]["headers"]
    customer_headers = admin_order_seed["alice"]["headers"]

    assert client.get(URL).status_code == 401
    assert client.get(f"{URL}/DEMO-2026-0001").status_code == 401

    assert client.get(URL, headers=customer_headers).status_code == 403
    assert client.get(f"{URL}/DEMO-2026-0001", headers=customer_headers).status_code == 403

    assert client.get(f"{URL}/CG-2026-UNKNOWN", headers=admin_headers).status_code == 404
    assert client.get(URL, params={"status": "INVALID"}, headers=admin_headers).status_code == 422
    assert client.get(URL, params={"page": 0}, headers=admin_headers).status_code == 422
    assert client.get(URL, params={"page_size": 101}, headers=admin_headers).status_code == 422


# AC-4: Không trả hoặc log trường nhạy cảm (token, mật khẩu, checkout_key, PII thừa).
def test_admin_order_responses_and_logs_do_not_leak_sensitive_data(client, admin_order_seed):
    admin = admin_order_seed["admin"]
    logs: list[str] = []
    sink_id = logger.add(lambda message: logs.append(str(message)))
    try:
        list_resp = client.get(URL, params={"q": "DEMO-"}, headers=admin["headers"])
        detail_resp = client.get(f"{URL}/DEMO-2026-0001", headers=admin["headers"])
    finally:
        logger.remove(sink_id)

    assert list_resp.status_code == 200
    assert detail_resp.status_code == 200

    for response in (list_resp, detail_resp):
        body = response.json()
        assert _collect_keys(body).isdisjoint(SENSITIVE_KEYS)
        raw_text = response.text
        for secret in (
            admin["token"],
            "SECRET-TAX-999",
            "0999888777",
            "secret-checkout-key-1",
            "secret-fingerprint-1",
            "google-sub-secret-001",
        ):
            assert secret not in raw_text

    combined_logs = "\n".join(logs)
    for sensitive in (
        admin["token"],
        "alice.vip@example.com",
        "0901112222",
        "12 Le Loi, Quan 1, TP HCM",
        "secret-checkout-key-1",
    ):
        assert sensitive not in combined_logs
