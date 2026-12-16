from sqlmodel import Field

from app.model.shop_record import ShopRecord


class Category(ShopRecord, table=True):
    __tablename__ = "categories"

    name: str
    slug: str = Field(unique=True)
