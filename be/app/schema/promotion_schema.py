"""Requests and responses for sale promotions (admin CRUD and public price list)."""

from datetime import datetime
from typing import Literal, Self

from pydantic import BaseModel, Field, model_validator

PromotionStatus = Literal["inactive", "upcoming", "active", "expired"]
MAX_BASIS_POINTS = 10_000


def window_error(starts_at: datetime, ends_at: datetime) -> str | None:
    if starts_at.tzinfo is None or ends_at.tzinfo is None:
        return "starts_at and ends_at must include a timezone"
    if ends_at <= starts_at:
        return "ends_at must be after starts_at"
    return None


class PromotionCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    discount_type: Literal["percent"] = "percent"
    discount_value: int = Field(ge=1, le=MAX_BASIS_POINTS)
    starts_at: datetime
    ends_at: datetime
    is_active: bool = True
    product_ids: list[int] = Field(min_length=1)

    @model_validator(mode="after")
    def validate_payload(self) -> Self:
        message = window_error(self.starts_at, self.ends_at)
        if message:
            raise ValueError(message)
        if len(set(self.product_ids)) != len(self.product_ids):
            raise ValueError("product_ids must be unique")
        return self


class PromotionPatch(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    discount_value: int | None = Field(default=None, ge=1, le=MAX_BASIS_POINTS)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool | None = None
    product_ids: list[int] | None = Field(default=None, min_length=1)

    @model_validator(mode="after")
    def validate_payload(self) -> Self:
        if self.product_ids is not None and len(set(self.product_ids)) != len(self.product_ids):
            raise ValueError("product_ids must be unique")
        return self


class PromotionAdminInfo(BaseModel):
    id: int
    name: str
    kind: Literal["sale"] = "sale"
    discount_type: Literal["percent"]
    discount_value: int
    starts_at: datetime
    ends_at: datetime
    is_active: bool
    product_ids: list[int]
    status: PromotionStatus


class PromotionAdminPage(BaseModel):
    items: list[PromotionAdminInfo]
    page: int
    page_size: int
    total: int


class VariantPrice(BaseModel):
    product_id: int
    variant_id: int
    sku: str
    original_price_minor: int
    discount_minor: int
    final_price_minor: int


class PublicPromotion(BaseModel):
    id: int
    name: str
    starts_at: datetime
    ends_at: datetime
    variants: list[VariantPrice]
