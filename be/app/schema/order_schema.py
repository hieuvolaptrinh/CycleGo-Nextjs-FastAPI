"""Contracts for immutable order snapshots and admin lifecycle updates."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


MAX_IDENTIFIER = 2_147_483_647
MAX_QUANTITY = 10_000
MAX_MONEY_MINOR = 9_223_372_036_854_775_807
DeliveryMethod = Literal["standard", "express"]


class ShippingQuoteRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    address_id: int = Field(gt=0, le=MAX_IDENTIFIER)
    delivery_method: DeliveryMethod = "standard"


class ShippingQuoteResponse(ShippingQuoteRequest):
    currency: Literal["VND"] = "VND"
    shipping_fee_minor: int


class OrderDiscountInfo(BaseModel):
    promotion_id: int
    promotion_name: str
    promotion_kind: Literal["sale", "combo", "vip"]
    amount_minor: int


class CheckoutQuoteItem(BaseModel):
    variant_id: int
    sku: str
    product_name: str
    size: str | None
    color: str | None
    options: dict[str, str] = {}
    color_hex: str | None = None
    quantity: int
    unit_price_minor: int
    line_subtotal_minor: int


class NotAppliedPromotionInfo(BaseModel):
    promotion_id: int
    promotion_name: str
    promotion_kind: Literal["sale", "combo", "vip"]
    reason: Literal["vip_tier_not_reached", "combo_products_missing", "no_eligible_items", "lower_than_selected"]


class CheckoutQuoteResponse(ShippingQuoteResponse):
    quote_fingerprint: str = ""
    subtotal_minor: int
    discount_minor: int
    total_minor: int
    discounts: list[OrderDiscountInfo]
    not_applied: list[NotAppliedPromotionInfo] = []
    items: list[CheckoutQuoteItem]


class OrderSnapshotItemCreate(BaseModel):
    """A selected SKU and its quantity; prices are always read from the database."""

    variant_id: int = Field(gt=0, le=MAX_IDENTIFIER)
    quantity: int = Field(gt=0, le=MAX_QUANTITY)


class OrderSnapshotCreate(BaseModel):
    """Trusted server-side input for MC04, before a Checkout HTTP endpoint exists."""

    checkout_key: str = Field(min_length=1, max_length=128)
    recipient_name: str = Field(min_length=1, max_length=160)
    recipient_phone: str = Field(min_length=1, max_length=40)
    shipping_address_text: str = Field(min_length=1, max_length=1_000)
    discount_minor: int = Field(default=0, ge=0, le=MAX_MONEY_MINOR)
    shipping_fee_minor: int = Field(default=0, ge=0, le=MAX_MONEY_MINOR)
    delivery_method: DeliveryMethod = "standard"
    items: list[OrderSnapshotItemCreate] = Field(min_length=1)

    @field_validator(
        "checkout_key", "recipient_name", "recipient_phone", "shipping_address_text", mode="before"
    )
    @classmethod
    def strip_required_text(cls, value: str) -> str:
        if not isinstance(value, str) or not (text := value.strip()):
            raise ValueError("must not be blank")
        return text

    @model_validator(mode="after")
    def require_unique_variants(self) -> "OrderSnapshotCreate":
        variant_ids = [item.variant_id for item in self.items]
        if len(set(variant_ids)) != len(variant_ids):
            raise ValueError("items must not repeat a variant_id")
        return self


class OrderSnapshotItemResponse(BaseModel):
    variant_id: int
    sku_at_purchase: str
    product_name_at_purchase: str
    size_at_purchase: str | None
    color_at_purchase: str | None
    options_at_purchase: dict[str, str] = {}
    color_hex_at_purchase: str | None = None
    unit_price_minor: int
    quantity: int
    line_subtotal_minor: int


class OrderSnapshotResponse(BaseModel):
    id: int
    order_code: str
    status: str
    currency: str
    recipient_name: str
    recipient_phone: str
    shipping_address_text: str
    subtotal_minor: int
    discount_minor: int
    shipping_fee_minor: int
    delivery_method: DeliveryMethod = "standard"
    total_minor: int
    items: list[OrderSnapshotItemResponse]
    discounts: list[OrderDiscountInfo] = Field(default_factory=list)


class CheckoutOrderCreate(BaseModel):
    """Create an order from the authenticated customer's current cart."""

    model_config = ConfigDict(extra="forbid")

    checkout_key: str = Field(min_length=1, max_length=128)
    address_id: int = Field(gt=0, le=MAX_IDENTIFIER)
    delivery_method: DeliveryMethod = "standard"
    expected_shipping_fee_minor: int | None = Field(default=None, ge=0, le=MAX_MONEY_MINOR)
    expected_total_minor: int | None = Field(default=None, ge=0, le=MAX_MONEY_MINOR)
    expected_quote_fingerprint: str | None = Field(default=None, pattern=r"^[0-9a-f]{64}$")

    @field_validator("checkout_key", mode="before")
    @classmethod
    def strip_checkout_key(cls, value: str) -> str:
        if not isinstance(value, str) or not (text := value.strip()):
            raise ValueError("must not be blank")
        return text


class CheckoutOrderResponse(OrderSnapshotResponse):
    expires_at: datetime


AdminOrderStatus = Literal["processing", "shipping", "completed", "cancelled"]


class OrderStatusUpdate(BaseModel):
    """Only unpaid cancellations require an audit reason."""

    status: AdminOrderStatus
    reason: str | None = Field(default=None, min_length=1, max_length=500)

    @field_validator("reason", mode="before")
    @classmethod
    def strip_reason(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value

    @model_validator(mode="after")
    def check_reason(self) -> "OrderStatusUpdate":
        if self.status == "cancelled" and not self.reason:
            raise ValueError("A cancellation reason is required")
        if self.status != "cancelled" and self.reason is not None:
            raise ValueError("A reason is only allowed for cancellation")
        return self


class OrderStatusResponse(BaseModel):
    order_code: str
    status: str
    completed_at: datetime | None


class OrderSummaryResponse(BaseModel):
    order_code: str
    status: str
    payment_status: str | None
    created_at: datetime
    completed_at: datetime | None
    currency: str
    total_minor: int
    item_count: int


class OrderPage(BaseModel):
    items: list[OrderSummaryResponse]
    page: int
    page_size: int
    total: int


class CustomerOrderItemResponse(OrderSnapshotItemResponse):
    image_url: str | None = None
    product_slug: str | None = None


class CustomerOrderDetailResponse(OrderSummaryResponse):
    discounts: list[OrderDiscountInfo] = Field(default_factory=list)
    delivery_method: DeliveryMethod = "standard"
    reservation_status: Literal["held", "captured", "released", "expired"] | None = None
    expires_at: datetime | None = None
    payment_needs_review: bool = False
    email_status: Literal["PENDING", "SENDING", "SENT", "FAILED"] | None = None
    email_sent_at: datetime | None = None
    can_resend_email: bool = False
    recipient_name: str
    recipient_phone: str
    shipping_address_text: str
    subtotal_minor: int
    discount_minor: int
    shipping_fee_minor: int
    items: list[OrderSnapshotItemResponse]


class StorefrontOrderDetailResponse(CustomerOrderDetailResponse):
    server_time: datetime
    checkout_open: bool
    items: list[CustomerOrderItemResponse]


class EmailRetryResponse(BaseModel):
    email_status: Literal["PENDING"] = "PENDING"
