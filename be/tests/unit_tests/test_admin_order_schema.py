import pytest
from pydantic import ValidationError

from app.schema.admin_order_schema import AdminOrderFilters


def test_filters_defaults_and_normalization():
    defaults = AdminOrderFilters()
    assert defaults.q is None
    assert defaults.status is None
    assert defaults.page == 1
    assert defaults.page_size == 20

    normalized = AdminOrderFilters(
        q="  DEMO-123  ",
        status="  paid  ",
        page=2,
        page_size=50,
    )
    assert normalized.q == "DEMO-123"
    assert normalized.status == "PAID"
    assert normalized.page == 2
    assert normalized.page_size == 50

    blank = AdminOrderFilters(q="   ", status="   ")
    assert blank.q is None
    assert blank.status is None


@pytest.mark.parametrize(
    "raw_status,expected",
    [
        ("pending_payment", "PENDING_PAYMENT"),
        ("PAID", "PAID"),
        ("Processing", "PROCESSING"),
        ("shipping", "SHIPPING"),
        ("COMPLETED", "COMPLETED"),
        ("cancelled", "CANCELLED"),
    ],
)
def test_filters_accept_all_lifecycle_statuses_case_insensitively(raw_status, expected):
    parsed = AdminOrderFilters(status=raw_status)
    assert parsed.status == expected


@pytest.mark.parametrize(
    "kwargs",
    [
        {"status": "UNKNOWN"},
        {"status": "canceled"},
        {"q": "a" * 101},
        {"page": 0},
        {"page": -1},
        {"page_size": 0},
        {"page_size": 101},
    ],
)
def test_filters_reject_invalid_inputs(kwargs):
    with pytest.raises(ValidationError):
        AdminOrderFilters(**kwargs)
