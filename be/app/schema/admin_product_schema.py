"""Request and response contracts for VH03 admin products."""

from decimal import Decimal
from typing import Self

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schema.bicycle_specs_schema import BicycleSpecsInfo
from app.schema.brand_schema import BrandInfo
from app.schema.category_schema import CategoryInfo
from app.schema.product_schema import MAX_PRICE_MINOR, ProductType

SLUG_PATTERN = r"^[a-z0-9]+(?:-[a-z0-9]+)*$"
MAX_INT32 = 2_147_483_647


def _validate_image_url(value: str) -> str:
    trimmed = value.strip()
    if not trimmed:
        raise ValueError("Image URL cannot be empty")
    if len(trimmed) > 2048:
        raise ValueError("Image URL must be at most 2048 characters")
    if not (trimmed.startswith("http://") or trimmed.startswith("https://") or trimmed.startswith("/")):
        raise ValueError("Image URL must start with http://, https://, or /")
    return trimmed


class AdminBicycleSpecsInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    wheel_size_inches: Decimal | None = Field(default=None, gt=0, max_digits=5, decimal_places=2)
    frame_material: str | None = Field(default=None, min_length=1, max_length=120)
    brake_type: str | None = Field(default=None, min_length=1, max_length=120)
    gear_count: int | None = Field(default=None, gt=0, le=MAX_INT32)


class AdminProductFilters(BaseModel):
    q: str | None = Field(default=None, max_length=100)
    category_id: int | None = Field(default=None, gt=0, le=MAX_INT32)
    brand_id: int | None = Field(default=None, gt=0, le=MAX_INT32)
    product_type: ProductType | None = None
    is_active: bool | None = None
    page: int = Field(default=1, ge=1, le=MAX_INT32)
    page_size: int = Field(default=12, ge=1, le=100)


class AdminProductCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=255)
    slug: str = Field(min_length=1, max_length=255, pattern=SLUG_PATTERN)
    category_id: int = Field(gt=0, le=MAX_INT32)
    brand_id: int | None = Field(default=None, gt=0, le=MAX_INT32)
    product_type: ProductType
    unit_price_minor: int = Field(ge=0, le=MAX_PRICE_MINOR)
    is_active: bool = True
    sku: str | None = Field(default=None, min_length=1, max_length=64)
    initial_stock: int = Field(default=0, ge=0, le=MAX_INT32)
    bicycle_specs: AdminBicycleSpecsInput | None = None
    image_urls: list[str] = Field(default_factory=list, max_length=20)

    @field_validator("image_urls")
    @classmethod
    def validate_image_urls(cls, values: list[str]) -> list[str]:
        return [_validate_image_url(url) for url in values]

    @model_validator(mode="after")
    def validate_specs_by_type(self) -> Self:
        if self.product_type != "bicycle" and self.bicycle_specs is not None:
            raise ValueError("bicycle_specs is only allowed for bicycle products")
        return self


class AdminProductUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str | None = Field(default=None, min_length=1, max_length=255)
    slug: str | None = Field(default=None, min_length=1, max_length=255, pattern=SLUG_PATTERN)
    category_id: int | None = Field(default=None, gt=0, le=MAX_INT32)
    brand_id: int | None = Field(default=None, gt=0, le=MAX_INT32)
    is_active: bool | None = None
    unit_price_minor: int | None = Field(default=None, ge=0, le=MAX_PRICE_MINOR)
    bicycle_specs: AdminBicycleSpecsInput | None = None
    image_urls: list[str] | None = Field(default=None, max_length=20)

    @field_validator("name", "slug", "category_id", "is_active", "unit_price_minor", "image_urls")
    @classmethod
    def reject_null(cls, value: object) -> object:
        if value is None:
            raise ValueError("A supplied field cannot be null")
        return value

    @field_validator("image_urls")
    @classmethod
    def validate_image_urls(cls, values: list[str] | None) -> list[str] | None:
        if values is None:
            return None
        return [_validate_image_url(url) for url in values]

    @model_validator(mode="after")
    def require_change(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("At least one field is required")
        return self


class AdminProductResponse(BaseModel):
    id: int
    name: str
    slug: str
    product_type: ProductType
    is_active: bool
    category: CategoryInfo
    brand: BrandInfo | None
    bicycle_specs: BicycleSpecsInfo | None
    image_urls: list[str]
    min_price_minor: int | None
    max_price_minor: int | None
    variant_count: int
    total_on_hand: int
    total_available: int
    has_orders: bool


class AdminProductPage(BaseModel):
    items: list[AdminProductResponse]
    page: int
    page_size: int
    total: int


class AdminProductDeleteResponse(BaseModel):
    id: int
    deleted: bool
    soft_deleted: bool
    is_active: bool


class EditorVariant(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    id: int | None = Field(default=None, gt=0)
    sku: str = Field(min_length=1, max_length=64)
    options: dict[str, str] = Field(max_length=32)
    color_hex: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    image_urls: list[str] = Field(max_length=20)
    unit_price_minor: int = Field(ge=0, le=MAX_PRICE_MINOR)
    on_hand: int = Field(ge=0, le=MAX_INT32)
    is_active: bool

    @field_validator("options", mode="before")
    @classmethod
    def normalize_options(cls, options):
        import unicodedata

        if not isinstance(options, dict):
            return options
        result = {}
        seen = set()
        aliases = {"size": "Size", "màu sắc": "Màu sắc"}
        for name, value in options.items():
            if not isinstance(name, str) or not isinstance(value, str):
                raise ValueError("Tên và giá trị thuộc tính phải là chuỗi")
            key = unicodedata.normalize("NFC", name.strip())
            value = unicodedata.normalize("NFC", value.strip())
            folded = key.casefold()
            if not key or not value or len(key) > 64 or len(value) > 160 or folded in seen:
                raise ValueError("Thuộc tính trống, quá dài hoặc trùng tên")
            result[aliases.get(folded, key)] = value
            seen.add(folded)
        return result

    @field_validator("image_urls")
    @classmethod
    def validate_images(cls, values):
        return [_validate_image_url(url) for url in values]


class ProductEditorCreate(AdminProductCreate):
    unit_price_minor: int = Field(default=0, ge=0, le=MAX_PRICE_MINOR)
    description: str = Field(default="", max_length=100000)
    short_description: str = Field(default="", max_length=2000)
    variants: list[EditorVariant] = Field(min_length=1, max_length=500)
    deleted_variant_ids: list[int] = Field(default_factory=list, max_length=500)


class ProductEditorUpdate(AdminProductUpdate):
    version: int = Field(gt=0)
    product_type: ProductType | None = None
    description: str = Field(default="", max_length=100000)
    short_description: str = Field(default="", max_length=2000)
    variants: list[EditorVariant] = Field(default_factory=list, max_length=500)
    deleted_variant_ids: list[int] = Field(default_factory=list, max_length=500)


class ProductEditorResponse(AdminProductResponse):
    description: str
    short_description: str
    version: int
    category_id: int
    brand_id: int | None
    variants: list[EditorVariant]
