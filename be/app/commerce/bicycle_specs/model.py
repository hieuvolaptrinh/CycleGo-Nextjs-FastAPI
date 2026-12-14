from decimal import Decimal

from sqlalchemy import CheckConstraint, ForeignKeyConstraint
from sqlmodel import Field, SQLModel


class BicycleSpecs(SQLModel, table=True):
    __tablename__ = "bicycle_specs"
    __table_args__ = (
        ForeignKeyConstraint(
            ["product_id", "product_type"], ["products.id", "products.product_type"]
        ),
        CheckConstraint("product_type = 'bicycle'", name="ck_bicycle_specs_type"),
        CheckConstraint("wheel_size_inches > 0", name="ck_bicycle_specs_wheel_size"),
        CheckConstraint("gear_count > 0", name="ck_bicycle_specs_gear_count"),
    )

    product_id: int = Field(primary_key=True)
    product_type: str = Field(default="bicycle", sa_column_kwargs={"server_default": "bicycle"})
    wheel_size_inches: Decimal | None = Field(default=None, max_digits=5, decimal_places=2)
    frame_material: str | None = None
    brake_type: str | None = None
    gear_count: int | None = None
