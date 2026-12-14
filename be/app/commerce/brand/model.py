from sqlmodel import Field

from app.commerce._model import ShopRecord


class Brand(ShopRecord, table=True):
    __tablename__ = "brands"

    name: str
    slug: str = Field(unique=True)
    logo_url: str | None = None
