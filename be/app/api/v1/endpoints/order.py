"""Admin order lifecycle endpoints for MC08."""

from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Path, Query

from app.core.container import Container
from app.core.dependencies import get_admin_user, get_current_user
from app.model.user import User
from app.schema.order_schema import (
    CustomerOrderDetailResponse,
    OrderPage,
    OrderStatusResponse,
    OrderStatusUpdate,
)
from app.services.order_service import OrderReadService, OrderStatusService


router = APIRouter(tags=["order"])
OrderCode = Annotated[str, Path(min_length=1, max_length=32)]


@router.get("/orders", response_model=OrderPage)
@inject
def list_orders(
    service: Annotated[OrderReadService, Depends(Provide[Container.order_read_service])],
    current_user: Annotated[User, Depends(get_current_user)],
    page: Annotated[int, Query(ge=1, le=2_147_483_647)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> OrderPage:
    return service.list_orders(current_user.id, page, page_size)


@router.get("/orders/{order_code}", response_model=CustomerOrderDetailResponse)
@inject
def get_order(
    order_code: OrderCode,
    service: Annotated[OrderReadService, Depends(Provide[Container.order_read_service])],
    current_user: Annotated[User, Depends(get_current_user)],
) -> CustomerOrderDetailResponse:
    return service.get_order(current_user.id, order_code)


@router.patch("/admin/orders/{order_code}/status", response_model=OrderStatusResponse)
@inject
def update_order_status(
    order_code: OrderCode,
    payload: OrderStatusUpdate,
    service: Annotated[
        OrderStatusService, Depends(Provide[Container.order_status_service])
    ],
    admin: Annotated[User, Depends(get_admin_user)],
) -> OrderStatusResponse:
    return service.transition(order_code, payload.status, admin.id)
