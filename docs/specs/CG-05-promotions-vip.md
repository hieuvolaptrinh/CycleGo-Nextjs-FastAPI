# CG-05 — Promotions, VIP tiers and order discounts

**Complexity:** M

## Objective

Resolve and persist the discount that applies to an order at checkout time (sale, combo, VIP), and
keep VIP tiers in step with completed spend, so `orders.discount_minor` and `order_discounts` are
populated from real promotion rows instead of hard-coded zeros.

## Background

- `be/app/commerce/promotion/model.py` — `promotions`: `vip_tier_id`, `name`, `kind`
  (`sale` | `combo` | `vip`), `discount_type` (`fixed` | `percent`), `discount_value` (BigInteger),
  `starts_at`, `ends_at`, `is_active`. Checks:
  `ck_promotions_kind`, `ck_promotions_vip_tier` (`(kind = 'vip') = (vip_tier_id IS NOT NULL)`),
  `ck_promotions_discount` (`fixed` → `> 0`; `percent` → between 1 and 10000 **basis points**,
  i.e. 500 = 5%), `ck_promotions_dates` (`ends_at > starts_at`, `ends_at` nullable).
- `be/app/commerce/promotion_product/model.py` — `promotion_id`, `product_id`, `min_quantity > 0`,
  unique `(promotion_id, product_id)`.
- `be/app/commerce/vip_tier/model.py` — `code` unique, `min_completed_spend_minor` unique and `>= 0`.
- `be/app/commerce/order_discount/model.py` — `order_id`, `promotion_id`,
  `promotion_name_at_purchase`, `promotion_kind_at_purchase`, `amount_minor > 0`.
  A zero-amount discount must **not** be inserted.
- `orders` check `ck_orders_totals` requires `0 <= discount_minor <= subtotal_minor` and
  `total_minor = subtotal_minor - discount_minor + shipping_fee_minor`, so the resolver must clamp.
- CG-03 leaves `discount_minor = 0` and a `resolve_discounts(order)` hook returning `[]`.
- Every package above contains only `model.py` — no repository, service or router exists.
- Decision owed by `DH01`/`DH03`/`DH05`: sale scope, combo condition, VIP thresholds, and the
  selection rule. README proposal: **take the single highest discount** — implement that as the
  default policy, isolated in one function so switching to "stack all" is a one-line change.

## Backend Contract

| Method | Route | Body | Success |
| --- | --- | --- | --- |
| GET | `/api/v1/promotions` | query `product_id?`, `now?` | 200 list of public, active promotions |
| GET | `/api/v1/me/vip-tier` | — | 200 current tier + next tier threshold |
| GET | `/api/v1/admin/promotions` | admin only | 200 list |
| POST | `/api/v1/admin/promotions` | promotion fields + `products[]` | 201 |
| PATCH | `/api/v1/admin/promotions/{id}` | subset | 200 |

Admin routes require `User.role == "admin"` (`be/app/model/user.py` check `ck_users_role`);
a `customer` token → `403`.

Pricing integration (internal contract, no new endpoint):

```
amount_minor = resolve_discounts(session, *, user_id, items, subtotal_minor, now) -> list[Discount]
```

- `items` = ordered `[(product_id, variant_id, unit_price_minor, quantity)]`.
- Only promotions with `is_active = true`, `starts_at <= now`, and (`ends_at` is null or `> now`)
  are candidates, evaluated in the DB's timezone (`inventory/repository.py:79` uses
  `database_time()`; reuse it).
- `sale`: applies to products listed in `promotion_products` whose line quantity is at least
  `min_quantity`; discount is on those lines only.
- `combo`: requires every listed product present with at least `min_quantity`; discount applies to
  the whole order subtotal per `discount_type`.
- `vip`: requires the user's current `vip_tiers.code` to match `promotions.vip_tier_id`; applies to
  the whole subtotal.
- `percent` → `amount = subtotal * discount_value // 10000`, rounded down;
  `fixed` → `amount = min(discount_value, subtotal_for_scope)`.
- The resolver returns at most the highest single discount by default (`DH01` proposal) and never
  exceeds `subtotal_minor`.
- Checkout writes one `order_discounts` row per applied discount with the snapshot name/kind, sets
  `orders.discount_minor`, and recomputes `orders.total_minor`.

VIP tier rule: current tier = the `vip_tiers` row with the greatest
`min_completed_spend_minor <= SUM(orders.total_minor WHERE status IN ('paid', 'completed'))`.
Recalculate when an order becomes paid (CG-04 webhook) — no new column, derive on read.

## Scope

