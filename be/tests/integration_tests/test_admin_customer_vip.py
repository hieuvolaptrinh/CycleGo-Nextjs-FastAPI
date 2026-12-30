"""Admin customer lookup shows the VIP tier earned from completed spend (DH04)."""

from datetime import datetime, timezone

import pytest
from sqlalchemy.orm import Session

from app.model.order import Order
from app.model.user import User
from app.model.vip_tier import VipTier
from tests.integration_tests.test_promotion_sale import admin, customer, db, engine  # noqa: F401

API = "/api/v1"


def _customer(engine, *, orders=()):
    with Session(engine) as session:
        session.add_all([VipTier(code="MEMBER", min_completed_spend_minor=0),
                         VipTier(code="VIP1", min_completed_spend_minor=10_000_000)])
        user = User(
            email=f"lookup-{len(orders)}-{datetime.now(timezone.utc).timestamp()}@test.local",
            role="customer", auth_provider="local", password="x", full_name="Lookup Customer",
            email_verified_at=datetime.now(timezone.utc),
        )
        session.add(user)
        session.flush()
        for index, (status, total) in enumerate(orders):
            session.add(Order(
                user_id=user.id, order_code=f"LOOK-{user.id}-{index}", checkout_key=f"look-{user.id}-{index}",
                checkout_fingerprint="look", status=status, currency="VND", recipient_name="L",
                recipient_phone="0900000000", shipping_address_text="HCM",
                subtotal_minor=total, discount_minor=0, shipping_fee_minor=0, total_minor=total,
            ))
        session.commit()
        return user.id


def test_detail_reports_tier_from_completed_spend_only(client, db, admin):  # noqa: F811
    user_id = _customer(db, orders=[("COMPLETED", 6_000_000), ("COMPLETED", 4_000_000), ("CANCELLED", 9_000_000)])
    body = client.get(f"{API}/admin/customers/{user_id}", headers=admin).json()["data"]
    assert body["total_spent_minor"] == 10_000_000
    assert (body["vip_tier"] or {}).get("code") == "VIP1"


def test_customer_below_threshold_gets_member_tier(client, db, admin):  # noqa: F811
    user_id = _customer(db, orders=[("COMPLETED", 1_000_000)])
    body = client.get(f"{API}/admin/customers/{user_id}", headers=admin).json()["data"]
    assert (body["vip_tier"] or {}).get("code") == "MEMBER"


def test_customer_role_cannot_lookup_customers(client, db, customer, admin):  # noqa: F811
    user_id = _customer(db)
    assert client.get(f"{API}/admin/customers/{user_id}", headers=customer).status_code == 403
    assert client.get(f"{API}/admin/customers", headers=customer).status_code == 403


def test_unknown_customer_returns_404(client, db, admin):  # noqa: F811
    assert client.get(f"{API}/admin/customers/999999", headers=admin).status_code == 404
