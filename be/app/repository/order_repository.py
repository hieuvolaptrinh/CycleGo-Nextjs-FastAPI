"""Database reads and row locks used while persisting order snapshots."""

from collections.abc import Callable
from contextlib import AbstractContextManager
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.order_email import OrderEmail
from app.model.user import User
from app.model.order_discount import OrderDiscount
from app.model.order_status_history import OrderStatusHistory
from app.model.payment import Payment
from app.model.payment_event import PaymentEvent
from app.model.product import Product
from app.model.product_image import ProductImage
from app.model.product_variant import ProductVariant


@dataclass(frozen=True)
class SnapshotSource:
    variant: ProductVariant
    product_name: str


class OrderRepository:
    def __init__(self, session_factory: Callable[[], AbstractContextManager[Session]]):
        self.session_factory = session_factory

    @staticmethod
    def item_media(session: Session, variant_ids: list[int]) -> dict[int, dict]:
        # Historical purchases retain their illustration even after delisting.
        # Only link back when the public catalog can still open that variant.
        image = (
            select(ProductImage.url)
            .where(
                ProductImage.product_id == Product.id,
                (ProductImage.variant_id == ProductVariant.id) | ProductImage.variant_id.is_(None),
            )
            .order_by(
                ProductImage.variant_id.is_not(None).desc(), ProductImage.sort_order, ProductImage.id
            )
            .correlate(ProductVariant, Product)
            .limit(1)
            .scalar_subquery()
        )
        rows = session.execute(
            select(ProductVariant.id, Product.slug, Product.is_active, ProductVariant.is_active, image)
            .join(Product, Product.id == ProductVariant.product_id)
            .where(ProductVariant.id.in_(variant_ids))
        )
        return {
            variant: {
                "product_slug": slug if product_active and variant_active else None,
                "image_url": url,
            }
            for variant, slug, product_active, variant_active, url in rows
        }

    @staticmethod
    def order_discounts(session: Session, order_id: int) -> list[OrderDiscount]:
        return list(session.scalars(select(OrderDiscount).where(
            OrderDiscount.order_id == order_id
        ).order_by(OrderDiscount.id)))

    @staticmethod
    def database_time(session: Session) -> datetime:
        return session.scalar(select(func.clock_timestamp()))

    @staticmethod
    def find_by_checkout_key(session: Session, user_id: int, checkout_key: str) -> Order | None:
        statement = (
            select(Order)
            .where(Order.user_id == user_id, Order.checkout_key == checkout_key)
            .with_for_update()
        )
        return session.scalar(statement)

    @staticmethod
    def lock_by_order_code(session: Session, order_code: str) -> Order | None:
        return session.scalar(
            select(Order).where(Order.order_code == order_code).with_for_update()
        )

    @staticmethod
    def list_for_user(
        session: Session, user_id: int, page: int, page_size: int
    ) -> tuple[list[Order], int]:
        statement = select(Order).where(Order.user_id == user_id)
        total = session.scalar(select(func.count()).select_from(statement.subquery())) or 0
        orders = list(
            session.scalars(
                statement.order_by(Order.created_at.desc(), Order.id.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            )
        )
        return orders, total

    @staticmethod
    def find_for_user(
        session: Session, user_id: int, order_code: str, *, lock: bool = False
    ) -> Order | None:
        statement = select(Order).where(Order.user_id == user_id, Order.order_code == order_code)
        if lock:
            statement = statement.with_for_update().execution_options(populate_existing=True)
        return session.scalar(statement)

    @staticmethod
    def queue_confirmation(session: Session, order: Order) -> None:
        email = session.scalar(select(User.email).where(User.id == order.user_id))
        session.add(OrderEmail(order_id=order.id, recipient_email=email))

    @staticmethod
    def paid_order(session: Session, code: str) -> Order | None:
        return session.scalar(select(Order).where(Order.order_code == code, Order.payment_status == "PAID"))

    @staticmethod
    def confirmation(session: Session, order_id: int, *, lock: bool = False) -> OrderEmail | None:
        query = select(OrderEmail).where(OrderEmail.order_id == order_id)
        return session.scalar(query.with_for_update() if lock else query)

    @staticmethod
    def payment_needs_review(session: Session, order_id: int) -> bool:
        review = (
            select(PaymentEvent.id)
            .join(Payment, Payment.id == PaymentEvent.payment_id)
            .where(Payment.order_id == order_id, PaymentEvent.processing_status == "needs_review")
        )
        return session.scalar(select(review.exists()))

    @staticmethod
    def list_items_for_orders(
        session: Session, order_ids: list[int]
    ) -> dict[int, list[OrderItem]]:
        grouped: dict[int, list[OrderItem]] = {order_id: [] for order_id in order_ids}
        if not order_ids:
            return grouped
        for item in session.scalars(
            select(OrderItem)
            .where(OrderItem.order_id.in_(order_ids))
            .order_by(OrderItem.order_id, OrderItem.id)
        ):
            grouped.setdefault(item.order_id, []).append(item)
        return grouped

    @staticmethod
    def latest_payment_statuses(
        session: Session, order_ids: list[int]
    ) -> dict[int, str]:
        statuses: dict[int, str] = {}
        if not order_ids:
            return statuses
        for order_id, status in session.execute(
            select(Payment.order_id, Payment.status)
            .where(Payment.order_id.in_(order_ids))
            .order_by(Payment.order_id, Payment.id.desc())
        ):
            statuses.setdefault(order_id, status)
        return statuses

    @staticmethod
    def has_settled_payment(session: Session, order_id: int) -> bool:
        settled = select(Payment.id).where(
            Payment.order_id == order_id, Payment.status.in_(("PAID", "REFUNDED"))
        )
        return bool(session.scalar(select(settled.exists())))

    @staticmethod
    def add_status_history(
        session: Session,
        *,
        order_id: int,
        previous_status: str,
        next_status: str,
        changed_by_user_id: int,
        changed_at: datetime,
        reason: str | None = None,
    ) -> None:
        session.add(
            OrderStatusHistory(
                order_id=order_id,
                previous_status=previous_status,
                next_status=next_status,
                changed_by_user_id=changed_by_user_id,
                changed_at=changed_at,
                reason=reason,
            )
        )

    @staticmethod
    def lock_active_snapshot_sources(
        session: Session, variant_ids: list[int]
    ) -> dict[int, SnapshotSource]:
        return OrderRepository._snapshot_sources(session, variant_ids, lock=True)

    @staticmethod
    def read_active_snapshot_sources(
        session: Session, variant_ids: list[int]
    ) -> dict[int, SnapshotSource]:
        """Read-only variant prices for previews; takes no row locks."""
        return OrderRepository._snapshot_sources(session, variant_ids, lock=False)

    @staticmethod
    def _snapshot_sources(
        session: Session, variant_ids: list[int], *, lock: bool
    ) -> dict[int, SnapshotSource]:
        statement = (
            select(ProductVariant, Product.name)
            .join(Product, Product.id == ProductVariant.product_id)
            .where(
                ProductVariant.id.in_(variant_ids),
                ProductVariant.is_active.is_(True),
                Product.is_active.is_(True),
            )
            .order_by(ProductVariant.id)
        )
        if lock:
            statement = statement.with_for_update()
        return {
            variant.id: SnapshotSource(variant=variant, product_name=product_name)
            for variant, product_name in session.execute(statement).all()
        }

    @staticmethod
    def list_items(session: Session, order_id: int) -> list[OrderItem]:
        return list(
            session.scalars(
                select(OrderItem)
                .where(OrderItem.order_id == order_id)
                .order_by(OrderItem.id)
            )
        )
