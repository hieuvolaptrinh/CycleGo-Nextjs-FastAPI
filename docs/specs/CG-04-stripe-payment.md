# CG-04 — Stripe payment and webhook

**Complexity:** L

## Objective

Charge an order through Stripe test mode: create the payment row with `method = "stripe"` and a
Checkout Session, verify the webhook, then capture the stock hold and mark the order paid — once,
even when Stripe delivers the same event twice or concurrently.

## Background

- `be/app/commerce/payment/model.py` — `payments`: `order_id`, `method`, `external_session_id`,
  `external_transaction_id`, `status`, `amount_minor`, `currency`.
  Constraints: unique `(method, external_session_id)`, unique `(method, external_transaction_id)`,
  unique `(id, method)` (composite FK target), partial unique
  `uq_payments_successful_order` on `order_id WHERE status = 'succeeded'`,
  check `amount_minor >= 0`.
- `be/app/commerce/payment_event/model.py` — `payment_events`: `payment_id`, `method`,
  `external_event_id`, `event_type`, `processing_status`, `received_at`, `processed_at`.
  Unique `(method, external_event_id)`; composite FK `(payment_id, method) → payments(id, method)`.
  A reconciled event must use the same `method` as its payment.
- `be/app/commerce/inventory/service.py:89` — `capture(order_id)` returns `False` when the order is
  already captured (idempotent), raises `ReservationConflict` when the hold expired or the order is
  no longer `pending_payment`.
- Order statuses created by CG-03: `pending_payment`, `cancelled`.
- No `stripe` package in `be/requirements.txt` and no Stripe keys in `be/app/core/config.py` /
  `be/.env.example` yet.
- Decisions owed by `MH01`–`MH03`: Stripe test currency, session/event reconciliation rules, and
  how a payment that arrives after the hold expired is handled. Defaults implemented here:
  currency `VND` written to both `orders.currency` and `payments.currency`, amounts in minor units
  sent as `unit_amount` with `currency=vnd`, reconcile path records the event with
  `processing_status = "needs_review"` and does **not** flip the order.

## Backend Contract

| Method | Route | Body | Success |
| --- | --- | --- | --- |
| POST | `/api/v1/orders/{order_code}/payments` | `{"method": "stripe"}` | 201 payment intent |
| POST | `/api/v1/payments/stripe/webhook` | raw Stripe event | 200 `{"received": true}` |
| GET | `/api/v1/orders/{order_code}/payments` | — | 200 list |

`POST .../payments` `data`:

```json
{
  "payment_id": 42,
  "method": "stripe",
  "status": "pending",
  "amount_minor": 4500000,
  "currency": "VND",
  "checkout_url": "https://checkout.stripe.com/c/pay/cs_test_...",
  "expires_at": "2026-01-15T10:15:00Z"
}
```

Rules:

