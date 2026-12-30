"""BS-15 admin dashboard routes."""

from typing import Annotated, Literal

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Query

from app.core.container import Container
from app.core.dependencies import get_admin_user
from app.model.user import User
from app.schema.admin_dashboard_schema import AdminDashboardResponse, AdminDashboardRevenuePoint, DashboardAnalytics
from app.services.admin_dashboard_service import AdminDashboardService

router = APIRouter(prefix="/admin/dashboard", tags=["admin dashboard"])
Admin = Annotated[User, Depends(get_admin_user)]
Service = Annotated[AdminDashboardService, Depends(Provide[Container.admin_dashboard_service])]


@router.get("", response_model=AdminDashboardResponse)
@inject
def get_dashboard(admin: Admin, service: Service) -> AdminDashboardResponse:
    return service.get_summary()


@router.get("/revenue", response_model=list[AdminDashboardRevenuePoint])
@inject
def get_revenue(
    admin: Admin,
    service: Service,
    brand_id: Annotated[int | None, Query(gt=0, le=2147483647)] = None,
    product_id: Annotated[int | None, Query(gt=0, le=2147483647)] = None,
    period: Annotated[Literal["day", "month", "year"], Query()] = "day",
) -> list[AdminDashboardRevenuePoint]:
    return service.get_revenue_series(brand_id=brand_id, product_id=product_id, period=period)


@router.get("/analytics", response_model=DashboardAnalytics)
@inject
def analytics(admin: Admin, service: Service, days: Annotated[int, Query(ge=1, le=366)] = 30):
    return service.analytics(days)