- `be/app/commerce/promotion/{schemas,repository,service,router}.py`,
  `promotion_product/repository.py`, `vip_tier/{repository,service,router,schemas}.py`,
  `order_discount/repository.py`.
- `be/app/commerce/order/discounts.py` — the single selection policy function.
- Wire the resolver into CG-03's checkout transaction.
- Seed additions in `be/app/seed_shop.py`: one `sale` promo on `DEMO-X1-M-BLK`, one `combo` promo,
  three `vip_tiers` (`BRONZE` 0, `SILVER` 10_000_000, `GOLD` 30_000_000 minor units) and their
  `vip` promotions. Seed must stay re-runnable (insert-if-missing, keep existing rows).
- Tests.

## Out of Scope

- Coupon codes entered by the customer (promotions here are automatic rules).
- Stacking policy beyond the `DH01` proposal; free-shipping promotions; per-variant promotion scope.
- Admin UI (CG-06 covers storefront only).
- Retroactive recalculation of historical orders.

## Dependencies

Requires CG-03. Independent of CG-04, but the VIP tier read uses `paid` orders produced by it.

## Implementation Requirements

1. Resolver is pure given a session: no commits, no exceptions for "no discount" (return `[]`).
2. Time source is the database clock, not `datetime.now()`, so tests can control it.
3. Percent is basis points; never divide by 100.
4. Clamp: `0 <= discount_minor <= subtotal_minor` before insert (the DB check would otherwise fail
   the whole checkout).
5. Admin router must reject non-admins before touching the DB.
6. Register routers in `be/app/api/v1/routes.py` and `Container.wiring_config.modules`.

## Testing Requirements

`be/tests/integration_tests/test_promotions.py` + `test_checkout_discounts.py`:

- expired promotion (`ends_at` in the past) is ignored.
- `is_active = false` ignored.
- `sale` promo with `min_quantity = 2`: cart with 1 unit → no discount; 2 units → percent applied
  to those lines only.
- `combo` promo missing one listed product → no discount.
- `vip` promo for `GOLD` not applied to a `BRONZE` customer.
- two applicable promos → only the larger amount is applied (default policy).
- discount larger than subtotal is clamped to `subtotal_minor`, `total_minor == shipping_fee_minor`.
- checkout writes exactly one `order_discounts` row per applied discount with snapshot name.
- `GET /api/v1/me/vip-tier` after a paid order crosses `SILVER` threshold → `SILVER`.
- admin route with a customer token → `403`.

## Acceptance Criteria

- [ ] #1 `POST /api/v1/checkout` with a cart matching a seeded `sale` promotion returns `discount_minor > 0` and one matching `order_discounts` row.
- [ ] #2 With two applicable promotions, `discount_minor` equals the larger of the two (not the sum).
- [ ] #3 A cart that does not satisfy `min_quantity` gets `discount_minor = 0` and no `order_discounts` row.
- [ ] #4 An expired or inactive promotion never affects `discount_minor`.
- [ ] #5 `orders.total_minor` equals `subtotal_minor - discount_minor + shipping_fee_minor` for every discount case tested.
- [ ] #6 `GET /api/v1/me/vip-tier` returns the tier matching the customer's completed spend, plus the next threshold.
- [ ] #7 `POST /api/v1/admin/promotions` with a customer token returns `403`; with an admin token returns `201`.
- [ ] #8 `python -m app.seed_shop` run twice leaves exactly one copy of each seeded promotion and tier.
- [ ] #9 `pytest tests/integration_tests/test_promotions.py tests/integration_tests/test_checkout_discounts.py -q` passes.

## Evidence of Completion

pytest output plus a table printed from the DB (promotion, cart, resulting `discount_minor`) for
each tested case, and confirmation that `python -m app.seed_shop` is idempotent.

## Deliverables

New repository/service/schema/router files under `promotion/`, `promotion_product/`, `vip_tier/`,
`order_discount/`; `be/app/commerce/order/discounts.py`; edits to the CG-03 checkout service;
`be/app/seed_shop.py` additions; container/routes edits; two test files.

## Risks

- Percentage/total rounding: define once (floor, on minor units) and reuse for tests.
- `ck_promotions_vip_tier` ties `kind = 'vip'` to a non-null `vip_tier_id` — bad seed data fails the
  migration-time insert, not checkout.
- VIP spend must exclude `pending_payment` and `cancelled` orders or tiers inflate.
- Changing the selection policy later must not require touching checkout; keep it in one function.

## Completion Definition

All acceptance criteria pass, the seeded demo promotions are documented in the README promotion
section, and `orders.discount_minor` is derived from `order_discounts` in every tested path.
