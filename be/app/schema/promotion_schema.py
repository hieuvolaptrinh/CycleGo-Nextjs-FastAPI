"""Requests and responses for sale promotions (admin CRUD and public price list)."""

from datetime import datetime
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schema.order_schema import OrderSnapshotItemCreate, OrderDiscountInfo, NotAppliedPromotionInfo

PromotionStatus = Literal["inactive", "upcoming", "active", "expired"]
MAX_BASIS_POINTS = 10_000


def window_error(starts_at: datetime, ends_at: datetime) -> str | None:
    if starts_at.tzinfo is None or ends_at.tzinfo is None:
        return "starts_at and ends_at must include a timezone"
    if ends_at <= starts_at:
        return "ends_at must be after starts_at"
    return None


PromotionKind = Literal["sale", "combo", "vip"]
DiscountType = Literal["percent", "fixed"]
MIN_COMBO_PRODUCTS = 2
MAX_MIN_QUANTITY = 100


def discount_error(kind: str, discount_type: str, discount_value: int) -> str | None:
    if kind == "sale" and discount_type != "percent":
        return "sale must use percent discount"
    if kind == "combo" and discount_type != "fixed":
        return "combo must use fixed discount"
    if discount_type == "percent" and discount_value > MAX_BASIS_POINTS:
        return f"percent discount_value must be between 1 and {MAX_BASIS_POINTS}"
    return None


class PromotionCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    kind: PromotionKind = "sale"
    discount_type: DiscountType | None = None
    discount_value: int = Field(ge=1)
    starts_at: datetime
    ends_at: datetime
    is_active: bool = True
    product_ids: list[int] = Field(default_factory=list, max_length=500)
    variant_ids: list[int] = Field(default_factory=list, max_length=500)
    vip_tier_id: int | None = Field(default=None, gt=0)
    min_quantity: int = Field(default=1, ge=1, le=MAX_MIN_QUANTITY)

    @model_validator(mode="after")
    def validate_payload(self) -> Self:
        if (self.kind == "vip") != (self.vip_tier_id is not None):
            raise ValueError("Ưu đãi VIP cần hạng VIP và chỉ VIP được gán hạng")
        if self.kind != "vip" and not self.product_ids:
            raise ValueError("Cần chọn sản phẩm áp dụng")
        if len(set(self.variant_ids)) != len(self.variant_ids) or any(v <= 0 for v in self.variant_ids):
            raise ValueError("Mã biến thể phải dương và không trùng")
        self.discount_type = self.discount_type or ("fixed" if self.kind == "combo" else "percent")
        message = window_error(self.starts_at, self.ends_at)
        if message:
            raise ValueError(message)
        if len(set(self.product_ids)) != len(self.product_ids):
            raise ValueError("product_ids must be unique")
        if self.kind == "combo" and len(self.product_ids) < MIN_COMBO_PRODUCTS:
            raise ValueError("combo needs at least 2 products")
        message = discount_error(self.kind, self.discount_type, self.discount_value)
        if message:
            raise ValueError(message)
        return self


class PromotionPatch(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    discount_value: int | None = Field(default=None, ge=1)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool | None = None
    product_ids: list[int] | None = Field(default=None, max_length=500)
    variant_ids: list[int] | None = Field(default=None, max_length=500)
    vip_tier_id: int | None = Field(default=None, gt=0)
    min_quantity: int | None = Field(default=None, ge=1, le=MAX_MIN_QUANTITY)

    @model_validator(mode="after")
    def validate_payload(self) -> Self:
        if self.variant_ids is not None and (len(set(self.variant_ids)) != len(self.variant_ids) or any(v <= 0 for v in self.variant_ids)):
            raise ValueError("Mã biến thể phải dương và không trùng")
        if self.product_ids is not None and len(set(self.product_ids)) != len(self.product_ids):
            raise ValueError("product_ids must be unique")
        return self


class PromotionAdminInfo(BaseModel):
    id: int
    name: str
    kind: PromotionKind
    discount_type: DiscountType
    discount_value: int
    starts_at: datetime
    ends_at: datetime | None
    is_active: bool
    product_ids: list[int]
    variant_ids: list[int] = []
    vip_tier_id: int | None = None
    min_quantity: int
    status: PromotionStatus


class PromotionAdminPage(BaseModel):
    items: list[PromotionAdminInfo]
    page: int
    page_size: int
    total: int


class VariantPrice(BaseModel):
    product_slug: str
    product_name: str
    product_type: Literal["bicycle", "accessory"]
    image_url: str | None
    in_stock: bool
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


class PromotionPreview(BaseModel):
    model_config = ConfigDict(extra="forbid")
    customer_id: int = Field(gt=0)
    items: list[OrderSnapshotItemCreate] = Field(min_length=1, max_length=500)

    @model_validator(mode="after")
    def unique_variants(self):
        if len({item.variant_id for item in self.items}) != len(self.items):
            raise ValueError("Mã biến thể không được trùng")
        return self


class PromotionPreviewResponse(BaseModel):
    subtotal_minor: int
    discount_minor: int
    total_minor: int
    discounts: list[OrderDiscountInfo]
    not_applied: list[NotAppliedPromotionInfo]
