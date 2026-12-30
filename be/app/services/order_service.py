"""Persist immutable order and order-item snapshots for MC04."""

import hashlib
import json
import secrets
from collections.abc import Callable
from contextlib import AbstractContextManager
from datetime import datetime

from sqlalchemy.orm import Session

from app.core.config import configs
from app.core.exceptions_handler import ConflictError, NotFoundError, ValidationError
from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.order_discount import OrderDiscount
from app.model.product_variant import ProductVariant
from app.model.user_address import UserAddress
from app.repository.cart_repository import CartRepository
from app.repository.inventory_repository import InventoryRepository
from app.repository.order_repository import OrderRepository, SnapshotSource
from app.schema.order_schema import (
    AdminOrderStatus,
    CheckoutOrderCreate,
    CheckoutOrderResponse,
    StorefrontOrderDetailResponse,
    OrderPage,
    OrderSnapshotCreate,
    OrderSnapshotItemCreate,
    CustomerOrderItemResponse,
    OrderSnapshotItemResponse,
    OrderSnapshotResponse,
    OrderSummaryResponse,
    OrderStatusResponse,
    ShippingQuoteRequest,
    ShippingQuoteResponse,
    CheckoutQuoteResponse,
    CheckoutQuoteItem,
    NotAppliedPromotionInfo,
    OrderDiscountInfo,
)
from app.services.inventory_service import InventoryService, ReservationConflict
from app.services.payment_service import PaymentService
from app.services.checkout_pricing import CheckoutPrice, price_checkout


PENDING_PAYMENT = "PENDING_PAYMENT"
VND = "VND"
ORDER_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
ORDER_STATUS_TRANSITIONS: dict[str, tuple[AdminOrderStatus, str]] = {
    PENDING_PAYMENT: ("cancelled", "CANCELLED"),
    "PAID": ("processing", "PROCESSING"),
    "PROCESSING": ("shipping", "SHIPPING"),
    "SHIPPING": ("completed", "COMPLETED"),
}


class CheckoutKeyConflict(Exception):
    """A user reused a checkout key for a different immutable order snapshot."""


class OrderSnapshotValidationError(Exception):
    """The server-calculated order cannot satisfy its persistence constraints."""


class SnapshotVariantUnavailable(Exception):
    def __init__(self, variant_ids: list[int]):
        self.variant_ids = variant_ids
        super().__init__(f"Active product variants not found: {variant_ids}")


class EmptyCart(Exception):
    """The current checkout cannot create an order without cart lines."""


