# CycleGo task specs

Execution specs for the remaining CycleGo scope. Each file is a single-session
tracer bullet a coding worker can pick up without further discovery.

## Current state (verified on `main` @ `2af503f`)

| Area | Status |
| --- | --- |
| Schema / ERD (`docs/erd.mmd`) | 19 shop tables exist as SQLModel models under `be/app/commerce/<package>/model.py` |
| Migration | `be/migrations/versions/f4a2c6e81b30_cyclego_shop_schema.py` |
| Seed | `be/app/seed_shop.py` (`DEMO-X1-M-BLK`, `DEMO-X1-L-RED`, `DEMO-HELMET`) |
| Catalog API | `GET /api/v1/categories`, `GET /api/v1/products`, `GET /api/v1/products/{slug}` in `be/app/commerce/product/router.py`, `be/app/commerce/category/router.py` |
| Inventory | `be/app/commerce/inventory/service.py` (`reserve`, `capture`, `release`, `expire_next`) + CLI `python -m app.commerce.inventory.expire --limit 100` |
| Auth | `POST /api/v1/auth/sign-in`, `POST /api/v1/auth/sign-up` (legacy form flow), `get_current_user` in `be/app/core/dependencies.py` |
| Cart / Order / Payment / Promotion | models only — no router, service, repository or tests |
| Frontend | `fe/app/page.tsx` landing page only (Next 16.5.1, React 19.3.1, App Router) |

## Ticket index

| ID | Ticket | Complexity | Depends on |
| --- | --- | --- | --- |
| CG-01 | [Cart API](CG-01-cart-api.md) | M | — |
| CG-02 | [Address book API](CG-02-address-book-api.md) | S | — |
| CG-03 | [Checkout order creation](CG-03-checkout-order-api.md) | L | CG-01, CG-02 |
| CG-04 | [Stripe payment + webhook](CG-04-stripe-payment.md) | L | CG-03 |
| CG-05 | [Promotions and VIP discounts](CG-05-promotions-vip.md) | M | CG-03 |
| CG-06 | [FE catalog and cart](CG-06-fe-catalog-cart.md) | M | CG-01 |
| CG-07 | [FE auth, checkout and Stripe redirect](CG-07-fe-checkout.md) | L | CG-03, CG-04, CG-06 |

Suggested order: CG-02 → CG-01 → CG-03 → CG-04 → CG-05 → CG-06 → CG-07.
CG-05 and CG-06 can run in parallel with CG-04.

## Conventions every ticket must follow

- Money is integer minor units (`*_minor`), currency `VND` for demo data.
- Response envelope is added by `ResponseFormatMiddleware` (`be/app/core/middleware.py`):
  `{"success", "message", "data", "errors"}`. Handlers return plain Pydantic models or lists.
- New routers must be registered twice: in `be/app/api/v1/routes.py` `router_list` and in
  `Container.wiring_config.modules` (`be/app/core/container.py`) when they use `Provide[...]`.
- Domain packages stay one-per-model under `be/app/commerce/<package>/` with
  `model.py`, `schemas.py`, `repository.py`, `router.py` (see the `product/` package).
- Writes that touch stock or money happen inside one PostgreSQL transaction owned by the caller.
- Errors: `404` unknown resource, `409` business conflict, `422` validation, `401` missing/invalid JWT.

## Open decisions still owed to the group

From the README "Điểm cần chốt với nhóm" table — do not invent answers in code:

| Owner | Decision | Blocks |
| --- | --- | --- |
| Minh Chiến `MC01`/`MC04`/`MC05` | order status names, `checkout_key` shape, hold TTL | CG-03 |
| Minh Hoàng `MH01`–`MH03` | Stripe test currency, refund/late-payment reconciliation | CG-04 |
| Mạnh Huy `DH01`/`DH03`/`DH05` | sale scope, combo rule, VIP thresholds, discount selection | CG-05 |
| Tuấn Khanh `TK01`/`TK06` | role/profile fields, per-provider account split, address shape | CG-02 |

Where a decision is missing, the ticket specifies the default from the README and the exact
file/constant to change when the group decides.
