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
