from sqlmodel import Field
from sqlalchemy import Index, JSON, text

from app.model.shop_record import ShopRecord


class Category(ShopRecord, table=True):
    __tablename__ = "categories"
    __table_args__ = (Index("uq_categories_name_normalized", text("lower(btrim(name))"), unique=True),)

    name: str
    slug: str = Field(unique=True)
    attributes: dict[str, list[str]] = Field(default_factory=dict, sa_type=JSON)
