from contextlib import contextmanager
from datetime import datetime, timezone

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.core.dependencies import get_admin_user, get_current_user
from app.main import app, container
from app.model.order import Order
from app.model.user import User
from app.model.vip_tier import VipTier
from app.repository.admin_customer_repository import AdminCustomerRepository
from app.services.admin_customer_service import AdminCustomerService

URL = "/api/v1/admin/customers"


def _memory_service():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def _register_btrim(dbapi_connection, _connection_record):
        dbapi_connection.create_function(
            "btrim",
            1,
            lambda value: value.strip() if isinstance(value, str) else value,
            deterministic=True,
        )

    for model in (User, Order, VipTier):
        model.__table__.create(engine)

    @contextmanager
    def session_factory():
        with Session(engine) as session:
            yield session

    return AdminCustomerService(AdminCustomerRepository(), session_factory), engine


def _order(user_id: int, code: str, status: str, total_minor: int) -> Order:
    return Order(
        user_id=user_id,
        order_code=code,
        checkout_key=f"key-{code}",
        checkout_fingerprint=f"fp-{code}",
        status=status,
        payment_status="PAID" if status in ("PAID", "COMPLETED") else "UNPAID",
        created_at=datetime(2026, 12, 28, 10, 0, tzinfo=timezone.utc),
        recipient_name="Khách hàng",
        recipient_phone="0901234567",
        shipping_address_text="Đà Nẵng",
        delivery_method="standard",
        currency="VND",
        subtotal_minor=total_minor,
        discount_minor=0,
        shipping_fee_minor=0,
        total_minor=total_minor,
    )


def test_admin_customers_returns_completed_spend_vip_tier_and_default_zero_state():
    service, engine = _memory_service()
    admin_user = User(id=99, email="admin@example.com", password="x", role="admin")
    customer_user = User(id=100, email="cust@example.com", password="x", role="customer")

    with Session(engine) as session:
        session.add_all([
            VipTier(code="MEMBER", min_completed_spend_minor=0),
            VipTier(code="VIP1", min_completed_spend_minor=10_000_000),
        ])
        vip_buyer = User(email="vip@example.com", password="x", full_name="Nguyễn VIP", role="customer")
        new_buyer = User(email="new@example.com", password="x", full_name="Trần Mới", role="customer")
        unpaid_buyer = User(email="unpaid@example.com", password="x", full_name="Lê Chưa Trả", role="customer")
        staff = User(email="staff@example.com", password="x", full_name="Admin", role="admin")
        session.add_all([vip_buyer, new_buyer, unpaid_buyer, staff])
        session.flush()

        session.add_all([
            _order(vip_buyer.id, "CG-VIP-1", "COMPLETED", 12_000_000),
            _order(vip_buyer.id, "CG-VIP-2", "PENDING_PAYMENT", 5_000_000),
            _order(unpaid_buyer.id, "CG-UNP-1", "PENDING_PAYMENT", 15_000_000),
            _order(unpaid_buyer.id, "CG-CAN-1", "CANCELLED", 20_000_000),
        ])
        session.commit()
        vip_id, new_id, unpaid_id, staff_id = vip_buyer.id, new_buyer.id, unpaid_buyer.id, staff.id

    with container.admin_customer_service.override(service):
        client = TestClient(app)
        try:
            # Auth guard
            assert client.get(URL).status_code == 401
            app.dependency_overrides[get_current_user] = lambda: customer_user
            assert client.get(URL).status_code == 403

            app.dependency_overrides[get_admin_user] = lambda: admin_user

            # Search by email returns completed spend + VIP1 tier
            found = client.get(URL, params={"q": "vip@example.com"})
            assert found.status_code == 200, found.text
            data = found.json()["data"]
            assert data["total"] == 1
            item = data["items"][0]
            assert item["id"] == vip_id
            assert item["order_count"] == 2
            assert item["total_spent_minor"] == 12_000_000
            assert item["vip_tier"]["code"] == "VIP1"

            # Customer with 0 orders returns 0 spend and default MEMBER tier
            zero = client.get(f"{URL}/{new_id}").json()["data"]
            assert zero["order_count"] == 0
            assert zero["total_spent_minor"] == 0
            assert zero["vip_tier"]["code"] == "MEMBER"

            # Pending/cancelled orders never count toward spend or VIP tier
            unpaid = client.get(f"{URL}/{unpaid_id}").json()["data"]
            assert unpaid["order_count"] == 2
            assert unpaid["total_spent_minor"] == 0
            assert unpaid["vip_tier"]["code"] == "MEMBER"

            # Non-customer / missing ID -> 404
            assert client.get(f"{URL}/{staff_id}").status_code == 404
            assert client.get(f"{URL}/99999").status_code == 404
        finally:
            app.dependency_overrides.clear()
