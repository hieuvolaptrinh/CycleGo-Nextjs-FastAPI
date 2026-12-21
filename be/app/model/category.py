from sqlmodel import Field
from sqlalchemy import Index, text

from app.model.shop_record import ShopRecord


class Category(ShopRecord, table=True):
    __tablename__ = "categories"
    __table_args__ = (Index("uq_categories_name_normalized", text("lower(btrim(name))"), unique=True),)

    name: str
    slug: str = Field(unique=True)
