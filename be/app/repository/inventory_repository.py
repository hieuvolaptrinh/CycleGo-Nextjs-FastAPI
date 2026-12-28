from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.model.inventory import Inventory
from app.model.inventory_reservation import InventoryReservation
from app.model.order import Order
from app.model.order_item import OrderItem


class InventoryRepository:
    def __init__(self, session: Session):
        self.session = session

    def lock_order(self, order_id: int) -> Order | None:
        # The order row serializes even the first reserve call, when no holds exist yet.
        self.session.flush()
        statement = (
            select(Order)
            .where(Order.id == order_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        return self.session.scalar(statement)

    def order_quantities(self, order_id: int) -> dict[int, int]:
        statement = (
            select(OrderItem.variant_id, func.sum(OrderItem.quantity))
            .where(OrderItem.order_id == order_id)
            .group_by(OrderItem.variant_id)
        )
        return dict(self.session.execute(statement).tuples().all())

    def reservations(self, order_id: int) -> list[InventoryReservation]:
        statement = (
            select(InventoryReservation)
            .where(InventoryReservation.order_id == order_id)
            .order_by(InventoryReservation.variant_id)
            .execution_options(populate_existing=True)
        )
        return list(self.session.scalars(statement))

    def lock_stock(self, variant_ids: list[int]) -> dict[int, Inventory]:
        statement = (
            select(Inventory)
            .where(Inventory.variant_id.in_(variant_ids))
            .order_by(Inventory.variant_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        return {stock.variant_id: stock for stock in self.session.scalars(statement)}

    def add_reservations(self, reservations: list[InventoryReservation]) -> None:
        self.session.add_all(reservations)
        self.session.flush()

    def lock_expiring_order(self, held_status: str, after_id: int = 0) -> int | None:
        self.session.flush()
        has_expired_hold = (
            select(InventoryReservation.id)
            .where(
                InventoryReservation.order_id == Order.id,
                InventoryReservation.status == held_status,
                InventoryReservation.expires_at <= func.clock_timestamp(),
            )
            .exists()
        )
        statement = (
            select(Order.id)
            .where(has_expired_hold, Order.id > after_id)
            .order_by(Order.id)
            .limit(1)
            .with_for_update(skip_locked=True)
        )
        return self.session.scalar(statement)

    def database_time(self) -> datetime:
        return self.session.execute(select(func.clock_timestamp())).scalar_one()
