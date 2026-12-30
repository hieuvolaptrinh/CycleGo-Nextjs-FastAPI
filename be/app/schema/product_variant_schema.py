from pydantic import BaseModel


class VariantInfo(BaseModel):
    id: int
    sku: str
    size: str | None
    color: str | None
    options: dict[str, str] = {}
    color_hex: str | None = None
    unit_price_minor: int
    final_price_minor: int
    discount_minor: int
    promotion_name: str | None
    available_quantity: int
    image_urls: list[str]
