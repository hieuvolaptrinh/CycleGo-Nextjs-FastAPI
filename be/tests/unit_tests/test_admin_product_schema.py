from decimal import Decimal

import pytest
from pydantic import ValidationError

from app.schema.admin_product_schema import (
    AdminBicycleSpecsInput,
    AdminProductCreate,
    AdminProductUpdate,
)


def test_create_bicycle_and_accessory_trims_and_validates():
    bike = AdminProductCreate(
        name="  Trail Pro X2  ",
        slug="trail-pro-x2",
        category_id=1,
        brand_id=2,
        product_type="bicycle",
        unit_price_minor=5_500_000,
        initial_stock=3,
        bicycle_specs=AdminBicycleSpecsInput(
            wheel_size_inches=Decimal("29"),
            frame_material="  Nhôm  ",
            brake_type="Phanh đĩa thủy lực",
            gear_count=21,
        ),
        image_urls=["  https://cdn.example.com/bike.jpg  ", "/images/bike-2.png"],
    )
    assert bike.name == "Trail Pro X2"
    assert bike.bicycle_specs is not None
    assert bike.bicycle_specs.frame_material == "Nhôm"
    assert bike.image_urls == ["https://cdn.example.com/bike.jpg", "/images/bike-2.png"]

    helmet = AdminProductCreate(
        name="Mũ bảo hiểm Aero",
        slug="mu-bao-hiem-aero",
        category_id=2,
        product_type="accessory",
        unit_price_minor=450_000,
    )
    assert helmet.brand_id is None
    assert helmet.bicycle_specs is None


@pytest.mark.parametrize(
    "payload",
    [
        {"slug": "missing-name", "category_id": 1, "product_type": "accessory", "unit_price_minor": 100_000},
        {"name": "   ", "slug": "blank-name", "category_id": 1, "product_type": "accessory", "unit_price_minor": 100_000},
        {"name": "Missing Price", "slug": "missing-price", "category_id": 1, "product_type": "accessory"},
        {"name": "Negative Price", "slug": "neg-price", "category_id": 1, "product_type": "accessory", "unit_price_minor": -1},
        {"name": "Bad Slug", "slug": "Bad_Slug", "category_id": 1, "product_type": "accessory", "unit_price_minor": 100_000},
        {
            "name": "Accessory With Specs",
            "slug": "acc-specs",
            "category_id": 1,
            "product_type": "accessory",
            "unit_price_minor": 100_000,
            "bicycle_specs": {"wheel_size_inches": 29},
        },
        {
            "name": "Bad Image URL",
            "slug": "bad-img",
            "category_id": 1,
            "product_type": "accessory",
            "unit_price_minor": 100_000,
            "image_urls": ["javascript:alert(1)"],
        },
        {
            "name": "Extra Field",
            "slug": "extra-field",
            "category_id": 1,
            "product_type": "accessory",
            "unit_price_minor": 100_000,
            "unexpected": True,
        },
    ],
)
def test_create_rejects_invalid_payloads(payload):
    with pytest.raises(ValidationError):
        AdminProductCreate(**payload)


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"name": None},
        {"slug": None},
        {"category_id": None},
        {"is_active": None},
        {"unit_price_minor": None},
        {"image_urls": None},
        {"unit_price_minor": -50},
    ],
)
def test_update_rejects_empty_null_or_negative_fields(payload):
    with pytest.raises(ValidationError):
        AdminProductUpdate(**payload)


def test_update_allows_clearing_nullable_brand_and_specs():
    patch = AdminProductUpdate(brand_id=None, bicycle_specs=None)
    assert patch.model_fields_set == {"brand_id", "bicycle_specs"}
    assert patch.brand_id is None
    assert patch.bicycle_specs is None
