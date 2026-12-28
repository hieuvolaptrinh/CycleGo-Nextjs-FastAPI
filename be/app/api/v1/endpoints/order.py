"""Admin order lifecycle endpoints for MC08."""

from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, BackgroundTasks, Depends, Path, Query

from app.core.container import Container
from app.core.dependencies import get_admin_user, get_current_user
from app.core.exceptions_handler import ConflictError
from app.model.user import User
from app.schema.order_schema import (
    CheckoutOrderCreate,
    CheckoutOrderResponse,
    StorefrontOrderDetailResponse,
    EmailRetryResponse,
    OrderPage,
    OrderStatusResponse,
    OrderStatusUpdate,
    ShippingQuoteRequest,
    ShippingQuoteResponse,
    CheckoutQuoteResponse,
)
from app.services.order_email_service import OrderEmailService
from app.services.inventory_service import InsufficientStock, ReservationConflict
from app.services.order_service import (
    CheckoutKeyConflict,
    CheckoutOrderService,
    EmptyCart,
    OrderReadService,
    OrderStatusService,
    SnapshotVariantUnavailable,
)


router = APIRouter(tags=["order"])
OrderCode = Annotated[str, Path(min_length=1, max_length=32)]


def _raise_checkout_error(error: Exception) -> None:
    if isinstance(error, EmptyCart):
        raise ConflictError("cart_empty")
    if isinstance(error, CheckoutKeyConflict):
        raise ConflictError("checkout_key_reused")
    if isinstance(error, SnapshotVariantUnavailable):
        conflict = ConflictError("checkout_variant_unavailable")
        conflict.errors = [
            {"variant_id": variant_id, "message": "variant_unavailable"}
            for variant_id in error.variant_ids
        ]
        raise conflict
    if isinstance(error, InsufficientStock):
        conflict = ConflictError("insufficient_stock")
        conflict.errors = [
            {
                "variant_id": shortage.variant_id,
                "requested": shortage.requested,
                "available": shortage.available,
            }
            for shortage in error.shortages
        ]
        raise conflict
    if isinstance(error, ReservationConflict):
        raise ConflictError(str(error))
    raise error


@router.post("/orders", response_model=CheckoutOrderResponse)
@inject
def create_order(
    payload: CheckoutOrderCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[
        CheckoutOrderService, Depends(Provide[Container.checkout_order_service])
    ],
) -> CheckoutOrderResponse:
    try:
        return service.create_order(current_user.id, payload)
    except (
        EmptyCart,
        CheckoutKeyConflict,
        SnapshotVariantUnavailable,
        InsufficientStock,
        ReservationConflict,
    ) as error:
        _raise_checkout_error(error)


@router.post("/orders/shipping-quote", response_model=ShippingQuoteResponse)
@inject
def shipping_quote(
    payload: ShippingQuoteRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CheckoutOrderService, Depends(Provide[Container.checkout_order_service])],
) -> ShippingQuoteResponse:
    return service.shipping_quote(current_user.id, payload)


@router.post("/orders/quote", response_model=CheckoutQuoteResponse)
@inject
def checkout_quote(
    payload: ShippingQuoteRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[CheckoutOrderService, Depends(Provide[Container.checkout_order_service])],
) -> CheckoutQuoteResponse:
    try:
        return service.quote(current_user.id, payload)
    except (EmptyCart, SnapshotVariantUnavailable) as error:
        _raise_checkout_error(error)


@router.get("/orders", response_model=OrderPage)
@inject
def list_orders(
    service: Annotated[OrderReadService, Depends(Provide[Container.order_read_service])],
    current_user: Annotated[User, Depends(get_current_user)],
    page: Annotated[int, Query(ge=1, le=2_147_483_647)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> OrderPage:
    return service.list_orders(current_user.id, page, page_size)


@router.get("/orders/{order_code}", response_model=StorefrontOrderDetailResponse)
@inject
def get_order(
    order_code: OrderCode,
    service: Annotated[OrderReadService, Depends(Provide[Container.order_read_service])],
    current_user: Annotated[User, Depends(get_current_user)],
) -> StorefrontOrderDetailResponse:
    return service.get_order(current_user.id, order_code)


@router.post("/orders/{order_code}/resend-email", response_model=EmailRetryResponse, status_code=202)
@inject
def resend_order_email(
    order_code: OrderCode,
    tasks: BackgroundTasks,
    service: Annotated[OrderEmailService, Depends(Provide[Container.order_email_service])],
    current_user: Annotated[User, Depends(get_current_user)],
) -> EmailRetryResponse:
    service.retry(current_user.id, order_code)
    tasks.add_task(service.deliver, order_code)
    return EmailRetryResponse()


@router.post("/orders/{order_code}/cancel", response_model=OrderStatusResponse)
@inject
def cancel_order(
    tasks: BackgroundTasks,
    email: Annotated[OrderEmailService, Depends(Provide[Container.order_email_service])],
    order_code: OrderCode,
    service: Annotated[CheckoutOrderService, Depends(Provide[Container.checkout_order_service])],
    current_user: Annotated[User, Depends(get_current_user)],
) -> OrderStatusResponse:
    result = service.cancel_order(current_user.id, order_code)
    if result.status == "PAID":
        tasks.add_task(email.deliver, order_code)
    return result


@router.patch("/admin/orders/{order_code}/status", response_model=OrderStatusResponse)
@inject
def update_order_status(
    tasks: BackgroundTasks,
    email: Annotated[OrderEmailService, Depends(Provide[Container.order_email_service])],
    order_code: OrderCode,
    payload: OrderStatusUpdate,
    service: Annotated[
        OrderStatusService, Depends(Provide[Container.order_status_service])
    ],
    admin: Annotated[User, Depends(get_admin_user)],
) -> OrderStatusResponse:
    result = service.transition(order_code, payload.status, admin.id, reason=payload.reason)
    if result.status == "PAID":
        tasks.add_task(email.deliver, order_code)
    return result
