"""Database reads for VH05 admin order search and detail."""

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.model.order import Order
from app.model.order_status_history import OrderStatusHistory
from app.model.user import User
from app.schema.admin_order_schema import AdminOrderFilters


class AdminOrderRepository:
    def list_history(
        self, session: Session, order_id: int
    ) -> list[tuple[OrderStatusHistory, str | None]]:
        rows = session.execute(
            select(OrderStatusHistory, User.full_name)
            .join(User, User.id == OrderStatusHistory.changed_by_user_id)
            .where(OrderStatusHistory.order_id == order_id)
            .order_by(OrderStatusHistory.changed_at, OrderStatusHistory.id)
        )
        return [(entry, name) for entry, name in rows]

    def list_orders(
        self, session: Session, filters: AdminOrderFilters
    ) -> tuple[list[tuple[Order, User]], int]:
        statement = select(Order, User).join(User, User.id == Order.user_id)

        if filters.q:
            statement = statement.where(
                or_(
                    Order.order_code.icontains(filters.q, autoescape=True),
                    User.email.icontains(filters.q, autoescape=True),
                    User.full_name.icontains(filters.q, autoescape=True),
                    Order.recipient_name.icontains(filters.q, autoescape=True),
                )
            )
        if filters.status is not None:
            statement = statement.where(func.upper(Order.status) == filters.status)
        if filters.customer_id is not None:
            statement = statement.where(Order.user_id == filters.customer_id)

        total = (
            session.scalar(
                select(func.count()).select_from(
                    statement.with_only_columns(Order.id).subquery()
                )
            )
            or 0
        )
        if total == 0:
            return [], 0

        paginated = (
            statement.order_by(Order.created_at.desc(), Order.id.desc())
            .offset((filters.page - 1) * filters.page_size)
            .limit(filters.page_size)
        )
        rows = [(order, user) for order, user in session.execute(paginated).all()]
        return rows, total

    def find_by_order_code(
        self, session: Session, order_code: str
    ) -> tuple[Order, User] | None:
        row = session.execute(
            select(Order, User)
            .join(User, User.id == Order.user_id)
            .where(Order.order_code == order_code)
        ).first()
        if row is None:
            return None
        return row[0], row[1]
