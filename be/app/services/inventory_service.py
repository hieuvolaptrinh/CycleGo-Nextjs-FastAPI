from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy.orm import Session

from app.model.inventory_reservation import InventoryReservation
from app.model.order import Order
from app.repository.inventory_repository import InventoryRepository

HELD = "held"
CAPTURED = "captured"
RELEASED = "released"
EXPIRED = "expired"
PENDING_PAYMENT = "PENDING_PAYMENT"
DEFAULT_HOLD_DURATION = timedelta(minutes=15)


@dataclass(frozen=True)
class StockShortage:
    variant_id: int
    requested: int
    available: int


class InsufficientStock(Exception):
    def __init__(self, shortages: list[StockShortage]):
        self.shortages = shortages
        super().__init__("One or more SKUs have insufficient stock")


class ReservationConflict(Exception):
    """The order or its current holds cannot make the requested transition."""


class InventoryService:
    """Allocate stock for an existing order within the caller's transaction."""

    def __init__(self, session: Session):
        self.repository = InventoryRepository(session)

    def reserve(self, order_id: int, *, expires_at: datetime | None = None) -> datetime:
        """Start a hold after locking stock, or return the existing live deadline."""
        if expires_at is not None and expires_at.utcoffset() is None:
            raise ValueError("expires_at must be timezone-aware")
        order = self._require_order(order_id)
        self._require_pending_payment(order)
        requested = self.repository.order_quantities(order_id)
        if not requested:
            raise ReservationConflict("Cannot reserve stock for an order without items")

        holds = self.repository.reservations(order_id)
        if holds:
            deadline = min(hold.expires_at for hold in holds)
            if (
                {hold.variant_id: hold.quantity for hold in holds} == requested
                and all(hold.status == HELD for hold in holds)
                and deadline > self.repository.database_time()
            ):
                return deadline
            raise ReservationConflict("This order already has a different or closed reservation")

        stocks = self.repository.lock_stock(list(requested))
        now = self.repository.database_time()
        if expires_at is None:
            expires_at = now + DEFAULT_HOLD_DURATION
        elif expires_at <= now:
            raise ReservationConflict("Stock reservation deadline has passed")

        shortages = []
        for variant_id, quantity in sorted(requested.items()):
            stock = stocks.get(variant_id)
            available = stock.on_hand - stock.reserved if stock is not None else 0
            if available < quantity:
                shortages.append(StockShortage(variant_id, quantity, available))
        if shortages:
            raise InsufficientStock(shortages)

        holds = []
        for variant_id, quantity in requested.items():
            stocks[variant_id].reserved += quantity
            holds.append(
                InventoryReservation(
                    order_id=order_id,
                    variant_id=variant_id,
                    quantity=quantity,
                    expires_at=expires_at,
                    status=HELD,
                )
            )
        self.repository.add_reservations(holds)
        return expires_at

    def capture(self, order_id: int) -> bool:
        """Consume a live hold once, after payment has been verified by the caller."""
        order = self._require_order(order_id)
        holds = self.repository.reservations(order_id)
        if holds and all(hold.status == CAPTURED for hold in holds):
            return False
        self._require_pending_payment(order)
        self._require_held(holds)
        self._finish(holds, CAPTURED)
        return True

    def release(self, order_id: int) -> bool:
        """Return an order's held stock after cancellation."""
        self._require_order(order_id)
        holds = self.repository.reservations(order_id)
        if all(hold.status in {RELEASED, EXPIRED} for hold in holds):
            return False
        self._require_held(holds)
        self._finish(holds, RELEASED)
        return True

    def expire_next(self) -> int | None:
        """Release one due order per transaction so workers can run concurrently."""
        while (order_id := self.repository.lock_expiring_order(HELD)) is not None:
            holds = self.repository.reservations(order_id)
            now = self.repository.database_time()
            if any(hold.status == HELD and hold.expires_at <= now for hold in holds):
                self._require_held(holds)
                self._finish(holds, EXPIRED)
                return order_id
        return None

    def _require_order(self, order_id: int) -> Order:
        order = self.repository.lock_order(order_id)
        if order is None:
            raise ReservationConflict("Order not found")
        return order

    @staticmethod
    def _require_pending_payment(order: Order) -> None:
        if order.status != PENDING_PAYMENT:
            raise ReservationConflict("Order is not pending payment")

    @staticmethod
    def _require_held(holds: list[InventoryReservation]) -> None:
        if not holds or any(hold.status != HELD for hold in holds):
            raise ReservationConflict("Order has no active stock reservation")

    def _finish(self, holds: list[InventoryReservation], status: str) -> None:
        stocks = self.repository.lock_stock([hold.variant_id for hold in holds])
        if status == CAPTURED:
            now = self.repository.database_time()
            if any(hold.expires_at <= now for hold in holds):
                raise ReservationConflict("Stock reservation has expired; payment needs review")
        for hold in holds:
            stock = stocks[hold.variant_id]
            stock.reserved -= hold.quantity
            if status == CAPTURED:
                stock.on_hand -= hold.quantity
            hold.status = status
