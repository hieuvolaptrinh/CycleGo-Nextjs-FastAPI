"""Requests and responses for public product reads."""

from typing import Literal, Self

from pydantic import BaseModel, Field, model_validator

from app.schema.bicycle_specs_schema import BicycleSpecsInfo
from app.schema.brand_schema import BrandInfo
from app.schema.category_schema import CategoryInfo
from app.schema.product_variant_schema import VariantInfo

ProductType = Literal["bicycle", "accessory"]
MAX_PRICE_MINOR = 9_223_372_036_854_775_807


class CatalogFilters(BaseModel):
    q: str | None = Field(default=None, max_length=100)
    category: str | None = Field(default=None, min_length=1, max_length=120)
    brand: str | None = Field(default=None, min_length=1, max_length=160)
    sort: Literal["price_asc", "price_desc"] | None = None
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
    matched_final_price_minor: int
    min_final_price_minor: int
    max_price_minor: int
    in_stock: bool
    matching_in_stock: bool
    matched_variant_id: int


class ProductPage(BaseModel):
    price_filter_basis: Literal["final"] = "final"
    items: list[ProductCard]
    page: int
    page_size: int
    total: int


class ComboProduct(BaseModel):
    product_id: int
    slug: str
    name: str
    min_price_minor: int | None


class ComboOffer(BaseModel):
    """An active combo that includes this product; discount is a fixed amount."""

    promotion_id: int
    name: str
    discount_minor: int
    products: list[ComboProduct]


class ProductDetail(ProductInfo):
    description: str = ""
    short_description: str = ""
    bicycle_specs: BicycleSpecsInfo | None
    image_urls: list[str]
    variants: list[VariantInfo]
    selected_variant_id: int
    combo_offers: list[ComboOffer] = []
