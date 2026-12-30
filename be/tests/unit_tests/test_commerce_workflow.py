"""Kiểm tra nghiệp vụ bằng SQLite tạm; không thay thế test khóa PostgreSQL."""
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
from sqlmodel import SQLModel

from app.core.dependencies import get_admin_user, get_current_user
from app.core.exceptions_handler import ConflictError
from app.main import app, container
from app.model import shop
from app.repository.admin_product_repository import AdminProductRepository
from app.repository.order_repository import OrderRepository
from app.repository.product_repository import ProductRepository
from app.repository.promotion_repository import PromotionRepository
from app.schema.admin_commerce_schema import BulkStock, GroupInput, TierInput
from app.schema.admin_product_schema import ProductEditorCreate, ProductEditorUpdate
from app.schema.promotion_schema import PromotionCreate, PromotionPatch, PromotionPreview
from app.services.admin_commerce_service import AdminCommerceService
from app.services.admin_product_service import AdminProductService
from app.services.checkout_pricing import price_checkout
from app.services.promotion_service import PromotionService


@pytest.fixture
def local_store(monkeypatch):
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def functions(conn, _):
        conn.create_function("btrim", 1, lambda value: value.strip() if value is not None else None, deterministic=True)
        conn.execute("PRAGMA foreign_keys=ON")

    tables = {obj.__table__ for name in shop.__all__ if hasattr(obj := getattr(shop, name), "__table__")}
    SQLModel.metadata.create_all(engine, tables=list(tables))
    class LocalSession(Session):
        pass

    @event.listens_for(LocalSession, "loaded_as_persistent")
    def restore_sqlite_timezone(session, row):
        if isinstance(row, shop.Promotion):
            for field in ("starts_at", "ends_at"):
                value = getattr(row, field)
                if value is not None and value.tzinfo is None:
                    setattr(row, field, value.replace(tzinfo=timezone.utc))

    factory = lambda: LocalSession(engine, expire_on_commit=False)
    with factory() as session, session.begin():
        session.add(shop.Category(id=1, name="Phụ kiện", slug="phu-kien"))
        session.add(shop.User(id=1, email="admin@test.invalid", password="test", role="admin"))
        session.add(shop.User(id=2, email="customer@test.invalid", password="test", role="customer"))
    monkeypatch.setattr(OrderRepository, "database_time", staticmethod(lambda session: datetime.now(timezone.utc)))
    yield factory
    engine.dispose()


def product_service(factory):
    return AdminProductService(AdminProductRepository(), factory)


def create_product(service):
    return service.save_editor(None, ProductEditorCreate(
        name="Mũ", slug="mu", category_id=1, product_type="accessory",
        description="Mũ đi xe", variants=[dict(
            sku=f"MU-{index}", options={"Size": "L", "Màu sắc": "Đỏ", "Vật liệu": material},
            image_urls=[f"/mu-{index}.jpg"], color_hex="#ff0000",
            unit_price_minor=price, on_hand=5, is_active=True,
        ) for index, material, price in [(1, "Nhựa", 100), (2, "Carbon", 200)]],
    ), 1)


def test_editor_atomic_rollback_versions_and_bulk_stock(local_store):
    service = product_service(local_store)
    product = create_product(service)
    with local_store() as session, session.begin():
        session.get(shop.Inventory, product.variants[1].id).reserved = 3
    original = service.editor(product.id).model_dump()
    rows = [v.model_dump() for v in product.variants]
    rows[0]["unit_price_minor"] = 999
    rows[1]["on_hand"] = 1
    with pytest.raises(ConflictError):
        service.save_editor(product.id, ProductEditorUpdate(version=product.version, variants=rows), 1)
    assert service.editor(product.id).model_dump() == original
    rows[1]["on_hand"] = 4
    rows[0]["sku"], rows[1]["sku"] = rows[1]["sku"], rows[0]["sku"]
    saved = service.save_editor(product.id, ProductEditorUpdate(version=product.version, variants=rows), 1)
    assert [v.id for v in saved.variants] == [v.id for v in product.variants]
    assert [v.unit_price_minor for v in saved.variants] == [999, 200]
    with pytest.raises(ConflictError):
        service.save_editor(product.id, ProductEditorUpdate(version=product.version, name="Cũ"), 1)
    commerce = AdminCommerceService(local_store)
    with pytest.raises(ConflictError):
        commerce.bulk_stock(BulkStock(items=[{"sku": rows[0]["sku"], "on_hand": 50},
                                             {"sku": rows[1]["sku"], "on_hand": 1}]))
    assert service.editor(product.id) == saved
    commerce.bulk_stock(BulkStock(items=[{"sku": rows[0]["sku"], "on_hand": 50}]))
    assert service.editor(product.id).version > saved.version


