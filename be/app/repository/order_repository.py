"""Database reads and row locks used while persisting order snapshots."""

from collections.abc import Callable
from contextlib import AbstractContextManager
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.model.order import Order
from app.model.order_item import OrderItem
from app.model.product import Product
from app.model.product_variant import ProductVariant


@dataclass(frozen=True)
class SnapshotSource:
    variant: ProductVariant
    product_name: str


class OrderRepository:
    def __init__(self, session_factory: Callable[[], AbstractContextManager[Session]]):
        self.session_factory = session_factory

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
    def lock_active_snapshot_sources(
        session: Session, variant_ids: list[int]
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
            .with_for_update()
        )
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
