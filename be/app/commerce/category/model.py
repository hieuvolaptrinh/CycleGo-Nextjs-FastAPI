from sqlmodel import Field

from app.commerce._model import ShopRecord


class Category(ShopRecord, table=True):
    __tablename__ = "categories"

    name: str
    slug: str = Field(unique=True)
