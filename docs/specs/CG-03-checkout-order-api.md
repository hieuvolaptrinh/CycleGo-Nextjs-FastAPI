# CG-03 — Checkout order creation

**Complexity:** L

## Objective

Turn the active cart into a durable `pending_payment` order with snapshotted line items and a
stock hold, idempotently: the same `checkout_key` replays the same order, a different payload
under the same key is rejected, and two customers racing for the last unit never both win.

## Background

- `be/app/commerce/order/model.py` — `orders` requires `user_id`, `order_code` (unique),
  `checkout_key`, `checkout_fingerprint`, `status`, `recipient_name`, `recipient_phone`,
  `shipping_address_text`, `currency`, `subtotal_minor`, `discount_minor`,
  `shipping_fee_minor`, `total_minor`. Check `ck_orders_totals` enforces
  `total_minor = subtotal_minor - discount_minor + shipping_fee_minor`,
  `0 <= discount_minor <= subtotal_minor`, `shipping_fee_minor >= 0`.
  Unique `uq_orders_checkout_key` on `(user_id, checkout_key)`.
- `be/app/commerce/order_item/model.py` — snapshots `sku_at_purchase`,
  `product_name_at_purchase`, `size_at_purchase`, `color_at_purchase`, `unit_price_minor`,
  `quantity`; check `quantity > 0`, `unit_price_minor >= 0`.
