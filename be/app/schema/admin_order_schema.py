"""Request and response contracts for VH05 admin order search and detail."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.schema.order_schema import (
    CustomerOrderDetailResponse,
    OrderSummaryResponse,
)

MAX_INT32 = 2_147_483_647

OrderLifecycleStatus = Literal[
    "PENDING_PAYMENT",
    "PAID",
    "PROCESSING",
    "SHIPPING",
    "COMPLETED",
    "CANCELLED",
]


class AdminOrderFilters(BaseModel):
    q: str | None = Field(default=None, max_length=100)
    status: OrderLifecycleStatus | None = None
    customer_id: int | None = Field(default=None, ge=1, le=MAX_INT32)
    page: int = Field(default=1, ge=1, le=MAX_INT32)
    page_size: int = Field(default=20, ge=1, le=100)

    @field_validator("q", mode="before")
    @classmethod
    def normalize_q(cls, value: object) -> object:
        if not isinstance(value, str):
            return value
        trimmed = value.strip()
        return trimmed or None

    @field_validator("status", mode="before")
    @classmethod
    def normalize_status(cls, value: object) -> object:
        if not isinstance(value, str):
            return value
        trimmed = value.strip()
        return trimmed.upper() if trimmed else None


class AdminOrderCustomerSummary(BaseModel):
    id: int
    email: str | None
    full_name: str | None


class AdminOrderSummaryResponse(OrderSummaryResponse):
    recipient_name: str
    customer: AdminOrderCustomerSummary


class AdminOrderPage(BaseModel):
    items: list[AdminOrderSummaryResponse]
    page: int
    page_size: int
    total: int


class AdminOrderDetailResponse(CustomerOrderDetailResponse):
    can_cancel: bool
    customer: AdminOrderCustomerSummary


class AdminOrderHistoryEntry(BaseModel):
    previous_status: OrderLifecycleStatus
    next_status: OrderLifecycleStatus
    changed_at: datetime
    changed_by_user_id: int
    changed_by_name: str | None
    reason: str | None
