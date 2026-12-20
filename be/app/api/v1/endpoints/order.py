"""Admin order lifecycle endpoints for MC08."""

from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends, Path

from app.core.container import Container
from app.core.dependencies import get_admin_user
from app.model.user import User
from app.schema.order_schema import OrderStatusResponse, OrderStatusUpdate
from app.services.order_service import OrderStatusService


router = APIRouter(prefix="/admin/orders", tags=["order"])
OrderCode = Annotated[str, Path(min_length=1, max_length=32)]


@router.patch("/{order_code}/status", response_model=OrderStatusResponse)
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
