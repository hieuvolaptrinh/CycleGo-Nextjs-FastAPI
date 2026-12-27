"""VH05 admin order search and detail routes."""

from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Path, Query

from app.core.container import Container
from app.core.dependencies import get_admin_user
from app.model.user import User
from app.schema.admin_order_schema import (
    AdminOrderDetailResponse,
    AdminOrderFilters,
    AdminOrderHistoryEntry,
    AdminOrderPage,
)
from app.services.admin_order_service import AdminOrderService

router = APIRouter(prefix="/admin/orders", tags=["admin orders"])
OrderCode = Annotated[str, Path(min_length=1, max_length=32)]
Admin = Annotated[User, Depends(get_admin_user)]
Service = Annotated[AdminOrderService, Depends(Provide[Container.admin_order_service])]


@router.get("", response_model=AdminOrderPage)
@inject
def list_orders(
    admin: Admin,
    service: Service,
    filters: Annotated[AdminOrderFilters, Query()],
) -> AdminOrderPage:
    return service.list_orders(filters)


@router.get("/{order_code}", response_model=AdminOrderDetailResponse)
@inject
def get_order(
    order_code: OrderCode,
    admin: Admin,
    service: Service,
) -> AdminOrderDetailResponse:
    return service.get_order(order_code)


@router.get("/{order_code}/history", response_model=list[AdminOrderHistoryEntry])
@inject
def get_order_history(
    order_code: OrderCode,
    admin: Admin,
    service: Service,
) -> list[AdminOrderHistoryEntry]:
    return service.get_history(order_code)
