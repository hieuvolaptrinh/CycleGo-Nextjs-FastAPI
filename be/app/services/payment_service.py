from collections.abc import Callable
from contextlib import AbstractContextManager
from datetime import timedelta

import stripe
from loguru import logger
from sqlalchemy.orm import Session

from app.core.config import configs
from app.core.exceptions_handler import AppError, ConflictError, NotFoundError, ValidationError
from app.model.order import Order
from app.model.payment import Payment
from app.model.payment_event import PaymentEvent
from app.repository.order_repository import OrderRepository
from app.repository.payment_repository import PaymentRepository
from app.schema.payment_schema import CheckoutSessionResponse
from app.services.cart_service import CartService
from app.services.inventory_service import InventoryService, PENDING_PAYMENT, ReservationConflict

# Allow time for the request to reach Stripe before its 30-minute minimum.
SESSION_TTL = timedelta(minutes=31)
VND = "VND"


class PaymentService:
    def __init__(
        self,
        repository: PaymentRepository,
        session_factory: Callable[[], AbstractContextManager[Session]],
    ) -> None:
        self.repository = repository
        self.session_factory = session_factory

    def handle_webhook(self, payload: bytes, signature: str) -> str | None:
        secret = configs.STRIPE_WEBHOOK_SECRET
        if not secret:
            raise AppError(503, "STRIPE_NOT_CONFIGURED", "stripe_webhook_not_configured")
        try:
            event = stripe.Webhook.construct_event(payload, signature, secret)
            obj = event["data"]["object"]
            if (
                not isinstance(obj, dict)
                or not all(isinstance(event[k], str) and event[k] for k in ("id", "type"))
                or not isinstance(obj.get("metadata") or {}, dict)
                or not isinstance(obj.get("id"), str)
                or not isinstance(event["livemode"], bool)
            ):
                raise ValueError
        except (stripe.SignatureVerificationError, ValueError, KeyError, TypeError, AttributeError):
            raise AppError(400, "INVALID_WEBHOOK", "invalid_stripe_webhook") from None

        with self.session_factory() as db, db.begin():
            record = self.repository.claim_event(db, event.id, event.type)
            if record is None:
                return
            status = self._process_event(db, record, event, obj)
            record.processing_status = status
            record.processed_at = OrderRepository.database_time(db)
        logger.info(
            "order_code={} external_event_id={} processing_status={}",
            (obj.get("metadata") or {}).get("order_code"), event.id, status,
        )

        if status == "processed" and event.type in ("checkout.session.completed", "payment_intent.succeeded"):
            return obj["metadata"]["order_code"]
        return None

    def _intent_attempt(self, db: Session, intent_id: str):
        attempt = self.repository.lock_attempt(db, intent_id=intent_id)
        if attempt:
            return attempt
        # Stripe can deliver the intent before Checkout supplies its ID.
        key = configs.STRIPE_SECRET_KEY
        if not key.startswith(("sk_test_", "rk_test_")):
            raise AppError(503, "STRIPE_NOT_CONFIGURED", "stripe_test_not_configured")
        matches = stripe.checkout.Session.list(payment_intent=intent_id, limit=1, api_key=key)
        if matches.data:
            return self.repository.lock_attempt(db, session_id=matches.data[0].id)
        return None

    def _process_event(
        self, db: Session, record: PaymentEvent, event: stripe.Event, obj: dict
    ) -> str:
        if event.livemode or obj.get("livemode"):
            return "ignored"
        expired = event.type == "checkout.session.expired"
        failed = event.type == "payment_intent.payment_failed"
        if expired or failed:
            if expired and (obj.get("status") != "expired" or obj.get("payment_status") != "unpaid"):
                return "ignored"
            attempt = (self.repository.lock_attempt(db, session_id=obj["id"]) if expired
                       else self._intent_attempt(db, obj["id"]))
            if not attempt:
                return "ignored"
            order, payment = attempt
            record.payment_id = payment.id
            amount = obj.get("amount_total" if expired else "amount")
            if (
                (obj.get("metadata") or {}).get("order_code") != order.order_code
                or (expired and obj.get("client_reference_id") != order.order_code)
                or type(amount) is not int or not (amount == payment.amount_minor == order.total_minor)
                or not (obj.get("currency") == payment.currency.lower() == order.currency.lower())
            ):
                return "needs_review"
            if (order.status != PENDING_PAYMENT or order.payment_status in ("PAID", "REFUNDED")
                    or payment.status not in ("PENDING", "FAILED")
                    or self.repository.stripe_attempts(db, order.id)[0].id != payment.id):
                return "ignored"
            # A declined card can be retried inside the same hosted Checkout.
            payment.status = order.payment_status = "EXPIRED" if expired else "FAILED"
            return "processed"
        if event.type == "checkout.session.completed":
            if obj.get("payment_status") != "paid":
                return "ignored"
            intent_id = obj.get("payment_intent")
            amount = obj.get("amount_total")
            attempt = self.repository.lock_attempt(db, session_id=obj["id"])
        elif event.type == "payment_intent.succeeded":
            if obj.get("status") != "succeeded":
                return "ignored"
            intent_id = obj["id"]
            amount = obj.get("amount_received")
            attempt = self._intent_attempt(db, intent_id)
        else:
            return "ignored"

        if not attempt:
            return "needs_review"
        order, payment = attempt
        record.payment_id = payment.id
        if (
            not isinstance(intent_id, str) or not intent_id
            or payment.external_transaction_id not in (None, intent_id)
            or (obj.get("metadata") or {}).get("order_code") != order.order_code
            or (
                event.type == "checkout.session.completed"
                and obj.get("client_reference_id") != order.order_code
            )
            or type(amount) is not int
            or not (amount == payment.amount_minor == order.total_minor)
            or not (obj.get("currency") == payment.currency.lower() == order.currency.lower())
        ):
            return "needs_review"
        return self._settle(db, order, payment, intent_id)

    @staticmethod
    def _settle(db: Session, order: Order, payment: Payment, intent_id: str) -> str:
        if payment.status == "PAID":
            return "already_processed"
        if (
            order.status != PENDING_PAYMENT
            or order.payment_status in ("PAID", "REFUNDED")
            or payment.status not in ("PENDING", "FAILED")
        ):
            return "needs_review"

        try:
            if not InventoryService(db).capture(order.id, stripe_verified=True):
                return "needs_review"
        except ReservationConflict:
            # A verified payment cannot reclaim stock after physical release.
            return "needs_review"
        CartService.clear_purchased(db, order.user_id, order.id)
        payment.external_transaction_id = intent_id
        payment.status = order.payment_status = order.status = "PAID"
        OrderRepository.queue_confirmation(db, order)
        return "processed"

    @staticmethod
    def checkout_open(db: Session, order: Order) -> bool:
        """Only an open unpaid Checkout may be resumed. Fail closed on uncertainty."""
        key = configs.STRIPE_SECRET_KEY
        attempts = PaymentRepository.stripe_attempts(db, order.id)
        if not attempts or not key.startswith(("sk_test_", "rk_test_")):
            return False
        sid = attempts[0].external_session_id
        if not sid:
            return False
        try:
            checkout = stripe.checkout.Session.retrieve(sid, api_key=key)
        except stripe.StripeError:
            return False
        return (checkout.status == "open" and checkout.payment_status == "unpaid"
                and checkout.client_reference_id == order.order_code
                and checkout.amount_total == order.total_minor and checkout.currency == "vnd")

    @staticmethod
    def close_before_release(db: Session, order: Order) -> bool:
        """Caller holds the order lock. False means a payment won the race."""
        attempts = PaymentRepository.stripe_attempts(db, order.id)
        if (order.status != PENDING_PAYMENT or order.payment_status in ("PAID", "REFUNDED")
                or any(p.status in ("PAID", "REFUNDED") for p in attempts)
                or OrderRepository.payment_needs_review(db, order.id)):
            raise ConflictError("order_not_cancellable")
        for payment in attempts:
            if payment.status == "EXPIRED":
                continue
            sid = payment.external_session_id
            key = configs.STRIPE_SECRET_KEY
            if not sid or not key.startswith(("sk_test_", "rk_test_")):
                raise AppError(503, "STRIPE_NOT_CONFIGURED", "stripe_session_unverified")
            try:
                # Expire atomically. On a race (already complete/expired), read
                # Stripe's final state instead of inferring it from an error.
                try:
                    checkout = stripe.checkout.Session.expire(sid, api_key=key)
                except stripe.InvalidRequestError:
                    checkout = stripe.checkout.Session.retrieve(sid, api_key=key)
            except stripe.StripeError:
                logger.warning("order_code={} stripe_close_failed", order.order_code)
                raise AppError(503, "STRIPE_UNAVAILABLE", "stripe_session_unverified") from None
            if (checkout.id != sid or checkout.livemode
                    or checkout.client_reference_id != order.order_code
                    or (checkout.metadata or {}).get("order_code") != order.order_code
                    or not (checkout.amount_total == payment.amount_minor == order.total_minor)
                    or not (checkout.currency == payment.currency.lower() == order.currency.lower())):
                raise ConflictError("stripe_session_mismatch")
            if checkout.status == "expired" and checkout.payment_status == "unpaid":
                payment.status = "EXPIRED"
                db.flush()
                continue
            if checkout.status == "complete" and checkout.payment_status == "paid":
                intent = checkout.payment_intent
                if not intent or payment.external_transaction_id not in (None, intent):
                    raise ConflictError("stripe_session_mismatch")
                if PaymentService._settle(db, order, payment, intent) != "processed":
                    raise ConflictError("payment_needs_review")
                logger.info("order_code={} stripe_payment_reconciled", order.order_code)
                return False
            raise ConflictError("payment_confirmation_pending")
        return True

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
        if order.status != PENDING_PAYMENT or order.payment_status in ("PAID", "REFUNDED"):
            raise ConflictError("order_not_payable")

        attempts = self.repository.stripe_attempts(session, order.id)
        if any(payment.status == "PAID" for payment in attempts) or OrderRepository.payment_needs_review(
            session, order.id
        ):
            raise ConflictError("order_not_payable")
        hold_deadline = self.repository.live_hold_deadline(session, order.id)
        if hold_deadline is None:
            raise ConflictError("order_reservation_expired")
        key = configs.STRIPE_SECRET_KEY
        if not (
            key.startswith(("sk_test_", "rk_test_"))
            and configs.STRIPE_SUCCESS_URL
            and configs.STRIPE_CANCEL_URL
        ):
            raise AppError(503, "STRIPE_NOT_CONFIGURED", "stripe_test_not_configured")

        try:
            for payment in attempts:
                if payment.status not in ("PENDING", "FAILED") or not payment.external_session_id:
                    continue
                checkout = stripe.checkout.Session.retrieve(payment.external_session_id, api_key=key)
                # The hold may have elapsed while waiting for Stripe.
                if OrderRepository.database_time(session) >= hold_deadline:
                    raise ConflictError("order_reservation_expired")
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
                if payment.status == "FAILED":
                    payment.status = "PENDING"
                    order.payment_status = "UNPAID"
                return self._response(checkout)

            now = OrderRepository.database_time(session)
            if now >= hold_deadline:
                raise ConflictError("order_reservation_expired")
            # A late click must never extend the stock hold. The worker closes
            # any still-open Checkout when the original deadline passes.
            expires_at = min(max(hold_deadline, now + SESSION_TTL), now + timedelta(hours=24))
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
                success_url=configs.STRIPE_SUCCESS_URL.replace("{order_code}", order_code),
                cancel_url=configs.STRIPE_CANCEL_URL.replace("{order_code}", order_code),
                expires_at=int(expires_at.timestamp()),
            )
        except stripe.StripeError as error:
            if error.code in {"amount_too_large", "amount_too_small"}:
                raise ValidationError(f"stripe_{error.code}") from None
            if error.code == "parameter_invalid_integer" and (error.param or "").endswith("[unit_amount]"):
                raise ValidationError("stripe_invalid_amount") from None
            raise AppError(502, "STRIPE_ERROR", "stripe_checkout_failed") from None

        result = self._response(checkout)
        order.payment_status = "UNPAID"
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
