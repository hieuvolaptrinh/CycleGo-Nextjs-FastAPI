"""Request and response contracts for VH04 admin variants and inventory."""

from typing import Self

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schema.product_schema import MAX_PRICE_MINOR

MAX_INT32 = 2_147_483_647


def _reject_bool(value: object) -> object:
    if isinstance(value, bool):
        raise ValueError("Input should be a valid integer")
    return value


class AdminVariantCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    sku: str | None = Field(default=None, min_length=1, max_length=64)
    size: str | None = Field(default=None, min_length=1, max_length=64)
    color: str | None = Field(default=None, min_length=1, max_length=64)
    unit_price_minor: int = Field(ge=0, le=MAX_PRICE_MINOR)
    on_hand: int = Field(default=0, ge=0, le=MAX_INT32)
    is_active: bool = True

    @field_validator("unit_price_minor", "on_hand", mode="before")
    @classmethod
    def reject_bool_ints(cls, value: object) -> object:
        return _reject_bool(value)


class AdminVariantUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    sku: str | None = Field(default=None, min_length=1, max_length=64)
    size: str | None = Field(default=None, min_length=1, max_length=64)
    color: str | None = Field(default=None, min_length=1, max_length=64)
    unit_price_minor: int | None = Field(default=None, ge=0, le=MAX_PRICE_MINOR)
    is_active: bool | None = None

    @field_validator("unit_price_minor", mode="before")
    @classmethod
    def reject_bool_price(cls, value: object) -> object:
        return _reject_bool(value)

    @field_validator("sku", "unit_price_minor", "is_active")
    @classmethod
    def reject_null(cls, value: object) -> object:
        if value is None:
            raise ValueError("A supplied field cannot be null")
        return value

    @model_validator(mode="after")
    def require_change(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("At least one field is required")
        return self


class AdminVariantResponse(BaseModel):
    id: int
    product_id: int
    sku: str
    size: str | None
    color: str | None
    options: dict[str, str] = {}
    color_hex: str | None = None
    unit_price_minor: int
    is_active: bool
    on_hand: int
    reserved: int
    available_quantity: int
    has_orders: bool


class AdminVariantDeleteResponse(BaseModel):
    id: int
    product_id: int
    deleted: bool
    soft_deleted: bool
    is_active: bool


class AdminInventoryUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    on_hand: int = Field(ge=0, le=MAX_INT32)

    @field_validator("on_hand", mode="before")
    @classmethod
    def reject_bool_on_hand(cls, value: object) -> object:
        return _reject_bool(value)


class AdminInventoryResponse(BaseModel):
    variant_id: int
    product_id: int
    sku: str
    on_hand: int
    reserved: int
    available_quantity: int
