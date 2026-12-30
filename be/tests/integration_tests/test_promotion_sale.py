from datetime import datetime, timedelta, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.core.config import configs
from app.core.security import create_access_token
from app.model.auth_session import AuthSession
from app.model.order import Order
from app.model.order_discount import OrderDiscount
from app.model.product import Product
from app.model.product_variant import ProductVariant
from app.model.promotion import Promotion
from app.model.promotion_product import PromotionProduct
from app.model.user import User
from app.seed_shop import seed_catalog
from app.services.promotion_service import PromotionService, pick_best_sale

API = "/api/v1"


@pytest.fixture
def engine():
    if not configs.DB_NAME.endswith("_test"):
        pytest.skip("Set DB_NAME to a dedicated PostgreSQL database ending in _test")
    engine = create_engine(configs.DATABASE_URI)
    yield engine
    engine.dispose()


@pytest.fixture
def db(client, engine):
    # `client` resets the schema; seed the demo catalog on the fresh tables.
    with engine.begin() as conn:
        seed_catalog(conn)
    return engine


def _auth(engine, role: str) -> dict[str, str]:
    # Session lookup needs a verified local user and a live AuthSession row (see find_session_user).
    email = f"{role}-{uuid4().hex[:8]}@test.local"
    sid = uuid4().hex
    deadline = datetime.utcnow() + timedelta(minutes=30)
    with Session(engine) as session:
        user = User(
            email=email, password="not-used", role=role, auth_provider="local",
            email_verified_at=datetime.utcnow(),
        )
        session.add(user)
        session.flush()
        user_id = user.id
        session.add(AuthSession(
            id=sid, user_id=user_id, expires_at=deadline, idle_expires_at=deadline,
            role=role, remembered=False, refresh_hash="unused",
        ))
        session.commit()
    token, _ = create_access_token(
        {"id": user_id, "sid": sid, "email": email, "purpose": "access"}, timedelta(minutes=30)
    )
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def admin(db):
    return _auth(db, "admin")


@pytest.fixture
def customer(db):
    return _auth(db, "customer")


def _variant_id(engine, sku: str) -> int:
    with Session(engine) as session:
        return session.scalar(select(ProductVariant.id).where(ProductVariant.sku == sku))


def _product_id(engine, slug: str) -> int:
    with Session(engine) as session:
        return session.scalar(select(Product.id).where(Product.slug == slug))


def _payload(engine, **overrides):
    now = datetime.now(timezone.utc)
    body = {
        "name": "Sale test",
        "discount_type": "percent",
        "discount_value": 1000,
        "starts_at": (now - timedelta(days=1)).isoformat(),
        "ends_at": (now + timedelta(days=1)).isoformat(),
        "is_active": True,
        "product_ids": [_product_id(engine, "demo-trail-x1")],
    }
    body.update(overrides)
    return body


def _public_variants(client) -> dict[str, dict]:
    response = client.get(f"{API}/promotions")
    assert response.status_code == 200
    out = {}
    for promotion in response.json()["data"]:
        for variant in promotion["variants"]:
            out[variant["sku"]] = {**variant, "promotion_id": promotion["id"]}
    return out


# AC-1: sale hợp lệ hiện ở GET /promotions kèm giá sau giảm.
def test_public_list_empty_without_sales(client, db):
    response = client.get(f"{API}/promotions")
    assert response.status_code == 200
    assert response.json()["data"] == []


def test_sku_sale_preserves_public_details_and_excludes_siblings(client, db, admin):
    sku = "DEMO-X1-M-BLK"
    payload = _payload(db, variant_ids=[_variant_id(db, sku)])
    created = client.post(f"{API}/admin/promotions", json=payload, headers=admin)
    assert created.status_code == 201, created.text
    offers = _public_variants(client)
    assert set(offers) == {sku}
    assert offers[sku]["product_slug"] == "demo-trail-x1"
    assert offers[sku]["final_price_minor"] == 4_050_000
    detail = client.get(f"{API}/products/demo-trail-x1").json()["data"]
    discounts = {row["sku"]: row["discount_minor"] for row in detail["variants"]}
    assert discounts == {sku: 450_000, "DEMO-X1-L-RED": 0}