def test_groups_tiers_notes_and_admin_http(local_store):
    service = AdminCommerceService(local_store)
    group = service.group(GroupInput(name="Khách thân thiết"))
    assert service.assign_group(2, group.id)["group_id"] == group.id
    tier = service.tier(TierInput(code="Vàng", min_completed_spend_minor=1000))
    assert service.tiers()[0].id == tier.id
    with container.admin_commerce_service.override(service):
        with TestClient(app) as client:
            try:
                assert client.get("/api/v1/customer-groups").status_code == 404
                assert client.get("/api/v1/admin/customer-groups").status_code == 401
                app.dependency_overrides[get_current_user] = lambda: shop.User(id=2, role="customer")
                assert client.get("/api/v1/admin/customer-groups").status_code == 403
                app.dependency_overrides[get_admin_user] = lambda: shop.User(id=1, role="admin")
                url = "/api/v1/admin/customers/2/notes"
                assert client.post(url, json={"body": " "}).status_code == 422
                response = client.post(url, json={"body": "Gọi sau 17 giờ"})
                assert response.status_code == 201, response.text
                assert response.json()["data"]["admin_id"] == 1
                assert client.get(url).json()["data"][0]["body"] == "Gọi sau 17 giờ"
                assert client.post("/api/v1/admin/customers/999/notes", json={"body": "Ghi chú"}).status_code == 404
            finally:
                app.dependency_overrides.clear()
    service.group(None, group.id)
    with local_store() as session:
        assert session.get(shop.User, 2).group_id is None


def test_targeted_promotion_preview_matches_checkout(local_store):
    product = create_product(product_service(local_store))
    promotions = PromotionService(PromotionRepository(local_store))
    now = datetime.now(timezone.utc)
    target = product.variants[0].id
    offer = promotions.create(PromotionCreate(
        name="Ưu đãi SKU", discount_value=5000, starts_at=now-timedelta(days=1),
        ends_at=now+timedelta(days=1), product_ids=[product.id], variant_ids=[target],
    ), now)
    assert offer.variant_ids == [target]
    preview = PromotionPreview(customer_id=2, items=[{"variant_id": v.id, "quantity": 2} for v in product.variants])
    result = promotions.preview(preview)
    assert (result.subtotal_minor, result.discount_minor, result.total_minor) == (600, 100, 500)
    with local_store() as session:
        sources = PromotionRepository.preview_sources(session, [v.id for v in product.variants])
        quotes = ProductRepository._sale_quotes(session, [source.variant for source in sources.values()])
        assert quotes[target][0] == 50
        assert quotes[product.variants[1].id][0] == 0
        actual = price_checkout(session, 2, sources, {v.id: 2 for v in product.variants})
        assert actual.discount_minor == result.discount_minor
        assert actual.discounts == result.discounts
    tier = AdminCommerceService(local_store).tier(TierInput(code="VIP", min_completed_spend_minor=0))
    vip = promotions.create(PromotionCreate(
        name="VIP tự động", kind="vip", vip_tier_id=tier.id, discount_value=2000,
        starts_at=now-timedelta(days=1), ends_at=now+timedelta(days=1),
    ), now)
    result = promotions.preview(preview)
    assert result.discount_minor == 120
    assert result.discounts[0].promotion_id == vip.id
    assert {p.id for p in promotions.list_admin(1, 100, now).items} == {offer.id, vip.id}
    promotions.update(offer.id, PromotionPatch(variant_ids=[]), now)
    assert promotions.preview(preview).discount_minor == 300


def test_editor_and_preview_http_contract(local_store):
    service = product_service(local_store)
    product = create_product(service)
    promotions = PromotionService(PromotionRepository(local_store))
    with container.admin_product_service.override(service), container.promotion_service.override(promotions):
        try:
            app.dependency_overrides[get_admin_user] = lambda: shop.User(id=1, role="admin")
            with TestClient(app) as client:
                url = f"/api/v1/admin/products/{product.id}"
                detail = client.get(url + "/editor")
                assert detail.status_code == 200, detail.text
                assert detail.json()["data"]["variants"][0]["options"]["Vật liệu"] == "Nhựa"
                updated = client.patch(url + "/with-variants", json={"version": product.version, "description": "Mới"})
                assert updated.status_code == 200, updated.text
                assert updated.json()["data"]["description"] == "Mới"
                assert client.patch(url + "/with-variants", json={"version": product.version}).status_code == 409
                assert client.patch(url + "/with-variants", json={"description": "Thiếu phiên bản"}).status_code == 422
                assert client.patch(url, json={"unit_price_minor": 999}).status_code == 409
                preview = client.post("/api/v1/admin/promotions/preview", json={
                    "customer_id": 2, "items": [{"variant_id": product.variants[0].id, "quantity": 2}],
                })
                assert preview.status_code == 200, preview.text
                assert preview.json()["data"]["total_minor"] == 200
        finally:
            app.dependency_overrides.clear()


def test_new_openapi_contracts():
    paths = app.openapi()["paths"]
    for path, method in [
        ("/admin/products/{product_id}/editor", "get"),
        ("/admin/products/with-variants", "post"),
        ("/admin/products/{product_id}/with-variants", "patch"),
        ("/admin/dashboard/analytics", "get"),
        ("/admin/inventory/bulk", "post"),
        ("/admin/promotions/preview", "post"),
    ]:
        assert method in paths["/api/v1" + path]
