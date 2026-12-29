"""Read-only cart price preview that reuses the checkout pricing rules."""

from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy.orm import Session

from app.repository.cart_repository import CartRepository
from app.repository.order_repository import OrderRepository
from app.schema.cart_schema import CartQuoteResponse
from app.schema.order_schema import NotAppliedPromotionInfo
from app.services.checkout_pricing import price_checkout


class CartQuoteEmpty(Exception):
    pass


class CartQuoteVariantUnavailable(Exception):
    def __init__(self, variant_ids: list[int]):
        self.variant_ids = variant_ids
        super().__init__(f"Active product variants not found: {variant_ids}")


class CartQuoteService:
    def __init__(
        self,
        repository: CartRepository,
        session_factory: Callable[[], AbstractContextManager[Session]],
    ) -> None:
        self.repository = repository
        self.session_factory = session_factory

    def quote(self, user_id: int) -> CartQuoteResponse:
        with self.session_factory() as session:
            cart = self.repository.find_active_cart(session, user_id)
            quantities = self.repository.item_quantities(session, cart.id) if cart and cart.id else {}
            if not quantities:
                raise CartQuoteEmpty("cart_empty")
            sources = OrderRepository.read_active_snapshot_sources(session, sorted(quantities))
            missing_ids = sorted(set(quantities) - set(sources))
            if missing_ids:
                raise CartQuoteVariantUnavailable(missing_ids)
            price = price_checkout(session, user_id, sources, quantities)
            return CartQuoteResponse(
                subtotal_minor=price.subtotal_minor,
                discount_minor=price.discount_minor,
                total_minor=price.subtotal_minor - price.discount_minor,
                discounts=price.discounts,
                not_applied=[NotAppliedPromotionInfo(**item.__dict__) for item in price.not_applied],
            )
