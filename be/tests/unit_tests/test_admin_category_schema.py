import pytest
from pydantic import ValidationError

from app.schema.admin_category_schema import AdminCategoryCreate, AdminCategoryUpdate


def test_create_trims_names_and_accepts_vietnamese():
    result = AdminCategoryCreate(name="  Xe địa hình  ", slug="xe-dia-hinh")
    assert result.name == "Xe địa hình"


@pytest.mark.parametrize("payload", [
    {"name": "   ", "slug": "xe"},
    {"name": "Xe", "slug": "../xe"},
    {"name": "Xe", "slug": "xe", "is_admin": True},
])
def test_create_rejects_invalid_fields(payload):
    with pytest.raises(ValidationError):
        AdminCategoryCreate(**payload)


@pytest.mark.parametrize("payload", [{}, {"name": None}, {"slug": None}, {"name": " "}])
def test_patch_rejects_empty_or_null_fields(payload):
    with pytest.raises(ValidationError):
        AdminCategoryUpdate(**payload)


def test_patch_preserves_omitted_fields():
    assert AdminCategoryUpdate(name="Xe").model_dump(exclude_unset=True) == {"name": "Xe"}


def test_audit_contains_only_operation_and_identifiers():
    from loguru import logger
    from app.util.admin_audit import log_admin_change

    records = []
    sink = logger.add(lambda message: records.append(message.record))
    try:
        log_admin_change(10, "update", "category", 20)
    finally:
        logger.remove(sink)
    assert records[0]["extra"] == {
        "admin_id": 10, "action": "update", "resource": "category", "record_id": 20,
    }
    assert records[0]["message"] == "Admin 10 update category 20"


def test_category_repository_search_filters_name_and_slug_with_pagination():
    from sqlalchemy import create_engine, event
    from sqlalchemy.orm import Session

    from app.model.category import Category
    from app.model.product import Product
    from app.repository.admin_category_repository import AdminCategoryRepository

    engine = create_engine("sqlite:///:memory:")

    @event.listens_for(engine, "connect")
    def _register_btrim(dbapi_connection, _connection_record):
        dbapi_connection.create_function(
            "btrim",
            1,
            lambda value: value.strip() if isinstance(value, str) else value,
            deterministic=True,
        )

    Category.__table__.create(engine)
    Product.__table__.create(engine)

    with Session(engine) as session:
        session.add_all([
            Category(name="Alpha Bike", slug="alpha-bike"),
            Category(name="Beta Gear", slug="beta-gear"),
            Category(name="Zeta Helmet 100%", slug="zeta-helmet"),
        ])
        session.commit()

        repo = AdminCategoryRepository()
        page_1 = repo.list_categories(session, page=1, page_size=2)
        assert page_1.total == 3
        assert len(page_1.items) == 2

        by_name = repo.list_categories(session, page=1, page_size=2, q="  ZETA  ")
        assert by_name.total == 1
        assert [item.slug for item in by_name.items] == ["zeta-helmet"]

        by_slug = repo.list_categories(session, page=1, page_size=2, q="BETA-GEAR")
        assert by_slug.total == 1
        assert [item.slug for item in by_slug.items] == ["beta-gear"]

        literal_percent = repo.list_categories(session, page=1, page_size=2, q="100%")
        assert literal_percent.total == 1
        assert [item.slug for item in literal_percent.items] == ["zeta-helmet"]

        blank = repo.list_categories(session, page=1, page_size=2, q="   ")
        assert blank.total == 3