def test_admin_creates_sale_and_public_price_is_discounted(client, db, admin):
    created = client.post(f"{API}/admin/promotions", json=_payload(db), headers=admin)
    assert created.status_code == 201
    body = created.json()["data"]
    assert body["status"] == "active"
    assert body["discount_value"] == 1000

    prices = _public_variants(client)
    m_black = prices["DEMO-X1-M-BLK"]
    assert m_black["product_slug"] == "demo-trail-x1"
    assert m_black["product_name"] == "Trail X1"
    assert m_black["product_type"] == "bicycle"
    assert m_black["in_stock"] is True
    assert m_black["image_url"] is None
    assert m_black["original_price_minor"] == 4_500_000
    assert m_black["discount_minor"] == 450_000
    assert m_black["final_price_minor"] == 4_050_000
    assert m_black["promotion_id"] == body["id"]
    # Sale gắn sản phẩm nên áp cho mọi SKU của sản phẩm đó (Q5).
    l_red = prices["DEMO-X1-L-RED"]
    assert l_red["in_stock"] is False
    assert l_red["discount_minor"] == 460_000
    assert l_red["final_price_minor"] == 4_140_000
    assert "DEMO-HELMET" not in prices  # sản phẩm khác không được gắn


def test_expired_sale_drops_out_and_admin_status_is_expired(client, db, admin):
    now = datetime.now(timezone.utc)
    created = client.post(
        f"{API}/admin/promotions",
        json=_payload(
            db,
            starts_at=(now - timedelta(days=3)).isoformat(),
            ends_at=(now - timedelta(days=1)).isoformat(),
        ),
        headers=admin,
    )
    assert created.status_code == 201
    assert created.json()["data"]["status"] == "expired"
    assert _public_variants(client) == {}


def test_upcoming_sale_is_not_public_yet(client, db, admin):
    now = datetime.now(timezone.utc)
    created = client.post(
        f"{API}/admin/promotions",
        json=_payload(
            db,
            starts_at=(now + timedelta(days=1)).isoformat(),
            ends_at=(now + timedelta(days=2)).isoformat(),
        ),
        headers=admin,
    )
    assert created.json()["data"]["status"] == "upcoming"
    assert _public_variants(client) == {}


# AC-4: chưa đăng nhập → 401; customer → 403.
def test_admin_endpoints_require_authentication(client, db, customer):
    body = _payload(db)
    assert client.post(f"{API}/admin/promotions", json=body).status_code == 401
    assert client.get(f"{API}/admin/promotions").status_code == 401
    bad = {"Authorization": "Bearer not-a-token"}
    assert client.post(f"{API}/admin/promotions", json=body, headers=bad).status_code == 401
    assert client.post(f"{API}/admin/promotions", json=body, headers=customer).status_code == 403
    assert client.get(f"{API}/admin/promotions", headers=customer).status_code == 403


# AC-3: discount_value ngoài 1–10000, ends_at <= starts_at, fixed → 422 và không ghi.
def test_invalid_payload_returns_422_and_writes_nothing(client, db, admin, engine):
    now = datetime.now(timezone.utc)
    cases = [
        _payload(db, discount_type="fixed", discount_value=1000),
        _payload(db, discount_value=0),
        _payload(db, discount_value=10_001),
        _payload(
            db,
            starts_at=now.isoformat(),
            ends_at=(now - timedelta(hours=1)).isoformat(),
        ),
        _payload(db, product_ids=[999_999]),
    ]
    for body in cases:
        response = client.post(f"{API}/admin/promotions", json=body, headers=admin)
        assert response.status_code == 422, body
        assert response.json()["errors"]

    with Session(engine) as session:
        assert session.query(Promotion).count() == 0
        assert session.query(PromotionProduct).count() == 0


def test_patch_validates_merged_window_and_keeps_row(client, db, admin, engine):
    created = client.post(f"{API}/admin/promotions", json=_payload(db), headers=admin).json()["data"]
    now = datetime.now(timezone.utc)
    response = client.patch(
        f"{API}/admin/promotions/{created['id']}",
        json={"ends_at": (now - timedelta(days=5)).isoformat()},
        headers=admin,
    )
    assert response.status_code == 422
    assert response.json()["errors"][0]["field"] == "ends_at"
    with Session(engine) as session:
        promotion = session.get(Promotion, created["id"])
        assert promotion.ends_at > promotion.starts_at


def test_patch_replaces_products_and_deactivation_hides_sale(client, db, admin, engine):
    created = client.post(f"{API}/admin/promotions", json=_payload(db), headers=admin).json()["data"]
    helmet_id = _product_id(engine, "demo-trail-helmet")

    response = client.patch(
        f"{API}/admin/promotions/{created['id']}",
        json={"product_ids": [helmet_id]},
        headers=admin,
    )
    assert response.status_code == 200
    assert response.json()["data"]["product_ids"] == [helmet_id]
    prices = _public_variants(client)
    assert "DEMO-HELMET" in prices and "DEMO-X1-M-BLK" not in prices

    response = client.patch(
        f"{API}/admin/promotions/{created['id']}", json={"is_active": False}, headers=admin
    )
    assert response.json()["data"]["status"] == "inactive"
    assert _public_variants(client) == {}