class OrderSnapshotService:
    def __init__(self, repository: OrderRepository) -> None:
        self.repository = repository

    def create_snapshot(self, user_id: int, payload: OrderSnapshotCreate) -> OrderSnapshotResponse:
        """Create one server-priced order snapshot or return its idempotent retry."""
        with self.repository.session_factory() as session:
            with session.begin():
                return self.create_snapshot_in_session(session, user_id, payload)

    def create_snapshot_in_session(
        self, session: Session, user_id: int, payload: OrderSnapshotCreate
    ) -> OrderSnapshotResponse:
        """Persist a snapshot in a transaction owned by a checkout caller."""
        fingerprint = self._fingerprint(payload)
        quantities = {item.variant_id: item.quantity for item in payload.items}

        existing = self.repository.find_by_checkout_key(session, user_id, payload.checkout_key)
        if existing is not None:
            if existing.checkout_fingerprint != fingerprint:
                raise CheckoutKeyConflict("checkout_key_reused")
            return self._to_response(
                existing, self.repository.list_items(session, self._order_id(existing))
            )

        sources = self.repository.lock_active_snapshot_sources(session, sorted(quantities))
        missing_ids = sorted(set(quantities) - set(sources))
        if missing_ids:
            raise SnapshotVariantUnavailable(missing_ids)

        subtotal_minor = sum(
            sources[variant_id].variant.unit_price_minor * quantity
            for variant_id, quantity in quantities.items()
        )
        if payload.discount_minor > subtotal_minor:
            raise OrderSnapshotValidationError(
                "discount_minor must not exceed the server-calculated subtotal"
            )
        total_minor = subtotal_minor - payload.discount_minor + payload.shipping_fee_minor
        now = self.repository.database_time(session)
        order = Order(
            user_id=user_id,
            order_code=self._new_order_code(now),
            checkout_key=payload.checkout_key,
            checkout_fingerprint=fingerprint,
            status=PENDING_PAYMENT,
            recipient_name=payload.recipient_name,
            recipient_phone=payload.recipient_phone,
            shipping_address_text=payload.shipping_address_text,
            currency=VND,
            subtotal_minor=subtotal_minor,
            discount_minor=payload.discount_minor,
            shipping_fee_minor=payload.shipping_fee_minor,
            delivery_method=payload.delivery_method,
            total_minor=total_minor,
        )
        session.add(order)
        session.flush()

        order_items = [
            self._snapshot_item(self._order_id(order), sources[variant_id], quantity)
            for variant_id, quantity in sorted(quantities.items())
        ]
        session.add_all(order_items)
        session.flush()
        return self._to_response(order, order_items)

    @staticmethod
    def _snapshot_item(order_id: int, source: SnapshotSource, quantity: int) -> OrderItem:
        variant = source.variant
        return OrderItem(
            order_id=order_id,
            variant_id=OrderSnapshotService._variant_id(variant),
            sku_at_purchase=variant.sku,
            product_name_at_purchase=source.product_name,
            size_at_purchase=variant.size,
            color_at_purchase=variant.color,
            options_at_purchase=variant.options,
            color_hex_at_purchase=variant.color_hex,
            unit_price_minor=variant.unit_price_minor,
            quantity=quantity,
        )

    @staticmethod
    def _fingerprint(payload: OrderSnapshotCreate) -> str:
        canonical = {
            "discount_minor": payload.discount_minor,
            "items": [
                {"quantity": item.quantity, "variant_id": item.variant_id}
                for item in sorted(payload.items, key=lambda item: item.variant_id)
            ],
            "recipient_name": payload.recipient_name,
            "recipient_phone": payload.recipient_phone,
            "shipping_address_text": payload.shipping_address_text,
            "shipping_fee_minor": payload.shipping_fee_minor,
        }
        if payload.delivery_method != "standard":
            canonical["delivery_method"] = payload.delivery_method
        encoded = json.dumps(canonical, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
        return hashlib.sha256(encoded.encode("utf-8")).hexdigest()

    @staticmethod
    def _new_order_code(now: datetime) -> str:
        suffix = "".join(secrets.choice(ORDER_CODE_ALPHABET) for _ in range(6))
        return f"CG-{now.strftime('%d%m%Y')}-{suffix}"

    @staticmethod
    def _to_response(order: Order, items: list[OrderItem]) -> OrderSnapshotResponse:
        return OrderSnapshotResponse(
            id=OrderSnapshotService._order_id(order),
            order_code=order.order_code,
            status=order.status,
            currency=order.currency,
            recipient_name=order.recipient_name,
            recipient_phone=order.recipient_phone,
            shipping_address_text=order.shipping_address_text,
            subtotal_minor=order.subtotal_minor,
            discount_minor=order.discount_minor,
            shipping_fee_minor=order.shipping_fee_minor,
            delivery_method=order.delivery_method,
            total_minor=order.total_minor,
            items=[
                OrderSnapshotItemResponse(
                    variant_id=item.variant_id,
                    sku_at_purchase=item.sku_at_purchase,
                    product_name_at_purchase=item.product_name_at_purchase,
                    size_at_purchase=item.size_at_purchase,
                    color_at_purchase=item.color_at_purchase,
                    options_at_purchase=item.options_at_purchase,
                    color_hex_at_purchase=item.color_hex_at_purchase,
                    unit_price_minor=item.unit_price_minor,
                    quantity=item.quantity,
                    line_subtotal_minor=item.unit_price_minor * item.quantity,
                )
                for item in items
            ],
        )

    @staticmethod
    def discount_info(discounts: list[OrderDiscount]) -> list[OrderDiscountInfo]:
        return [OrderDiscountInfo(
            promotion_id=discount.promotion_id,
            promotion_name=discount.promotion_name_at_purchase,
            promotion_kind=discount.promotion_kind_at_purchase,
            amount_minor=discount.amount_minor,
        ) for discount in discounts]

    @staticmethod
    def _order_id(order: Order) -> int:
        if order.id is None:
            raise RuntimeError("Order must be flushed before it is used")
        return order.id

    @staticmethod
    def _variant_id(variant: ProductVariant) -> int:
        variant_id = variant.id
        if variant_id is None:
            raise RuntimeError("Product variant must be persisted before it is used")
        return variant_id


class CheckoutOrderService:
    """Turn the current cart into one idempotent, stock-reserved order."""

    def __init__(
        self,
        snapshot_service: OrderSnapshotService,
        session_factory: Callable[[], AbstractContextManager[Session]],
    ) -> None:
        self.snapshot_service = snapshot_service
        self.session_factory = session_factory

    @staticmethod
    def _shipping_fee(delivery_method: str) -> int:
        if delivery_method == "express":
            return configs.SHIPPING_EXPRESS_FEE_MINOR
        return configs.SHIPPING_STANDARD_FEE_MINOR

    @staticmethod
    def _require_complete_address(address: UserAddress) -> None:
        if not all(value.strip() for value in (
            address.recipient_name, address.recipient_phone, address.address_text, address.city
        )):
            raise ValidationError("shipping_address_incomplete")

    def shipping_quote(self, user_id: int, payload: ShippingQuoteRequest) -> ShippingQuoteResponse:
        with self.session_factory() as session:
            address = session.get(UserAddress, payload.address_id)
            if address is None or address.user_id != user_id:
                raise NotFoundError("address_not_found")
            self._require_complete_address(address)
            return ShippingQuoteResponse(**payload.model_dump(),
                                         shipping_fee_minor=self._shipping_fee(payload.delivery_method))

    @staticmethod
    def _cart_quantities(session: Session, user_id: int) -> dict[int, int]:
        cart = CartRepository.find_active_cart(session, user_id, lock=True)
        if cart is None or cart.id is None:
            raise EmptyCart("cart_empty")
        quantities = CartRepository.item_quantities(session, cart.id)
        if not quantities:
            raise EmptyCart("cart_empty")
        return quantities

    def _cart_price(
        self, session: Session, user_id: int, quantities: dict[int, int]
    ) -> tuple[CheckoutPrice, dict[int, SnapshotSource]]:
        sources = self.snapshot_service.repository.lock_active_snapshot_sources(session, sorted(quantities))
        missing_ids = sorted(set(quantities) - set(sources))
        if missing_ids:
            raise SnapshotVariantUnavailable(missing_ids)
        return price_checkout(session, user_id, sources, quantities), sources

    def quote(self, user_id: int, payload: ShippingQuoteRequest) -> CheckoutQuoteResponse:
        with self.session_factory() as session, session.begin():
            address = session.get(UserAddress, payload.address_id)
            if address is None or address.user_id != user_id:
                raise NotFoundError("address_not_found")
            self._require_complete_address(address)
            quantities = self._cart_quantities(session, user_id)
            price, sources = self._cart_price(session, user_id, quantities)
            return self._quote_response(user_id, address, payload.delivery_method, price, sources, quantities)

    def _quote_response(
        self, user_id: int, address: UserAddress, delivery_method: str,
        price: CheckoutPrice, sources: dict[int, SnapshotSource], quantities: dict[int, int],
    ) -> CheckoutQuoteResponse:
        shipping_fee = self._shipping_fee(delivery_method)
        quote = CheckoutQuoteResponse(
            address_id=address.id, delivery_method=delivery_method, shipping_fee_minor=shipping_fee,
            subtotal_minor=price.subtotal_minor, discount_minor=price.discount_minor,
            total_minor=price.subtotal_minor - price.discount_minor + shipping_fee,
            discounts=price.discounts,
            not_applied=[NotAppliedPromotionInfo(**item.__dict__) for item in price.not_applied],
            items=[CheckoutQuoteItem(
                variant_id=variant_id, quantity=quantity,
                sku=sources[variant_id].variant.sku,
                product_name=sources[variant_id].product_name,
                size=sources[variant_id].variant.size,
                color=sources[variant_id].variant.color,
                options=sources[variant_id].variant.options,
                color_hex=sources[variant_id].variant.color_hex,
                unit_price_minor=sources[variant_id].variant.unit_price_minor,
                line_subtotal_minor=sources[variant_id].variant.unit_price_minor * quantity,
            ) for variant_id, quantity in sorted(quantities.items())],
        )
        canonical = {
            "user_id": user_id,
            "address": [address.recipient_name, address.recipient_phone, address.address_text,
                        address.city, address.postal_code],
            "quote": quote.model_dump(exclude={"quote_fingerprint"}),
        }
        encoded = json.dumps(canonical, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
        quote.quote_fingerprint = hashlib.sha256(encoded.encode()).hexdigest()
        return quote

    def create_order(
        self, user_id: int, payload: CheckoutOrderCreate
    ) -> CheckoutOrderResponse:
        with self.session_factory() as session:
            with session.begin():
                address = session.get(UserAddress, payload.address_id)
                if address is None or address.user_id != user_id:
                    raise NotFoundError("address_not_found")

                quantities = self._cart_quantities(session, user_id)

                existing = OrderRepository.find_by_checkout_key(session, user_id, payload.checkout_key)
                shipping_fee = self._shipping_fee(payload.delivery_method)
                if existing is not None:
                    shipping_fee = existing.shipping_fee_minor
                elif payload.expected_shipping_fee_minor is not None:
                    self._require_complete_address(address)
                    if payload.expected_shipping_fee_minor != shipping_fee:
                        raise ConflictError("shipping_quote_changed")
                if existing is not None:
                    discounts = OrderRepository.order_discounts(session, existing.id)
                    price = CheckoutPrice(existing.subtotal_minor, OrderSnapshotService.discount_info(discounts))
                    discount_amount = existing.discount_minor
                else:
                    price, sources = self._cart_price(session, user_id, quantities)
                    discount_amount = price.discount_minor
                    total = price.subtotal_minor - discount_amount + shipping_fee
                    if payload.expected_total_minor is not None and payload.expected_total_minor != total:
                        raise ConflictError("checkout_quote_changed")
                    if payload.expected_quote_fingerprint is not None:
                        self._require_complete_address(address)
                        current_quote = self._quote_response(
                            user_id, address, payload.delivery_method, price, sources, quantities
                        )
                        if payload.expected_quote_fingerprint != current_quote.quote_fingerprint:
                            raise ConflictError("checkout_quote_changed")
                shipping_address = ", ".join(filter(None, [address.address_text, address.city, address.postal_code]))
                # Preserve retries for orders saved before structured addresses were included.
                if existing is not None and existing.shipping_address_text == address.address_text:
                    shipping_address = address.address_text

                snapshot = self.snapshot_service.create_snapshot_in_session(
                    session,
                    user_id,
                    OrderSnapshotCreate(
                        checkout_key=payload.checkout_key,
                        recipient_name=address.recipient_name,
                        recipient_phone=address.recipient_phone,
                        shipping_address_text=shipping_address,
                        discount_minor=discount_amount,
                        shipping_fee_minor=shipping_fee,
                        delivery_method=payload.delivery_method,
                        items=[
                            OrderSnapshotItemCreate(
                                variant_id=variant_id, quantity=quantity
                            )
                            for variant_id, quantity in quantities.items()
                        ],
                    ),
                )
                if existing is None:
                    session.add_all([OrderDiscount(
                        order_id=snapshot.id, promotion_id=discount.promotion_id,
                        promotion_name_at_purchase=discount.promotion_name,
                        promotion_kind_at_purchase=discount.promotion_kind,
                        amount_minor=discount.amount_minor,
                    ) for discount in price.discounts])
                try:
                    expires_at = InventoryService(session).reserve(snapshot.id)
                except ReservationConflict as error:
                    if existing is None:
                        raise
                    conflict = ConflictError(str(error))
                    conflict.errors = [{"order_code": existing.order_code, "message": "existing_order"}]
                    raise conflict from error
                return CheckoutOrderResponse(
                    **snapshot.model_dump(exclude={"discounts"}),
                    discounts=price.discounts, expires_at=expires_at,
                )

    def cancel_order(self, user_id: int, order_code: str) -> OrderStatusResponse:
        with self.session_factory() as session, session.begin():
            order = OrderRepository.find_for_user(session, user_id, order_code, lock=True)
            if order is None:
                raise NotFoundError("order_not_found")
            if order.status == "CANCELLED":
                return OrderStatusResponse(
                    order_code=order.order_code, status=order.status, completed_at=order.completed_at
                )
            if order.status != PENDING_PAYMENT or order.payment_status in ("PAID", "REFUNDED"):
                raise ConflictError("order_not_cancellable")
            if not PaymentService.close_before_release(session, order):
                return OrderStatusResponse(order_code=order.order_code, status=order.status, completed_at=None)
            try:
                InventoryService(session).release(order.id)
            except ReservationConflict as error:
                raise ConflictError(str(error)) from error
            order.status = "CANCELLED"
            return OrderStatusResponse(
                order_code=order.order_code, status=order.status, completed_at=order.completed_at
            )


def can_admin_cancel_order(session: Session, order: Order, *, payment_needs_review: bool) -> bool:
    """Use the same eligibility rule for admin detail and the locked update."""
    return (
        order.status == PENDING_PAYMENT
        and order.payment_status not in ("PAID", "REFUNDED")
        and not payment_needs_review
        and not OrderRepository.has_settled_payment(session, OrderSnapshotService._order_id(order))
    )


class OrderStatusService:
    """Apply one valid admin status transition and persist its audit trail."""

    def __init__(self, repository: OrderRepository) -> None:
        self.repository = repository

    def transition(
        self,
        order_code: str,
        next_status: AdminOrderStatus,
        changed_by_user_id: int,
        *,
        reason: str | None = None,
    ) -> OrderStatusResponse:
        with self.repository.session_factory() as session:
            with session.begin():
                order = self.repository.lock_by_order_code(session, order_code)
                if order is None:
                    raise NotFoundError(detail=f"Order {order_code} not found")

                previous_status = order.status
                transition = ORDER_STATUS_TRANSITIONS.get(previous_status)
                if transition is None or transition[0] != next_status:
                    raise ConflictError(
                        detail=(
                            f"Cannot transition order from {previous_status} to {next_status}"
                        )
                    )

                persisted_status = transition[1]
                order_id = OrderSnapshotService._order_id(order)
                if persisted_status == "CANCELLED":
                    reason = (reason or "").strip()
                    if not reason:
                        raise ValidationError("A cancellation reason is required")
                    # A successful Stripe event after hold expiry can leave both
                    # statuses pending while the payment awaits reconciliation.
                    if not can_admin_cancel_order(
                        session, order, payment_needs_review=self.repository.payment_needs_review(session, order_id)
                    ):
                        raise ConflictError("order_not_cancellable")
                    if not PaymentService.close_before_release(session, order):
                        return OrderStatusResponse(order_code=order.order_code, status=order.status, completed_at=None)
                    try:
                        InventoryService(session).release(order_id)
                    except ReservationConflict as error:
                        raise ConflictError(str(error)) from error

                changed_at = self.repository.database_time(session)
                order.status = persisted_status
                if persisted_status == "COMPLETED":
                    order.completed_at = changed_at
                self.repository.add_status_history(
                    session,
                    order_id=order_id,
                    previous_status=previous_status,
                    next_status=persisted_status,
                    changed_by_user_id=changed_by_user_id,
                    changed_at=changed_at,
                    reason=reason,
                )
                session.flush()
                return OrderStatusResponse(
                    order_code=order.order_code,
                    status=order.status,
                    completed_at=order.completed_at,
                )


def order_delivery_info(session: Session, order: Order) -> dict:
    """Read the same delivery, reservation and review fields for both detail views."""
    order_id = OrderSnapshotService._order_id(order)
    inventory = InventoryRepository(session)
    holds = inventory.reservations(order_id)
    status = holds[0].status if holds else None
    expires_at = min((hold.expires_at for hold in holds), default=None)
    if status == "held" and expires_at is not None and expires_at <= inventory.database_time():
        status = "expired"
    return {
        "delivery_method": order.delivery_method,
        "reservation_status": status,
        "expires_at": expires_at,
        "payment_needs_review": (
            order.payment_status not in ("PAID", "REFUNDED")
            and OrderRepository.payment_needs_review(session, order_id)
        ),
    }


class OrderReadService:
    """Return immutable order snapshots while keeping every customer scoped to their own orders."""

    def __init__(self, repository: OrderRepository) -> None:
        self.repository = repository

    def list_orders(self, user_id: int, page: int, page_size: int) -> OrderPage:
        with self.repository.session_factory() as session:
            orders, total = self.repository.list_for_user(session, user_id, page, page_size)
            order_ids = [OrderSnapshotService._order_id(order) for order in orders]
            items_by_order = self.repository.list_items_for_orders(session, order_ids)
            payment_statuses = self.repository.latest_payment_statuses(session, order_ids)
            return OrderPage(
                items=[
                    self._summary(
                        order,
                        len(items_by_order[OrderSnapshotService._order_id(order)]),
                        payment_statuses.get(OrderSnapshotService._order_id(order)),
                    )
                    for order in orders
                ],
                page=page,
                page_size=page_size,
                total=total,
            )

    def get_order(self, user_id: int, order_code: str) -> StorefrontOrderDetailResponse:
        with self.repository.session_factory() as session:
            order = self.repository.find_for_user(session, user_id, order_code)
            # Deliberately return 404 for a different owner's code as well.
            if order is None:
                raise NotFoundError(detail=f"Order {order_code} not found")

            order_id = OrderSnapshotService._order_id(order)
            items = self.repository.list_items(session, order_id)
            payment_status = self.repository.latest_payment_statuses(session, [order_id]).get(
                order_id
            )
            summary = self._summary(order, len(items), payment_status)
            delivery = order_delivery_info(session, order)
            email = self.repository.confirmation(session, order_id) if order.payment_status == "PAID" else None
            media = self.repository.item_media(session, [item.variant_id for item in items])
            checkout_open = (
                order.status == PENDING_PAYMENT and payment_status == "PENDING"
                and delivery["reservation_status"] == "held" and not delivery["payment_needs_review"]
                and PaymentService.checkout_open(session, order)
            )
            server_time = self.repository.database_time(session)
            return StorefrontOrderDetailResponse(
                server_time=server_time,
                checkout_open=checkout_open,
                **summary.model_dump(),
                email_status=email.status if email else None,
                email_sent_at=email.sent_at if email else None,
                can_resend_email=bool(email and email.status == "FAILED" and email.recipient_email),
                discounts=OrderSnapshotService.discount_info(self.repository.order_discounts(session, order_id)),
                **delivery,
                recipient_name=order.recipient_name,
                recipient_phone=order.recipient_phone,
                shipping_address_text=order.shipping_address_text,
                subtotal_minor=order.subtotal_minor,
                discount_minor=order.discount_minor,
                shipping_fee_minor=order.shipping_fee_minor,
                items=[
                    CustomerOrderItemResponse(
                        **media.get(item.variant_id, {}),
                        variant_id=item.variant_id,
                        sku_at_purchase=item.sku_at_purchase,
                        product_name_at_purchase=item.product_name_at_purchase,
                        size_at_purchase=item.size_at_purchase,
                        color_at_purchase=item.color_at_purchase,
                        options_at_purchase=item.options_at_purchase,
                        color_hex_at_purchase=item.color_hex_at_purchase,
                        unit_price_minor=item.unit_price_minor,
                        quantity=item.quantity,
                        line_subtotal_minor=item.unit_price_minor * item.quantity,
                    )
                    for item in items
                ],
            )

    @staticmethod
    def _summary(
        order: Order, item_count: int, payment_status: str | None
    ) -> OrderSummaryResponse:
        if order.created_at is None:
            raise RuntimeError("Order must have a creation timestamp")
        return OrderSummaryResponse(
            order_code=order.order_code,
            status=order.status,
            payment_status=payment_status,
            created_at=order.created_at,
            completed_at=order.completed_at,
            currency=order.currency,
            total_minor=order.total_minor,
            item_count=item_count,
        )
