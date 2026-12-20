from sqlalchemy import select
from sqlalchemy.orm import Session

from app.model.order import Order
from app.model.payment import Payment


class PaymentRepository:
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
