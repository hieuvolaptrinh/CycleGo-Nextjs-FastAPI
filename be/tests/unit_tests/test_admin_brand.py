from contextlib import contextmanager

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.core.dependencies import get_admin_user, get_current_user
from app.core.exceptions_handler import ConflictError, NotFoundError
from app.main import app, container
from app.model.brand import Brand
from app.model.category import Category
from app.model.product import Product
from app.model.user import User
from app.repository.admin_brand_repository import AdminBrandRepository
from app.schema.admin_brand_schema import AdminBrandCreate, AdminBrandUpdate
from app.services.admin_brand_service import AdminBrandService

URL = "/api/v1/admin/brands"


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

    for model in (Category, Brand, Product):
        model.__table__.create(engine)

    @contextmanager
    def session_factory():
        with Session(engine) as session:
            yield session

    return AdminBrandService(AdminBrandRepository(), session_factory), engine


def test_brand_schema_validates_name_slug_and_logo_url():
    created = AdminBrandCreate(name="  Giant Bicycles  ", slug="giant-bicycles")
    assert created.name == "Giant Bicycles"
    assert created.logo_url is None

    for bad in [
        {"name": "   ", "slug": "giant"},
        {"name": "Giant", "slug": "Giant-1"},
        {"name": "Giant", "slug": "giant", "logo_url": "javascript:alert(1)"},
        {"name": "Giant", "slug": "giant", "extra": True},
    ]:
        with pytest.raises(ValidationError):
            AdminBrandCreate(**bad)

    for bad_patch in [{}, {"name": None}, {"slug": None}, {"name": " "}]:
        with pytest.raises(ValidationError):
            AdminBrandUpdate(**bad_patch)


def test_brand_service_crud_duplicate_block_search_and_in_use_delete(monkeypatch):
    service, engine = _memory_service()
    audit = []
    monkeypatch.setattr(
        "app.services.admin_brand_service.log_admin_change",
        lambda *args: audit.append(args),
    )

    giant = service.create(AdminBrandCreate(name="Giant", slug="giant"), admin_id=7)
    trek = service.create(AdminBrandCreate(name="Trek", slug="trek"), admin_id=7)
    assert giant.product_count == 0

    # Duplicate name (case/whitespace insensitive) or slug -> 409 ConflictError
    with pytest.raises(ConflictError):
        service.create(AdminBrandCreate(name="  gIaNt  ", slug="giant-2"), admin_id=7)
    with pytest.raises(ConflictError):
        service.create(AdminBrandCreate(name="Other", slug="trek"), admin_id=7)

    # Update name/slug and reject duplicate on update
    updated = service.update(trek.id, AdminBrandUpdate(name="Trek Bikes"), admin_id=7)
    assert updated.name == "Trek Bikes" and updated.slug == "trek"
    with pytest.raises(ConflictError):
        service.update(trek.id, AdminBrandUpdate(name="GIANT"), admin_id=7)
    with pytest.raises(NotFoundError):
        service.update(99999, AdminBrandUpdate(name="Ghost"), admin_id=7)

    # Search by name and slug
    assert [b.slug for b in service.list_brands(q="bikes")] == ["trek"]
    assert [b.slug for b in service.list_brands(q="GIANT")] == ["giant"]

    # Attach product to Giant -> delete must fail with 409
    with Session(engine) as session:
        cat = Category(name="Xe", slug="xe")
        session.add(cat)
        session.flush()
        session.add(Product(category_id=cat.id, brand_id=giant.id, name="Escape 3", slug="escape-3", product_type="bicycle"))
        session.commit()

    with pytest.raises(ConflictError) as exc_info:
        service.delete(giant.id, admin_id=7)
    assert "1" in str(exc_info.value.detail)
    assert exc_info.value.errors == [{"field": "brand_id", "message": "brand_has_products"}]

    # Empty brand deletes cleanly
    deleted = service.delete(trek.id, admin_id=7)
    assert deleted == {"id": trek.id, "deleted": True}
    remaining = service.list_brands()
    assert len(remaining) == 1 and remaining[0].id == giant.id and remaining[0].product_count == 1
    assert [entry[1] for entry in audit] == ["create", "create", "update", "delete"]
    assert all(entry[2] == "brand" for entry in audit)


def test_brand_endpoints_enforce_permissions_and_return_list_contract():
    service, _engine = _memory_service()
    admin_user = User(id=1, email="admin@example.com", password="x", role="admin")
    customer_user = User(id=2, email="customer@example.com", password="x", role="customer")

    with container.admin_brand_service.override(service):
        client = TestClient(app)
        try:
            assert client.get(URL).status_code == 401
            assert client.post(URL, json={"name": "Giant", "slug": "giant"}).status_code == 401

            app.dependency_overrides[get_current_user] = lambda: customer_user
            assert client.get(URL).status_code == 403
            assert client.post(URL, json={"name": "Giant", "slug": "giant"}).status_code == 403

            app.dependency_overrides[get_admin_user] = lambda: admin_user
            created = client.post(URL, json={"name": "Cannondale", "slug": "cannondale"})
            assert created.status_code == 200, created.text
            brand_id = created.json()["data"]["id"]

            listed = client.get(URL)
            assert listed.status_code == 200
            assert isinstance(listed.json()["data"], list)
            assert listed.json()["data"][0]["slug"] == "cannondale"

            dup = client.post(URL, json={"name": "cannondale", "slug": "cannondale-2"})
            assert dup.status_code == 409

            patched = client.patch(f"{URL}/{brand_id}", json={"name": "Cannondale Pro"})
            assert patched.status_code == 200
            assert patched.json()["data"]["name"] == "Cannondale Pro"

            deleted = client.delete(f"{URL}/{brand_id}")
            assert deleted.status_code == 200
            assert client.get(URL).json()["data"] == []
        finally:
            app.dependency_overrides.clear()
