from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.model.order import Order
from app.model.vip_tier import VipTier
from app.model.user import User
from app.schema.admin_customer_schema import AdminCustomerFilters
from app.services.vip_service import pick_tier


class AdminCustomerRepository:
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
        result = session.execute(
            select(
                User,
                func.count(Order.id),
                func.coalesce(func.sum(Order.total_minor).filter(Order.status == "COMPLETED"), 0),
            )
            .outerjoin(Order, Order.user_id == User.id)
            .where(User.id == customer_id, User.role == "customer")
            .group_by(User.id)
        ).one_or_none()
        if result is None:
            return None
        customer, order_count, total_spent = result
        return customer, order_count, int(total_spent)

    @staticmethod
    def vip_tier_code(session: Session, spend_minor: int) -> str | None:
        tier = pick_tier(session.scalars(select(VipTier)).all(), spend_minor)
        return tier.code if tier else None
