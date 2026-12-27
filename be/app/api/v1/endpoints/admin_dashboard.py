"""BS-15 admin dashboard routes."""

from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends

from app.core.container import Container
from app.core.dependencies import get_admin_user
from app.model.user import User
from app.schema.admin_dashboard_schema import AdminDashboardResponse
from app.services.admin_dashboard_service import AdminDashboardService

router = APIRouter(prefix="/admin/dashboard", tags=["admin dashboard"])
Admin = Annotated[User, Depends(get_admin_user)]
Service = Annotated[AdminDashboardService, Depends(Provide[Container.admin_dashboard_service])]


@router.get("", response_model=AdminDashboardResponse)
@inject
def get_dashboard(admin: Admin, service: Service) -> AdminDashboardResponse:
    return service.get_summary()