1. Only `method = "stripe"` is implemented; any other value → `422` (`COD` arrives with the
   group's decision and must not be silently accepted).
2. Order must belong to the caller and be `pending_payment`; otherwise `409`
   `{"error": "order_not_payable"}`.
3. Create the Stripe Checkout Session with `client_reference_id = order_code`,
   `metadata.order_id`, `line_items` built from `order_items` (name = `product_name_at_purchase`,
   `unit_amount = unit_price_minor`), plus discount as a negative line or a coupon — document the
   choice in the PR; `amount_minor` must equal `orders.total_minor`.
4. Persist `payments` first with `status = "pending"` and `external_session_id`, then return the
   URL. If Stripe is unreachable → `502` `{"error": "stripe_unavailable"}` and no payment row.
5. Retry: re-POSTing while a `pending` payment with a live session exists returns the same
   payment (200) instead of creating a second session. Before opening a new session, verify the
   previous one is expired/cancelled (README step 2 of the checkout transition points).
6. **Webhook** (`checkout.session.completed`, `payment_intent.succeeded`,
   `payment_intent.payment_failed`):
   - Verify the signature with `stripe.Webhook.construct_event` and the raw body. Invalid
     signature → `400`, and no event row.
   - Insert `payment_events` first with `UniqueConstraint (method, external_event_id)`; a duplicate
     → `200` without side effects (idempotent delivery).
   - On success: in one transaction resolve the payment by `external_session_id`, assert the
     payment's `order_code`/`amount_minor`/`currency` match the order, call
     `InventoryService.capture(order_id)`, set `payments.status = "succeeded"`,
     `order.status = "paid"` (or the `MC01` name once decided), `orders.completed_at = now()`,
     and `payment_events.processed_at`. All under a row lock on the payment and the order.
   - On `ReservationConflict` (hold expired, stock already released) → `processing_status = "needs_review"`,
     leave the order untouched, still return `200`. Do not raise — Stripe would retry forever.
   - On failure event → `payments.status = "failed"`; the order stays `pending_payment` so the
     customer can retry, and the hold is kept until TTL.
7. Amount/currency mismatch against the order → `processing_status = "needs_review"`, order untouched.

## Scope

- `be/app/commerce/payment/{schemas,repository,service,router}.py` and
  `payment_event/repository.py`.
- `be/app/commerce/payment/gateway.py` — thin Stripe wrapper (create session, verify event) so
  tests can stub it.
- Config: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CURRENCY` in
  `be/app/core/config.py` and `be/.env.example`; add `stripe` to `be/requirements.txt`.
- Tests with a stubbed gateway (no live Stripe calls in CI).

## Out of Scope

- Refunds, partial capture, subscriptions, Stripe Connect, saved cards.
- COD/PayPal/VNPay (no `method` value besides `stripe`).
- Emails/receipts, admin reconciliation UI.
- Frontend redirect handling (CG-07).

## Dependencies

Requires CG-03. Blocks CG-07.

## Implementation Requirements

1. Gateway functions `create_checkout_session(order, items) -> (session_id, url, intent_id)` and
   `parse_event(payload, signature) -> StripeEvent`; the service never imports `stripe` directly.
2. Webhook route must receive the **raw** request body (`await request.body()`), not a Pydantic model.
3. Locking: `SELECT ... FOR UPDATE` on `payments` (and the order) before capture so concurrent
   duplicate deliveries serialize; the unique index is the second line of defence.
4. Register routers in `be/app/api/v1/routes.py` and in `Container.wiring_config.modules`.
5. Log `external_event_id` + `processing_status` for every delivery at info level (no card data).

## Testing Requirements

`be/tests/integration_tests/test_payment_router.py` + `test_stripe_webhook.py` with a fake gateway:

- create payment for a `pending_payment` order → `201`, row with `method = "stripe"`,
  `status = "pending"`, `amount_minor == orders.total_minor`.
- create payment for a `cancelled` order → `409 order_not_payable`.
- second POST while a pending payment exists → same `payment_id`, one row.
- webhook `checkout.session.completed` with valid signature → order `paid`,
  `inventory.on_hand` and `reserved` both dropped by the ordered quantity,
  reservation status `captured`.
- the same webhook delivered twice → second call `200`, one `payment_events` row, no extra stock change.
- two concurrent deliveries of the same event → one capture, one event row.
- invalid signature → `400`, no `payment_events` row.
- success event for an order whose hold expired (`expire` CLI ran first) → `200`,
  `processing_status = "needs_review"`, order status unchanged, `inventory.reserved` unchanged.
- `payment_intent.payment_failed` → `payments.status = "failed"`, order still `pending_payment`.
- amount mismatch event → `needs_review`.

## Acceptance Criteria

- [ ] #1 `POST /api/v1/orders/{order_code}/payments` returns `201` with `checkout_url` and a `payments` row using `method = "stripe"`.
- [ ] #2 A payment request for a non-`pending_payment` order returns `409` with `error: "order_not_payable"`.
- [ ] #3 A verified `checkout.session.completed` webhook sets the order to `paid`, marks the payment `succeeded`, and captures the hold (`on_hand` and `reserved` both reduced).
- [ ] #4 Delivering the same webhook event id twice yields one `payment_events` row and one capture.
- [ ] #5 A webhook with an invalid signature returns `400` and writes no event row.
- [ ] #6 A success event arriving after the hold expired writes `processing_status = "needs_review"` and does not change the order status.
- [ ] #7 `POST .../payments` with `{"method": "cod"}` returns `422`.
- [ ] #8 `pytest tests/integration_tests/test_payment_router.py tests/integration_tests/test_stripe_webhook.py -q` passes.
- [ ] #9 `be/.env.example` lists the three Stripe variables and `be/app/core/config.py` reads them.

## Evidence of Completion

pytest output, plus a manual `stripe listen --forward-to localhost:8000/api/v1/payments/stripe/webhook`
transcript against Stripe test mode, and the `payments`/`payment_events` rows it produced.

## Deliverables

`be/app/commerce/payment/{gateway,schemas,repository,service,router}.py`,
`be/app/commerce/payment_event/repository.py`, `be/app/core/config.py` + `be/.env.example`
additions, `be/requirements.txt`, container/routes edits, two test files.

## Risks

- Duplicate webhooks are the norm, not the exception: never branch on "first time" outside the DB.
- Capturing stock must happen before the order status change, in the same transaction, or a crash
  leaves a paid order without stock movement.
- `payments` requires a non-null `method` on every row, including events — set it from the event,
  not from the request.
- Stripe refuses some currencies for some accounts; `MH01` owns the final test-currency setting.

## Completion Definition

All acceptance criteria pass with the fake gateway, and one manual Stripe test-mode payment moves
seed SKU `DEMO-X1-M-BLK` from `on_hand 1 / reserved 1` to `on_hand 0 / reserved 0` with the order
marked paid.
