"""Service for BS-15 admin dashboard metrics."""

from collections.abc import Callable
from contextlib import AbstractContextManager

from sqlalchemy.orm import Session

from app.repository.admin_dashboard_repository import AdminDashboardRepository
from app.schema.admin_dashboard_schema import AdminDashboardResponse


class AdminDashboardService:
    def __init__(
        self,
        repository: AdminDashboardRepository,
        session_factory: Callable[[], AbstractContextManager[Session]],
    ) -> None:
        self.repository = repository
        self.session_factory = session_factory

    def get_summary(self) -> AdminDashboardResponse:
        with self.session_factory() as session:
            return self.repository.get_summary(session)
