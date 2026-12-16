from pydantic import BaseModel


class VariantInfo(BaseModel):
    id: int
    sku: str
    size: str | None
    color: str | None
    unit_price_minor: int
    available_quantity: int
    image_urls: list[str]
