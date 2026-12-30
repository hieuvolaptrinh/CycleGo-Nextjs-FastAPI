"""Request and response contracts for a signed-in customer's cart."""

from pydantic import BaseModel, Field

from app.schema.order_schema import NotAppliedPromotionInfo, OrderDiscountInfo


MAX_IDENTIFIER = 2_147_483_647
MAX_CART_QUANTITY = 10_000


class CartItemCreate(BaseModel):
    """Quantity to add to the selected SKU."""

    variant_id: int = Field(gt=0, le=MAX_IDENTIFIER)
    quantity: int = Field(gt=0, le=MAX_CART_QUANTITY)


class CartItemUpdate(BaseModel):
    """The absolute quantity requested for one existing cart line."""

    quantity: int = Field(gt=0, le=MAX_CART_QUANTITY)


class CartItemInfo(BaseModel):
    id: int
    variant_id: int
    sku: str
    product_name: str
    size: str | None
    color: str | None
    options: dict[str, str] = {}
    color_hex: str | None = None
    image_url: str | None
    unit_price_minor: int
    available_quantity: int
    quantity: int
    line_subtotal_minor: int


class CartInfo(BaseModel):
    id: int | None
    items: list[CartItemInfo]
    subtotal_minor: int


class CartQuoteResponse(BaseModel):
    """Read-only preview of the cart total; nothing is saved or reserved."""

    subtotal_minor: int
    discount_minor: int
    total_minor: int
    discounts: list[OrderDiscountInfo]
    not_applied: list[NotAppliedPromotionInfo] = []
