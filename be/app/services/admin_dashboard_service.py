"""Service for BS-15 admin dashboard metrics."""

from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy.orm import Session

from app.repository.admin_dashboard_repository import AdminDashboardRepository
from app.schema.admin_dashboard_schema import AdminDashboardResponse, AdminDashboardRevenuePoint


class AdminDashboardService:
    def __init__(
        self,
        repository: AdminDashboardRepository,
        session_factory: Callable[[], AbstractContextManager[Session]],
    ) -> None:
        self.repository = repository
        self.session_factory = session_factory

    def analytics(self, days: int):
        with self.session_factory() as session:
            return self.repository.analytics(session, days)

    def get_summary(self) -> AdminDashboardResponse:
        with self.session_factory() as session:
            return self.repository.get_summary(session)

    def get_revenue_series(
        self,
        brand_id: int | None = None,
        product_id: int | None = None,
        period: str = "day",
    ) -> list[AdminDashboardRevenuePoint]:
        with self.session_factory() as session:
            return self.repository.get_revenue_series(
                session, brand_id=brand_id, product_id=product_id, period=period
            )
