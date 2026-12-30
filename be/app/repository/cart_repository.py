"""Database queries for active shopping carts.

The service owns transactions. Repository methods only read or mutate the supplied
session, so a later checkout flow can compose cart work in one transaction.
"""

from dataclasses import dataclass

from sqlalchemy import func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.model.cart import Cart
from app.model.cart_item import CartItem
from app.model.inventory import Inventory
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant
from app.schema.cart_schema import CartInfo, CartItemInfo


ACTIVE_CART = "active"


@dataclass(frozen=True)
class VariantStock:
    variant: ProductVariant
    available_quantity: int


class CartRepository:
    @staticmethod
    def find_active_cart(
        session: Session, user_id: int, *, lock: bool = False
    ) -> Cart | None:
        statement = select(Cart).where(
            Cart.user_id == user_id,
            Cart.status == ACTIVE_CART,
        )
        if lock:
            statement = statement.with_for_update()
        return session.scalar(statement)

    def get_or_create_active_cart(self, session: Session, user_id: int) -> Cart:
        """Return one active cart even if a user's first requests race."""
        cart = self.find_active_cart(session, user_id, lock=True)
        if cart is not None:
            return cart

        cart_id = session.scalar(
            insert(Cart.__table__)
            .values(user_id=user_id, status=ACTIVE_CART)
            .on_conflict_do_nothing(
                index_elements=[Cart.__table__.c.user_id],
                index_where=Cart.__table__.c.status == ACTIVE_CART,
            )
            .returning(Cart.__table__.c.id)
        )
        if cart_id is not None:
            cart = session.get(Cart, cart_id)
            if cart is not None:
                return cart

        # PostgreSQL READ COMMITTED makes a concurrently committed cart visible
        # to this follow-up statement.
        cart = self.find_active_cart(session, user_id, lock=True)
        if cart is None:
            raise RuntimeError("Could not create the active cart")
        return cart

    @staticmethod
    def find_item(
        session: Session, cart_id: int, item_id: int, *, lock: bool = False
    ) -> CartItem | None:
        statement = select(CartItem).where(
            CartItem.cart_id == cart_id,
            CartItem.id == item_id,
        )
        if lock:
            statement = statement.with_for_update()
        return session.scalar(statement)

    @staticmethod
    def find_item_by_variant(
        session: Session, cart_id: int, variant_id: int, *, lock: bool = False
    ) -> CartItem | None:
        statement = select(CartItem).where(
            CartItem.cart_id == cart_id,
            CartItem.variant_id == variant_id,
        )
        if lock:
            statement = statement.with_for_update()
        return session.scalar(statement)

    @staticmethod
    def item_quantities(session: Session, cart_id: int) -> dict[int, int]:
        """Read every line while the caller owns the active-cart lock.

        Inactive variants intentionally remain in this result. The order snapshot service
        rejects them atomically instead of silently dropping a line at checkout.
        """
        return dict(
            session.execute(
                select(CartItem.variant_id, CartItem.quantity)
                .where(CartItem.cart_id == cart_id)
                .order_by(CartItem.variant_id)
                .with_for_update()
            ).tuples().all()
        )

    @staticmethod
    def active_variant_stock(session: Session, variant_id: int) -> VariantStock | None:
        available = func.coalesce(Inventory.on_hand - Inventory.reserved, 0)
        row = session.execute(
            select(ProductVariant, available)
            .join(Product, Product.id == ProductVariant.product_id)
            .outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
            .where(
                ProductVariant.id == variant_id,
                ProductVariant.is_active.is_(True),
                Product.is_active.is_(True),
            )
        ).one_or_none()
        if row is None:
            return None
        variant, available_quantity = row
        return VariantStock(variant=variant, available_quantity=int(available_quantity))

    @staticmethod
    def to_info(session: Session, cart: Cart | None) -> CartInfo:
        if cart is None or cart.id is None:
            return CartInfo(id=None, items=[], subtotal_minor=0)

        available = func.coalesce(Inventory.on_hand - Inventory.reserved, 0)
        image_url = (
            select(ProductImage.url)
            .where(
                ProductImage.product_id == Product.id,
                or_(
                    ProductImage.variant_id == ProductVariant.id,
                    ProductImage.variant_id.is_(None),
                ),
            )
            .order_by(
                ProductImage.variant_id.is_not(None).desc(),
                ProductImage.sort_order,
                ProductImage.id,
            )
            .limit(1)
            .scalar_subquery()
        )
        rows = session.execute(
            select(CartItem, ProductVariant, Product, available, image_url)
            .join(ProductVariant, ProductVariant.id == CartItem.variant_id)
            .join(Product, Product.id == ProductVariant.product_id)
            .outerjoin(Inventory, Inventory.variant_id == ProductVariant.id)
            .where(CartItem.cart_id == cart.id)
            .order_by(CartItem.id)
        ).all()
        items = [
            CartItemInfo(
                id=item.id,
                variant_id=variant.id,
                sku=variant.sku,
                product_name=product.name,
                size=variant.size,
                color=variant.color,
                options=variant.options,
                color_hex=variant.color_hex,
                image_url=url,
                unit_price_minor=variant.unit_price_minor,
                available_quantity=int(quantity),
                quantity=item.quantity,
                line_subtotal_minor=variant.unit_price_minor * item.quantity,
            )
            for item, variant, product, quantity, url in rows
        ]
        return CartInfo(
            id=cart.id,
            items=items,
            subtotal_minor=sum(item.line_subtotal_minor for item in items),
        )
