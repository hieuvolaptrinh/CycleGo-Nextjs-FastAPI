from uuid import uuid4

from jose import jwt
from sqlalchemy.orm import Session

from app.core.config import configs
from app.model.order import Order
from app.model.vip_tier import VipTier
from app.services.vip_service import pick_tier
from tests.integration_tests.test_promotion_sale import (  # noqa: F401
    _auth,
    db,
    engine,
)

API = "/api/v1"
VIP1_THRESHOLD = 10_000_000
VIP2_THRESHOLD = 30_000_000


def _add_order(engine, user_id: int, total: int, status: str) -> None:
    code = uuid4().hex[:12]
    with Session(engine) as session:
        session.add(Order(
            user_id=user_id, order_code=code, checkout_key=code, checkout_fingerprint=code,
            status=status, currency="VND", delivery_method="standard",
            recipient_name="Buyer", recipient_phone="0900000000", shipping_address_text="HCM",
            subtotal_minor=total, discount_minor=0, shipping_fee_minor=0, total_minor=total,
        ))
        session.commit()


def _ensure_tiers(engine) -> None:
    # seed_catalog does not create VIP tiers; create the two used by these tests.
    with Session(engine) as session:
        for code, threshold in (("MEMBER", 0), ("VIP1", VIP1_THRESHOLD), ("VIP2", VIP2_THRESHOLD)):
            if not session.query(VipTier).filter_by(code=code).first():
                session.add(VipTier(code=code, min_completed_spend_minor=threshold))
        session.commit()


def _new_customer(engine) -> tuple[int, dict[str, str]]:
    headers = _auth(engine, "customer")
    claims = jwt.decode(headers["Authorization"].removeprefix("Bearer "), configs.SECRET_KEY, algorithms=["HS256"])
    return claims["id"], headers


def _me(client, headers):
    return client.get(f"{API}/me/vip-tier", headers=headers)


# AC-2: chưa có đơn → hạng mặc định MEMBER và tổng 0, không lỗi.
def test_no_orders_returns_default_member_tier_and_zero_spend(client, db, engine):
    _ensure_tiers(engine)
    _, headers = _new_customer(engine)
    response = _me(client, headers)
    assert response.status_code == 200, response.text
    data = response.json()["data"]
    assert data["tier"]["code"] == "MEMBER"
    assert data["tier"]["min_completed_spend_minor"] == 0
    assert data["total_completed_spend_minor"] == 0


# AC-1: chỉ đơn COMPLETED được cộng; đạt ngưỡng VIP1 → đúng hạng.
def test_only_completed_orders_count_toward_tier(client, db, engine):
    _ensure_tiers(engine)
    user_id, headers = _new_customer(engine)
    _add_order(engine, user_id, 4_000_000, "COMPLETED")
    _add_order(engine, user_id, 20_000_000, "COMPLETED")
    _add_order(engine, user_id, 50_000_000, "PENDING_PAYMENT")
    _add_order(engine, user_id, 9_000_000, "CANCELLED")

    data = _me(client, headers).json()["data"]
    assert data["total_completed_spend_minor"] == 24_000_000
    assert data["tier"]["code"] == "VIP1"
    assert data["tier"]["min_completed_spend_minor"] == 10_000_000


def test_reaching_higher_threshold_upgrades_tier(client, db, engine):
    _ensure_tiers(engine)
    user_id, headers = _new_customer(engine)
    _add_order(engine, user_id, 34_000_000, "COMPLETED")
    data = _me(client, headers).json()["data"]
    assert data["tier"]["code"] == "VIP2"
    assert data["total_completed_spend_minor"] == 34_000_000


# AC-3: không có tham số user; chỉ thấy đơn của chính mình, user khác → không lộ.
def test_user_only_sees_own_spend(client, db, engine):
    _ensure_tiers(engine)
    me_id, my_headers = _new_customer(engine)
    other_id, _ = _new_customer(engine)
    _add_order(engine, other_id, 40_000_000, "COMPLETED")
    _add_order(engine, me_id, 1_000_000, "COMPLETED")

    response = client.get(f"{API}/me/vip-tier?user_id={other_id}", headers=my_headers)
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["total_completed_spend_minor"] == 1_000_000
    assert data["tier"]["code"] == "MEMBER"


def test_requires_authentication(client, db):
    assert client.get(f"{API}/me/vip-tier").status_code in (401, 403)
    assert client.get(f"{API}/me/vip-tier", headers={"Authorization": "Bearer bad"}).status_code in (401, 403)


def test_pick_tier_chooses_highest_reached_threshold():
    tiers = [
        VipTier(id=1, code="VIP1", min_completed_spend_minor=10),
        VipTier(id=2, code="VIP2", min_completed_spend_minor=30),
    ]
    assert pick_tier(tiers, 0) is None  # no tier with threshold <= 0 in this fixture
    assert pick_tier(tiers, 9) is None
    assert pick_tier(tiers, 10).code == "VIP1"
    assert pick_tier(tiers, 29).code == "VIP1"
    assert pick_tier(tiers, 30).code == "VIP2"


# AC-4: không log token/mật khẩu, không trả trường nội bộ.
def test_response_has_only_public_fields_and_no_secrets_in_logs(client, db, engine, caplog):
    _ensure_tiers(engine)
    user_id, headers = _new_customer(engine)
    _add_order(engine, user_id, 12_000_000, "COMPLETED")
    token = headers["Authorization"].removeprefix("Bearer ")

    with caplog.at_level("DEBUG"):
        response = _me(client, headers)
    assert response.status_code == 200
    data = response.json()["data"]
    assert set(data) == {"tier", "total_completed_spend_minor"}
    assert set(data["tier"]) == {"id", "code", "min_completed_spend_minor"}
    body = response.text
    assert token not in body and "password" not in body.lower() and "sid" not in body
    assert token not in caplog.text
    assert "not-used" not in caplog.text
