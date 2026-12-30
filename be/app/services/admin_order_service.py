"""VH05 admin order search and detail read operations."""

from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy.orm import Session

from app.core.exceptions_handler import NotFoundError
from app.model.order import Order
from app.model.user import User
from app.repository.admin_order_repository import AdminOrderRepository
from app.repository.order_repository import OrderRepository
from app.schema.admin_order_schema import (
    AdminOrderCustomerSummary,
    AdminOrderDetailResponse,
    AdminOrderFilters,
    AdminOrderHistoryEntry,
    AdminOrderPage,
    AdminOrderSummaryResponse,
)
from app.schema.order_schema import OrderSnapshotItemResponse
from app.services.order_service import can_admin_cancel_order, order_delivery_info


class AdminOrderService:
    def __init__(
        self,
        repository: AdminOrderRepository,
        session_factory: Callable[[], AbstractContextManager[Session]],
    ) -> None:
        self.repository = repository
        self.session_factory = session_factory

    def list_orders(self, filters: AdminOrderFilters) -> AdminOrderPage:
        with self.session_factory() as session:
            rows, total = self.repository.list_orders(session, filters)
            if not rows:
                return AdminOrderPage(
                    items=[],
                    page=filters.page,
                    page_size=filters.page_size,
                    total=total,
                )

            order_ids = [self._order_id(order) for order, _ in rows]
            items_by_order = OrderRepository.list_items_for_orders(session, order_ids)
            payment_statuses = OrderRepository.latest_payment_statuses(session, order_ids)

            return AdminOrderPage(
                items=[
                    self._to_summary(
                        order,
                        user,
                        len(items_by_order[self._order_id(order)]),
                        payment_statuses.get(self._order_id(order)),
                    )
                    for order, user in rows
                ],
                page=filters.page,
                page_size=filters.page_size,
                total=total,
            )

    def get_order(self, order_code: str) -> AdminOrderDetailResponse:
        with self.session_factory() as session:
            found = self.repository.find_by_order_code(session, order_code)
            if found is None:
                raise NotFoundError(detail=f"Order {order_code} not found")

            order, user = found
            order_id = self._order_id(order)
            items = OrderRepository.list_items(session, order_id)
            payment_status = OrderRepository.latest_payment_statuses(
                session, [order_id]
            ).get(order_id)
            summary = self._to_summary(order, user, len(items), payment_status)
            delivery = order_delivery_info(session, order)
            return AdminOrderDetailResponse(
                **summary.model_dump(),
                **delivery,
                can_cancel=can_admin_cancel_order(
                    session, order, payment_needs_review=delivery["payment_needs_review"]
                ),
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
                        options_at_purchase=item.options_at_purchase,
                        color_hex_at_purchase=item.color_hex_at_purchase,
                        unit_price_minor=item.unit_price_minor,
                        quantity=item.quantity,
                        line_subtotal_minor=item.unit_price_minor * item.quantity,
                    )
                    for item in items
                ],
            )

    def get_history(self, order_code: str) -> list[AdminOrderHistoryEntry]:
        with self.session_factory() as session:
            found = self.repository.find_by_order_code(session, order_code)
            if found is None:
                raise NotFoundError(detail=f"Order {order_code} not found")
            order_id = self._order_id(found[0])
            return [
                AdminOrderHistoryEntry(
                    previous_status=entry.previous_status,
                    next_status=entry.next_status,
                    changed_at=entry.changed_at,
                    changed_by_user_id=entry.changed_by_user_id,
                    changed_by_name=name,
                    reason=entry.reason,
                )
                for entry, name in self.repository.list_history(session, order_id)
            ]

    @staticmethod
    def _to_summary(
        order: Order,
        user: User,
        item_count: int,
        payment_status: str | None,
    ) -> AdminOrderSummaryResponse:
        if order.created_at is None:
            raise RuntimeError("Order must have a creation timestamp")
        if user.id is None:
            raise RuntimeError("Order customer must have a persisted id")
        return AdminOrderSummaryResponse(
            order_code=order.order_code,
            status=order.status,
            payment_status=payment_status,
            created_at=order.created_at,
            completed_at=order.completed_at,
            currency=order.currency,
            total_minor=order.total_minor,
            item_count=item_count,
            recipient_name=order.recipient_name,
            customer=AdminOrderCustomerSummary(
                id=user.id,
                email=user.email,
                full_name=user.full_name,
            ),
        )

    @staticmethod
    def _order_id(order: Order) -> int:
        if order.id is None:
            raise RuntimeError("Order must be persisted before it is used")
        return order.id
