from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, Depends

from app.core.container import Container
from app.core.dependencies import get_current_user
from app.model.user import User
from app.schema.payment_schema import CheckoutSessionCreate, CheckoutSessionResponse
from app.services.payment_service import PaymentService

router = APIRouter(prefix="/payments", tags=["payments"])


@router.post("/stripe/checkout-session", response_model=CheckoutSessionResponse)
@inject
def create_checkout_session(
    payload: CheckoutSessionCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[PaymentService, Depends(Provide[Container.payment_service])],
) -> CheckoutSessionResponse:
    return service.create_checkout_session(current_user.id, payload.order_code)
