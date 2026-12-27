from sqlalchemy import select, update
from datetime import datetime
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.model.inventory_reservation import InventoryReservation
from app.model.order import Order
from app.model.payment import Payment
from app.model.payment_event import PaymentEvent
from app.repository.inventory_repository import InventoryRepository


class PaymentRepository:
    @staticmethod
    def live_hold_deadline(session: Session, order_id: int) -> datetime | None:
        inventory = InventoryRepository(session)
        holds = inventory.reservations(order_id)
        now = inventory.database_time()
        if not holds or any(hold.status != "held" or hold.expires_at <= now for hold in holds):
            return None
        return min(hold.expires_at for hold in holds)

    @staticmethod
    def extend_holds(session: Session, order_id: int, deadline: datetime) -> None:
        # The caller owns the order lock shared with capture, release and expiry.
        session.execute(
            update(InventoryReservation)
            .where(
                InventoryReservation.order_id == order_id,
                InventoryReservation.status == "held",
                InventoryReservation.expires_at < deadline,
            )
            .values(expires_at=deadline)
        )

    @staticmethod
    def claim_event(session: Session, event_id: str, event_type: str) -> PaymentEvent | None:
        return session.scalar(
            insert(PaymentEvent)
            .values(
                method="stripe", external_event_id=event_id, event_type=event_type,
                processing_status="pending",
            )
            .on_conflict_do_nothing(constraint="uq_payment_events_external")
            .returning(PaymentEvent)
        )

    @staticmethod
    def lock_attempt(
        session: Session, *, session_id: str | None = None, intent_id: str | None = None
    ) -> tuple[Order, Payment] | None:
        if session_id:
            match = Payment.external_session_id == session_id
        elif intent_id:
            match = Payment.external_transaction_id == intent_id
        else:
            return None
        return session.execute(
            select(Order, Payment)
            .join(Payment, Payment.order_id == Order.id)
            .where(Payment.method == "stripe", match)
            .with_for_update()
        ).tuples().one_or_none()

    @staticmethod
    def lock_order(session: Session, user_id: int, order_code: str) -> Order | None:
        session.flush()
        return session.scalar(
            select(Order)
            .where(Order.user_id == user_id, Order.order_code == order_code)
            .with_for_update()
            .execution_options(populate_existing=True)
        )

    @staticmethod
    def stripe_attempts(session: Session, order_id: int) -> list[Payment]:
        statement = (
            select(Payment)
            .where(Payment.order_id == order_id, Payment.method == "stripe")
            .order_by(Payment.id.desc())
            .execution_options(populate_existing=True)
        )
        return list(session.scalars(statement))
