"""Business rules for a cart. Adding a line never reserves inventory."""

from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy.orm import Session

from app.model.cart_item import CartItem
from app.repository.cart_repository import CartRepository, VariantStock
from app.repository.inventory_repository import InventoryRepository
from app.schema.cart_schema import CartInfo


class CartItemNotFound(Exception):
    pass


class VariantNotFound(Exception):
    pass


class VariantOutOfStock(Exception):
    pass


class CartService:
    @staticmethod
    def clear_purchased(session: Session, user_id: int, order_id: int) -> None:
        """Run only after a new capture, in the payment transaction."""
        cart = CartRepository.find_active_cart(session, user_id, lock=True)
        if cart is None:
            return
        for variant_id, quantity in InventoryRepository(session).order_quantities(order_id).items():
            item = CartRepository.find_item_by_variant(session, cart.id, variant_id, lock=True)
            if item is None:
                continue
            if item.quantity <= quantity:
                session.delete(item)
            else:
                item.quantity -= quantity

    def __init__(
        self,
        repository: CartRepository,
        session_factory: Callable[[], AbstractContextManager[Session]],
    ) -> None:
        self.repository = repository
        self.session_factory = session_factory

    def get_cart(self, user_id: int) -> CartInfo:
        with self.session_factory() as session:
            cart = self.repository.find_active_cart(session, user_id)
            return self.repository.to_info(session, cart)

    def add_item(self, user_id: int, variant_id: int, quantity: int) -> CartInfo:
        with self.session_factory() as session, session.begin():
            cart = self.repository.get_or_create_active_cart(session, user_id)
            stock = self._require_sellable_variant(session, variant_id)

            if cart.id is None:
                raise RuntimeError("Cart has not been persisted")
            item = self.repository.find_item_by_variant(
                session, cart.id, variant_id, lock=True
            )
            self._check_quantity(stock, quantity + (item.quantity if item else 0))
            if item is None:
                item = CartItem(cart_id=cart.id, variant_id=variant_id, quantity=quantity)
                session.add(item)
            else:
                # A cart is not a reservation: checkout performs the final stock check.
                item.quantity += quantity
            session.flush()
            return self.repository.to_info(session, cart)

    def update_item(self, user_id: int, item_id: int, quantity: int) -> CartInfo:
        with self.session_factory() as session, session.begin():
            cart = self.repository.find_active_cart(session, user_id, lock=True)
            if cart is None or cart.id is None:
                raise CartItemNotFound("Cart item not found")
            item = self.repository.find_item(session, cart.id, item_id, lock=True)
            if item is None:
                # Do not reveal cart lines belonging to another user.
                raise CartItemNotFound("Cart item not found")
            stock = self._require_sellable_variant(session, item.variant_id)
            self._check_quantity(stock, quantity)
            item.quantity = quantity
            session.flush()
            return self.repository.to_info(session, cart)

    def remove_item(self, user_id: int, item_id: int) -> None:
        with self.session_factory() as session, session.begin():
            cart = self.repository.find_active_cart(session, user_id, lock=True)
            if cart is None or cart.id is None:
                raise CartItemNotFound("Cart item not found")
            item = self.repository.find_item(session, cart.id, item_id, lock=True)
            if item is None:
                raise CartItemNotFound("Cart item not found")
            session.delete(item)

    @staticmethod
    def _check_quantity(stock: VariantStock, quantity: int) -> None:
        if stock.available_quantity <= 0:
            raise VariantOutOfStock("Product variant is out of stock")
        if quantity > stock.available_quantity:
            raise VariantOutOfStock(f"Chỉ còn {stock.available_quantity} sản phẩm. Vui lòng giảm số lượng.")

    def _require_sellable_variant(self, session, variant_id: int) -> VariantStock:
        stock = self.repository.active_variant_stock(session, variant_id)
        if stock is None:
            raise VariantNotFound("Product variant not found")
        return stock
