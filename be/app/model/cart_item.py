from sqlalchemy import CheckConstraint, UniqueConstraint
from sqlmodel import Field

from app.model.shop_record import ShopRecord


class CartItem(ShopRecord, table=True):
    __tablename__ = "cart_items"
    __table_args__ = (
        UniqueConstraint("cart_id", "variant_id", name="uq_cart_items_variant"),
        CheckConstraint("quantity > 0", name="ck_cart_items_quantity"),
    )

    cart_id: int = Field(foreign_key="carts.id", ondelete="CASCADE")
    variant_id: int = Field(foreign_key="product_variants.id")
    quantity: int
