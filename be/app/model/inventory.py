from sqlalchemy import CheckConstraint
from sqlmodel import Field, SQLModel


class Inventory(SQLModel, table=True):
    __tablename__ = "inventory"
    __table_args__ = (
        CheckConstraint("reserved BETWEEN 0 AND on_hand", name="ck_inventory_quantities"),
    )

    variant_id: int = Field(primary_key=True, foreign_key="product_variants.id")
    on_hand: int = Field(default=0, sa_column_kwargs={"server_default": "0"})
    reserved: int = Field(default=0, sa_column_kwargs={"server_default": "0"})
