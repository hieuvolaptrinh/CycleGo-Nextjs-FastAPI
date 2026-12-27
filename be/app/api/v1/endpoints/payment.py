from typing import Annotated

from dependency_injector.wiring import Provide, inject
from fastapi import APIRouter, BackgroundTasks, Depends, Header, Request
from starlette.concurrency import run_in_threadpool

from app.core.container import Container
from app.core.dependencies import get_current_user
from app.model.user import User
from app.schema.payment_schema import CheckoutSessionCreate, CheckoutSessionResponse, WebhookResponse
from app.services.payment_service import PaymentService
from app.services.order_email_service import OrderEmailService

router = APIRouter(prefix="/payments", tags=["payments"])


@router.post("/stripe/checkout-session", response_model=CheckoutSessionResponse)
@inject
def create_checkout_session(
    payload: CheckoutSessionCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    service: Annotated[PaymentService, Depends(Provide[Container.payment_service])],
) -> CheckoutSessionResponse:
    return service.create_checkout_session(current_user.id, payload.order_code)


@router.post(
    "/stripe/webhook",
    responses={
        400: {"description": "Invalid signature or payload"},
        500: {"description": "Processing failed"},
        503: {"description": "Stripe is not configured"},
    },
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {"application/json": {"schema": {"type": "object"}}},
        }
    },
)
@inject
async def stripe_webhook(
    request: Request,
    tasks: BackgroundTasks,
    email: Annotated[OrderEmailService, Depends(Provide[Container.order_email_service])],
    service: Annotated[PaymentService, Depends(Provide[Container.payment_service])],
    stripe_signature: Annotated[str, Header()] = "",
) -> WebhookResponse:
    code = await run_in_threadpool(service.handle_webhook, await request.body(), stripe_signature)
    if code:
        tasks.add_task(email.deliver, code)
    return WebhookResponse()
