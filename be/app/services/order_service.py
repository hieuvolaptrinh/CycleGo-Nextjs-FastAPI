"""Persist immutable order and order-item snapshots for MC04."""

import hashlib
import json
import secrets
from datetime import datetime

from app.core.exceptions_handler import ConflictError, NotFoundError
from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.product_variant import ProductVariant
from app.repository.order_repository import OrderRepository, SnapshotSource
from app.schema.order_schema import (
    AdminOrderStatus,
    CustomerOrderDetailResponse,
    OrderPage,
    OrderSnapshotCreate,
    OrderSnapshotItemResponse,
    OrderSnapshotResponse,
    OrderSummaryResponse,
    OrderStatusResponse,
)


PENDING_PAYMENT = "PENDING_PAYMENT"
VND = "VND"
ORDER_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
ORDER_STATUS_TRANSITIONS: dict[str, AdminOrderStatus] = {
    "paid": "processing",
    "processing": "shipping",
    "shipping": "completed",
}


class CheckoutKeyConflict(Exception):
    """A user reused a checkout key for a different immutable order snapshot."""


class OrderSnapshotValidationError(Exception):
    """The server-calculated order cannot satisfy its persistence constraints."""


class SnapshotVariantUnavailable(Exception):
    def __init__(self, variant_ids: list[int]):
        self.variant_ids = variant_ids
        super().__init__(f"Active product variants not found: {variant_ids}")


class OrderSnapshotService:
    def __init__(self, repository: OrderRepository) -> None:
        self.repository = repository

    def create_snapshot(self, user_id: int, payload: OrderSnapshotCreate) -> OrderSnapshotResponse:
        """Create one server-priced order snapshot or return its idempotent retry.

        This service intentionally does not reserve stock, open payment, clear a cart, or
        expose an HTTP endpoint. Those side effects belong to later Checkout tasks.
        """
        fingerprint = self._fingerprint(payload)
        quantities = {item.variant_id: item.quantity for item in payload.items}

        with self.repository.session_factory() as session:
            with session.begin():
                existing = self.repository.find_by_checkout_key(
                    session, user_id, payload.checkout_key
                )
                if existing is not None:
                    if existing.checkout_fingerprint != fingerprint:
                        raise CheckoutKeyConflict("checkout_key_reused")
                    return self._to_response(
                        existing, self.repository.list_items(session, self._order_id(existing))
                    )

                sources = self.repository.lock_active_snapshot_sources(
                    session, sorted(quantities)
                )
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
                total_minor = (
                    subtotal_minor - payload.discount_minor + payload.shipping_fee_minor
                )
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
                response = self._to_response(order, order_items)

        return response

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
            total_minor=order.total_minor,
            items=[
                OrderSnapshotItemResponse(
                    variant_id=item.variant_id,
                    sku_at_purchase=item.sku_at_purchase,
                    product_name_at_purchase=item.product_name_at_purchase,
                    size_at_purchase=item.size_at_purchase,
                    color_at_purchase=item.color_at_purchase,
                    unit_price_minor=item.unit_price_minor,
                    quantity=item.quantity,
                    line_subtotal_minor=item.unit_price_minor * item.quantity,
                )
                for item in items
            ],
        )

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


class OrderStatusService:
    """Apply one valid admin fulfilment transition and persist its audit trail."""

    def __init__(self, repository: OrderRepository) -> None:
        self.repository = repository

    def transition(
        self,
        order_code: str,
        next_status: AdminOrderStatus,
        changed_by_user_id: int,
    ) -> OrderStatusResponse:
        with self.repository.session_factory() as session:
            with session.begin():
                order = self.repository.lock_by_order_code(session, order_code)
                if order is None:
                    raise NotFoundError(detail=f"Order {order_code} not found")

                previous_status = order.status
                if ORDER_STATUS_TRANSITIONS.get(previous_status) != next_status:
                    raise ConflictError(
                        detail=(
                            f"Cannot transition order from {previous_status} to {next_status}"
                        )
                    )

                changed_at = self.repository.database_time(session)
                order.status = next_status
                if next_status == "completed":
                    order.completed_at = changed_at
                order_id = order.id
                if order_id is None:
                    raise RuntimeError("Order must be persisted before its status can change")
                self.repository.add_status_history(
                    session,
                    order_id=order_id,
                    previous_status=previous_status,
                    next_status=next_status,
                    changed_by_user_id=changed_by_user_id,
                    changed_at=changed_at,
                )
                session.flush()
                return OrderStatusResponse(
                    order_code=order.order_code,
                    status=order.status,
                    completed_at=order.completed_at,
                )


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

    def get_order(self, user_id: int, order_code: str) -> CustomerOrderDetailResponse:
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
            return CustomerOrderDetailResponse(
                **summary.model_dump(),
                recipient_name=order.recipient_name,
                recipient_phone=order.recipient_phone,
                shipping_address_text=order.shipping_address_text,
                subtotal_minor=order.subtotal_minor,
                discount_minor=order.discount_minor,
                shipping_fee_minor=order.shipping_fee_minor,
                items=[
                    OrderSnapshotItemResponse(
                        variant_id=item.variant_id,
                        sku_at_purchase=item.sku_at_purchase,
                        product_name_at_purchase=item.product_name_at_purchase,
                        size_at_purchase=item.size_at_purchase,
                        color_at_purchase=item.color_at_purchase,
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