- `be/app/commerce/inventory/service.py` — the only code allowed to move stock:
  - `reserve(order_id, expires_at=...)` → returns the hold deadline. Requires
    `order.status == "pending_payment"` (`_require_pending_payment`, line 128), locks stock rows
    (`lock_stock`, repository line 45), raises `InsufficientStock(shortages)` or
    `ReservationConflict`. Idempotent: replaying with the same quantities and live holds returns
    the original deadline.
  - `capture(order_id)`, `release(order_id)`, `expire_next()` (worker CLI
    `python -m app.commerce.inventory.expire --limit 100`).
  - It uses the caller's `Session` — Checkout must pass its own session so order rows and holds
    commit atomically (README: "Checkout sẽ tạo đơn `pending_payment` và các dòng đơn, sau đó gọi
    Inventory bằng cùng session PostgreSQL").
- `payments`/`payment_events` are not used by this ticket (CG-04).
- Decisions still owed (`MC01`, `MC04`, `MC05`): exact status vocabulary, hold TTL, key format.
  Defaults to implement now, isolated in one module so the group can change them:
  `status = "pending_payment"`, hold TTL **15 minutes**, `checkout_key` a client-generated UUIDv4
  (16–64 chars), reject other lengths with `422`.

## Backend Contract

New routes:

| Method | Route | Body | Success |
| --- | --- | --- | --- |
| POST | `/api/v1/checkout` | `{checkout_key, address_id, note?}` | 201 order |
| GET | `/api/v1/orders` | query `page`, `page_size` | 200 paginated |
| GET | `/api/v1/orders/{order_code}` | — | 200 order detail |
| POST | `/api/v1/orders/{order_code}/cancel` | — | 200 order |

`POST /api/v1/checkout` `data`:

```json
{
  "order_code": "CG-20260115-0007",
  "status": "pending_payment",
  "currency": "VND",
  "subtotal_minor": 4500000,
  "discount_minor": 0,
  "shipping_fee_minor": 0,
  "total_minor": 4500000,
  "hold_expires_at": "2026-01-15T10:15:00Z",
  "items": [{"sku": "DEMO-X1-M-BLK", "quantity": 1, "unit_price_minor": 4500000}]
}
```

Rules:

1. **Pricing is server-side.** Read `product_variants.unit_price_minor` at request time; the cart
   carries quantity only. `shipping_fee_minor = 0` until a shipping rule exists (note it in the PR).
2. **Address** comes from `user_addresses` owned by the caller (`address_id`); missing, foreign or
   deleted → `422` (CG-02). The order stores a snapshot, and the address row is not referenced later.
3. **Idempotency.** `checkout_fingerprint` = SHA-256 of the canonical payload
   (`address_id`, ordered `[variant_id, quantity]` from the cart, currency) — deterministic JSON,
   sorted keys.
   - Same `(user_id, checkout_key)` + same fingerprint → `200` replay with the existing order
     (do **not** create a second order, do not re-reserve).
   - Same key + different fingerprint → `409` `{"error": "checkout_key_reused"}`.
4. **Cart clearing.** On a successful *first* creation, delete the cart's `cart_items` in the same
   transaction. On replay, leave the (now empty) cart alone.
5. **Stock.** Call `InventoryService(session).reserve(order_id, expires_at=now + TTL)` in the same
   transaction. `InsufficientStock` → roll back everything, return `409` with
   `{"error": "insufficient_stock", "shortages": [{"variant_id", "requested", "available"}]}`.
   `ReservationConflict` → `409` `{"error": "reservation_conflict"}`.
6. `order_code` format `CG-YYYYMMDD-NNNN` where `NNNN` is the per-day sequence; generate with a
   `SELECT ... FOR UPDATE`-safe counter (sequence table or `max(order_code)` inside the transaction)
   and retry once on the unique violation.
7. **Cancel** releases stock via `InventoryService.release` and sets `status = "cancelled"`; only
   allowed from `pending_payment`; otherwise `409`. Idempotent cancel returns `200`.

## Scope

- `be/app/commerce/order/{schemas,repository,service,router}.py` (router currently absent).
- `be/app/commerce/order_item/repository.py`.
- A small `be/app/commerce/order/constants.py` (statuses, TTL) so `MC01`/`MC05` decisions live in one place.
- Container factories + wiring, and a `Session`-scoped service that composes cart + inventory.
- Tests.

## Out of Scope

- Payments, Stripe sessions, webhooks (CG-04).
- Discounts and VIP (CG-05) — keep `discount_minor = 0` and call a
  `resolve_discounts(order)` hook that returns `[]` for now.
- Shipping fee rules, invoices/PDF, emails, admin order management UI.
- The expiry worker itself (already exists as `app.commerce.inventory.expire`).

## Dependencies

Requires CG-01 (cart) and CG-02 (address). Blocks CG-04, CG-05, CG-07.

## Implementation Requirements

1. `CheckoutService(session)` — one transaction: lock/read cart lines, validate variant
   `is_active` + product `is_active` (inactive → `409` `{"error": "variant_unavailable"}`),
   insert order, insert items, reserve stock, clear cart, commit.
2. Repository reads use `with_for_update()` where a race is possible on
   `orders (user_id, checkout_key)` and on the stock rows — reuse
   `InventoryRepository.lock_stock` instead of writing new locking SQL.
3. Never call `session.commit()` inside `InventoryService`; it must stay caller-transactional.
4. `GET /orders` returns `items`, `page`, `page_size`, `total`, newest first, own orders only.
5. Register the router in `be/app/api/v1/routes.py` and `Container.wiring_config.modules`.

## Testing Requirements

`be/tests/integration_tests/test_checkout_router.py` against the compose Postgres:

- happy path with `DEMO-X1-M-BLK`: `201`, `total_minor == 4500000`, one `inventory_reservations`
  row, `inventory.reserved == 1`, cart empty afterwards.
- replay with the same key/payload → `200`, same `order_code`, still one order row and one hold.
- same key, different `address_id` → `409` `checkout_key_reused`.
- cold SKU `DEMO-X1-L-RED` (on hand 0) → `409` `insufficient_stock` with `available: 0`, no order
  row left behind, cart untouched.
- two concurrent checkouts for the last unit of `DEMO-X1-M-BLK` (on hand 1) → exactly one `201`
  and one `409`; assert `inventory.reserved == 1`.
- empty cart → `422` `empty_cart`.
- missing/foreign `address_id` → `422`.
- cancel → `200`, `inventory.reserved == 0`, reservation status `released`; cancel again → `200`.
- `GET /api/v1/orders` lists only the caller's orders.

## Acceptance Criteria

- [ ] #1 `POST /api/v1/checkout` returns `201` with `status: "pending_payment"` and
      `total_minor == subtotal_minor - discount_minor + shipping_fee_minor`.
- [ ] #2 A replay with identical `checkout_key` and payload returns `200` and the same `order_code`,
      leaving exactly one `orders` row.
- [ ] #3 Reusing a `checkout_key` with a different payload returns `409` with `error: "checkout_key_reused"`.
- [ ] #4 Requesting a SKU with 0 available returns `409` with `error: "insufficient_stock"` and no new order row.
- [ ] #5 After a successful checkout, `inventory.reserved` for the SKU increased by the ordered quantity.
- [ ] #6 A second concurrent checkout for the last unit fails with `409` (one `201`, one `409`).
- [ ] #7 `POST /api/v1/orders/{order_code}/cancel` sets status `cancelled` and releases the hold.
- [ ] #8 Order response items expose `sku`, `product_name`, `size`, `color`, `unit_price_minor`, `quantity`.
- [ ] #9 `pytest tests/integration_tests/test_checkout_router.py -q` passes.

## Evidence of Completion

pytest output, plus a concurrency run transcript (`pytest -k concurrent -q` with the two-request
test) and a `psql` dump of `orders`, `order_items` and `inventory_reservations` after the race test.

## Deliverables

`be/app/commerce/order/{constants,schemas,repository,service,router}.py`,
`be/app/commerce/order_item/repository.py`, container/routes edits,
`be/tests/integration_tests/test_checkout_router.py`.

## Risks

- Double reservation when the same key arrives twice concurrently: the DB unique index on
  `(user_id, checkout_key)` is the guard — catch `IntegrityError`, then re-read and compare the
  fingerprint.
- Order totals are check-constrained; compute `discount_minor` and `shipping_fee_minor` before insert.
- `InventoryService.reserve` requires `pending_payment` at call time; insert the order first, then reserve.
- `expires_at` must be timezone-aware or `InventoryService` raises `ValueError` (service line 42).

## Completion Definition

All acceptance criteria pass, `/api/openapi.json` lists the four routes, and a manual end-to-end
run (`python -m app.commerce.inventory.expire --limit 100` after the TTL) releases the hold of an
abandoned order.
