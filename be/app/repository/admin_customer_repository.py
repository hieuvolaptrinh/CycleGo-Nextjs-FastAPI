from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.model.order import Order
from app.model.user import User
from app.model.vip_tier import VipTier
from app.schema.admin_customer_schema import AdminCustomerFilters


class AdminCustomerRepository:
    def list_vip_tiers(self, session: Session) -> list[VipTier]:
        return list(
            session.scalars(
                select(VipTier).order_by(VipTier.min_completed_spend_minor, VipTier.id)
            )
        )

    def order_stats_by_user(
        self, session: Session, user_ids: list[int]
    ) -> dict[int, tuple[int, int]]:
        if not user_ids:
            return {}
        completed_spend = func.coalesce(
            func.sum(case((Order.status == "COMPLETED", Order.total_minor), else_=0)),
            0,
        )
        rows = session.execute(
            select(Order.user_id, func.count(Order.id), completed_spend)
            .where(Order.user_id.in_(user_ids))
            .group_by(Order.user_id)
        ).all()
        return {int(user_id): (int(order_count), int(total_spent)) for user_id, order_count, total_spent in rows}

    def list_customers(self, session: Session, filters: AdminCustomerFilters) -> tuple[list[User], int]:
        statement = select(User).where(User.role == "customer")
        if filters.q:
            statement = statement.where(or_(
                User.full_name.icontains(filters.q, autoescape=True),
                User.email.icontains(filters.q, autoescape=True),
            ))
        total = session.scalar(select(func.count()).select_from(statement.with_only_columns(User.id).subquery())) or 0
        rows = session.scalars(
            statement.order_by(User.id.desc())
            .offset((filters.page - 1) * filters.page_size)
            .limit(filters.page_size)
        ).all()
        return list(rows), total

    def get_customer(self, session: Session, customer_id: int) -> tuple[User, int, int] | None:
        completed_spend = func.coalesce(
            func.sum(case((Order.status == "COMPLETED", Order.total_minor), else_=0)),
            0,
        )
        result = session.execute(
            select(User, func.count(Order.id), completed_spend)
            .outerjoin(Order, Order.user_id == User.id)
            .where(User.id == customer_id, User.role == "customer")
            .group_by(User.id)
        ).one_or_none()
        if result is None:
            return None
        customer, order_count, total_spent = result
        return customer, int(order_count), int(total_spent)