def test_admin_list_is_paginated_and_includes_all_statuses(client, db, admin):
    for _ in range(2):
        client.post(f"{API}/admin/promotions", json=_payload(db), headers=admin)
    response = client.get(f"{API}/admin/promotions?page=1&page_size=1", headers=admin)
    page = response.json()["data"]
    assert page["total"] == 2
    assert len(page["items"]) == 1
    assert page["items"][0]["status"] == "active"


# AC-5 / quy tắc chọn đợt: giảm nhiều nhất; hòa thì id nhỏ hơn.
def test_largest_discount_wins_and_tie_goes_to_lower_id(client, db, admin, engine):
    small = client.post(
        f"{API}/admin/promotions", json=_payload(db, name="Nhỏ", discount_value=500), headers=admin
    ).json()["data"]
    large = client.post(
        f"{API}/admin/promotions", json=_payload(db, name="Lớn", discount_value=1000), headers=admin
    ).json()["data"]
    assert _public_variants(client)["DEMO-X1-M-BLK"]["promotion_id"] == large["id"]

    tie = client.post(
        f"{API}/admin/promotions", json=_payload(db, name="Hòa", discount_value=1000), headers=admin
    ).json()["data"]
    assert tie["id"] > large["id"]
    assert _public_variants(client)["DEMO-X1-M-BLK"]["promotion_id"] == large["id"]
    assert small["id"] < large["id"]


def test_delete_unused_sale_removes_links(client, db, admin, engine):
    created = client.post(f"{API}/admin/promotions", json=_payload(db), headers=admin).json()["data"]
    response = client.delete(f"{API}/admin/promotions/{created['id']}", headers=admin)
    assert response.status_code == 200
    with Session(engine) as session:
        assert session.get(Promotion, created["id"]) is None
        assert session.query(PromotionProduct).count() == 0
    assert client.delete(f"{API}/admin/promotions/{created['id']}", headers=admin).status_code == 404


def test_delete_sale_used_by_order_returns_409(client, db, admin, engine):
    created = client.post(f"{API}/admin/promotions", json=_payload(db), headers=admin).json()["data"]
    with Session(engine) as session:
        user = session.query(User).first()
        order = Order(
            user_id=user.id,
            order_code=f"CG-{uuid4().hex[:8]}",
            checkout_key=uuid4().hex,
            checkout_fingerprint=uuid4().hex,
            status="PENDING_PAYMENT",
            recipient_name="Test",
            recipient_phone="0900000000",
            shipping_address_text="Test",
            currency="VND",
            subtotal_minor=4_500_000,
            discount_minor=450_000,
            shipping_fee_minor=0,
            total_minor=4_050_000,
        )
        session.add(order)
        session.flush()
        session.add(
            OrderDiscount(
                order_id=order.id,
                promotion_id=created["id"],
                promotion_name_at_purchase=created["name"],
                promotion_kind_at_purchase="sale",
                amount_minor=450_000,
            )
        )
        session.commit()

    response = client.delete(f"{API}/admin/promotions/{created['id']}", headers=admin)
    assert response.status_code == 409
    assert "1 đơn" in response.json()["message"]
    with Session(engine) as session:
        assert session.get(Promotion, created["id"]) is not None


# Hàm giá dùng chung (AC-2): ngoài khoảng hiệu lực → giá gốc.
def test_sale_quote_falls_back_to_original_price_outside_window(client, db, admin, engine):
    now = datetime.now(timezone.utc)
    client.post(
        f"{API}/admin/promotions",
        json=_payload(
            db,
            starts_at=(now - timedelta(days=3)).isoformat(),
            ends_at=(now - timedelta(days=1)).isoformat(),
        ),
        headers=admin,
    )
    with Session(engine) as session:
        variant = session.get(ProductVariant, _variant_id(engine, "DEMO-X1-M-BLK"))
        service = PromotionService(_repository(engine))
        quote = service.sale_quote(variant, now)
    assert quote.promotion_id is None
    assert quote.discount_minor == 0
    assert quote.final_price_minor == 4_500_000


def test_pick_best_sale_is_pure_rule(engine):
    a = Promotion(id=1, name="a", kind="sale", discount_type="percent", discount_value=500,
                  starts_at=datetime.now(timezone.utc), ends_at=datetime.now(timezone.utc))
    b = Promotion(id=2, name="b", kind="sale", discount_type="percent", discount_value=500,
                  starts_at=datetime.now(timezone.utc), ends_at=datetime.now(timezone.utc))
    chosen, amount = pick_best_sale(4_500_000, [b, a])
    assert chosen.id == 1
    assert amount == 225_000


def _repository(engine):
    from app.repository.promotion_repository import PromotionRepository

    return PromotionRepository(lambda: Session(engine))
