"""Requests and responses for the public catalog."""

from decimal import Decimal
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

ProductType = Literal["bicycle", "accessory"]
MAX_PRICE_MINOR = 9_223_372_036_854_775_807


class CatalogFilters(BaseModel):
    q: str | None = Field(default=None, max_length=100)
    category: str | None = Field(default=None, min_length=1, max_length=120)
    product_type: ProductType | None = None
    min_price: int | None = Field(default=None, ge=0, le=MAX_PRICE_MINOR)
    max_price: int | None = Field(default=None, ge=0, le=MAX_PRICE_MINOR)
    in_stock: bool = False
    page: int = Field(default=1, ge=1, le=2_147_483_647)
    page_size: int = Field(default=12, ge=1, le=100)

    @model_validator(mode="after")
    def validate_price_range(self) -> Self:
        if (
            self.min_price is not None
            and self.max_price is not None
            and self.min_price > self.max_price
        ):
            raise ValueError("min_price must be less than or equal to max_price")
        return self


class CategoryInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str


class BrandInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    logo_url: str | None


class ProductInfo(BaseModel):
    id: int
    name: str
    slug: str
    product_type: ProductType
    category: CategoryInfo
    brand: BrandInfo | None


class ProductCard(ProductInfo):
    image_url: str | None
    min_price_minor: int
    max_price_minor: int
    in_stock: bool
    matching_in_stock: bool
    matched_variant_id: int


class ProductPage(BaseModel):
    items: list[ProductCard]
    page: int
    page_size: int
    total: int


class BicycleSpecsInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    wheel_size_inches: Decimal | None
    frame_material: str | None
    brake_type: str | None
    gear_count: int | None


class VariantInfo(BaseModel):
    id: int
    sku: str
    size: str | None
    color: str | None
    unit_price_minor: int
    available_quantity: int
    image_urls: list[str]


class ProductDetail(ProductInfo):
    bicycle_specs: BicycleSpecsInfo | None
    image_urls: list[str]
    variants: list[VariantInfo]
    selected_variant_id: int
