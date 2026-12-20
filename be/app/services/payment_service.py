from collections.abc import Callable
from contextlib import AbstractContextManager
from datetime import timedelta

import stripe
from sqlalchemy.orm import Session

from app.core.config import configs
from app.core.exceptions_handler import AppError, ConflictError, NotFoundError, ValidationError
from app.model.payment import Payment
from app.repository.order_repository import OrderRepository
from app.repository.payment_repository import PaymentRepository
from app.schema.payment_schema import CheckoutSessionResponse
from app.services.order_service import PENDING_PAYMENT, VND

# Allow time for the request to reach Stripe before its 30-minute minimum.
SESSION_TTL = timedelta(minutes=31)


class PaymentService:
    def __init__(
        self,
        repository: PaymentRepository,
        session_factory: Callable[[], AbstractContextManager[Session]],
    ) -> None:
        self.repository = repository
        self.session_factory = session_factory

    def create_checkout_session(
        self, user_id: int, order_code: str, *, session: Session | None = None
    ) -> CheckoutSessionResponse:
        """HH08 can pass its transaction and keep ownership of commit/rollback."""
        if session is None:
            with self.session_factory() as db, db.begin():
                return self.create_checkout_session(user_id, order_code, session=db)

        order = self.repository.lock_order(session, user_id, order_code)
        if order is None:
            raise NotFoundError("order_not_found")
        if order.status != PENDING_PAYMENT or order.payment_status == "PAID":
            raise ConflictError("order_not_payable")

        attempts = self.repository.stripe_attempts(session, order.id)
        if any(payment.status == "PAID" for payment in attempts):
            raise ConflictError("order_not_payable")
        key = configs.STRIPE_SECRET_KEY
        if not (
            key.startswith(("sk_test_", "rk_test_"))
            and configs.STRIPE_SUCCESS_URL
            and configs.STRIPE_CANCEL_URL
        ):
            raise AppError(503, "STRIPE_NOT_CONFIGURED", "stripe_test_not_configured")

        try:
            for payment in attempts:
                if payment.status != "PENDING" or not payment.external_session_id:
                    continue
                checkout = stripe.checkout.Session.retrieve(payment.external_session_id, api_key=key)
                if checkout.status == "expired":
                    payment.status = "EXPIRED"
                    continue
                # A completed session may still be waiting for its webhook.
                if checkout.status != "open" or checkout.payment_status != "unpaid":
                    raise ConflictError("order_not_payable")
                if (
                    checkout.client_reference_id != order_code
                    or checkout.amount_total != order.total_minor
                    or checkout.currency != "vnd"
                ):
                    raise ConflictError("stripe_session_mismatch")
                return self._response(checkout)

            expires_at = OrderRepository.database_time(session) + SESSION_TTL
            metadata = {"order_code": order_code}
            checkout = stripe.checkout.Session.create(
                api_key=key,
                idempotency_key=f"checkout:{order_code}:{len(attempts) + 1}",
                mode="payment",
                line_items=[{
                    "price_data": {
                        "currency": "vnd",
                        "product_data": {"name": f"Đơn hàng {order_code}"},
                        "unit_amount": order.total_minor,
                    },
                    "quantity": 1,
                }],
                client_reference_id=order_code,
                metadata=metadata,
                payment_intent_data={"metadata": metadata},
                success_url=configs.STRIPE_SUCCESS_URL,
                cancel_url=configs.STRIPE_CANCEL_URL,
                expires_at=int(expires_at.timestamp()),
            )
        except stripe.StripeError as error:
            if error.code in {"amount_too_large", "amount_too_small"}:
                raise ValidationError(f"stripe_{error.code}") from None
            if error.code == "parameter_invalid_integer" and (error.param or "").endswith("[unit_amount]"):
                raise ValidationError("stripe_invalid_amount") from None
            raise AppError(502, "STRIPE_ERROR", "stripe_checkout_failed") from None

        result = self._response(checkout)
        session.add(Payment(
            order_id=order.id,
            method="stripe",
            status="PENDING",
            external_session_id=result.session_id,
            amount_minor=order.total_minor,
            currency=VND,
        ))
        session.flush()
        return result

    @staticmethod
    def _response(checkout: stripe.checkout.Session) -> CheckoutSessionResponse:
        if not checkout.url:
            raise AppError(502, "STRIPE_ERROR", "stripe_checkout_url_missing")
        return CheckoutSessionResponse(session_id=checkout.id, url=checkout.url)
