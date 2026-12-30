from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.model.order import Order
from app.model.vip_tier import VipTier


class VipRepository:
    def __init__(self, session_factory: Callable[[], AbstractContextManager[Session]]):
        self.session_factory = session_factory

    def completed_spend(self, user_id: int) -> int:
        """Sum of total_minor over the user's orders with status COMPLETED."""
        with self.session_factory() as session:
            return int(session.scalar(
                select(func.coalesce(func.sum(Order.total_minor), 0)).where(
                    Order.user_id == user_id, Order.status == "COMPLETED"
                )
            ))

    def tiers(self) -> list[VipTier]:
        with self.session_factory() as session:
            return list(session.scalars(select(VipTier).order_by(VipTier.min_completed_spend_minor)))
