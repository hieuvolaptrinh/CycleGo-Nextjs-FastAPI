import pytest
from pydantic import ValidationError

from app.schema.admin_inventory_schema import (
    AdminInventoryUpdate,
    AdminVariantCreate,
    AdminVariantUpdate,
)


def test_variant_create_trims_and_sets_defaults():
    created = AdminVariantCreate(
        sku="  DEMO-X1-L-RED  ",
        size=" L ",
        color=" Red ",
        unit_price_minor=4_800_000,
    )
    assert created.sku == "DEMO-X1-L-RED"
    assert created.size == "L"
    assert created.color == "Red"
    assert created.unit_price_minor == 4_800_000
    assert created.on_hand == 0
    assert created.is_active is True


@pytest.mark.parametrize(
    "payload",
    [
        {"unit_price_minor": -1},
        {"unit_price_minor": 100_000, "on_hand": -1},
        {"unit_price_minor": True},
        {"unit_price_minor": 100_000, "on_hand": False},
        {"unit_price_minor": 100_000, "sku": "   "},
        {"unit_price_minor": 100_000, "size": "   "},
        {"unit_price_minor": 100_000, "color": ""},
        {"unit_price_minor": 100_000, "extra": 1},
    ],
)
def test_variant_create_rejects_invalid_payloads(payload):
    with pytest.raises(ValidationError):
        AdminVariantCreate(**payload)


def test_variant_update_allows_partial_and_clearing_nullable_options():
    updated = AdminVariantUpdate(size=None, color=None, unit_price_minor=5_000_000)
    assert updated.size is None
    assert updated.color is None
    assert updated.unit_price_minor == 5_000_000


@pytest.mark.parametrize(
    "payload",
    [
        {},
        {"sku": None},
        {"unit_price_minor": None},
        {"is_active": None},
        {"unit_price_minor": -100},
        {"unit_price_minor": True},
        {"size": "  "},
        {"color": ""},
        {"on_hand": 5},
    ],
)
def test_variant_update_rejects_invalid_payloads(payload):
    with pytest.raises(ValidationError):
        AdminVariantUpdate(**payload)


def test_inventory_update_validates_non_negative_integer():
    assert AdminInventoryUpdate(on_hand=0).on_hand == 0
    assert AdminInventoryUpdate(on_hand=5).on_hand == 5

    for invalid in ({"on_hand": -1}, {"on_hand": True}, {"on_hand": 1, "reserved": 0}):
        with pytest.raises(ValidationError):
            AdminInventoryUpdate(**invalid)
