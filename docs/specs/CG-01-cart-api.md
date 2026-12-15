# CG-01 — Cart API

**Complexity:** M

## Objective

Give an authenticated customer a persistent cart: view it, add a SKU, change quantity,
remove a line and clear it. Prices and availability are read live from `products` /
`product_variants` / `inventory`, never stored on the cart.

## Background

- Models already exist and are migrated:
  - `be/app/commerce/cart/model.py` — `Cart(user_id, status default 'active')`, partial unique
    index `uq_carts_active_user` allows exactly one active cart per user.
  - `be/app/commerce/cart_item/model.py` — `CartItem(cart_id, variant_id, quantity)`,
    unique `uq_cart_items_variant` on `(cart_id, variant_id)`, check `quantity > 0`.
- Both packages contain **only** `model.py` and `__init__.py`. There is no router, service,
  repository, schema or test for carts (`find be/app/commerce/cart* -type f`).
- Auth dependency: `get_current_user` in `be/app/core/dependencies.py:16` returns a
  `User` (`be/app/model/user.py`) or raises `AuthError` → `401`.
- Response envelope is injected by `ResponseFormatMiddleware`
  (`be/app/core/middleware.py:13`); handlers must return plain models/lists.
- Wiring pattern to copy: `be/app/commerce/product/router.py` (`APIRouter`, `@inject`,
  `Depends(Provide[Container.product_repository])`) and its factory in
  `be/app/core/container.py:28`.
- Availability semantics verified in `be/app/commerce/inventory/service.py:68`:
  available = `inventory.on_hand - inventory.reserved`. No stock row means 0.
- Only active variants are sellable: `product_variants.is_active` (`product_variant/model.py`)
  and `products.is_active` (`product/model.py`).

## Backend Contract

Routes below are new; nothing exists yet.

| Method | Route | Body | Success |
| --- | --- | --- | --- |
| GET | `/api/v1/cart` | — | 200 cart with lines |
| POST | `/api/v1/cart/items` | `{variant_id, quantity}` | 201 line |
| PATCH | `/api/v1/cart/items/{variant_id}` | `{quantity}` | 200 line |
| DELETE | `/api/v1/cart/items/{variant_id}` | — | 204 |
| DELETE | `/api/v1/cart` | — | 204 |

Response shape (`data`):

```json
{
  "id": 1,
  "status": "active",
  "items": [
    {
      "variant_id": 11,
      "product_id": 3,
      "product_name": "Trail X1",
      "slug": "trail-x1",
      "sku": "DEMO-X1-M-BLK",
      "size": "M",
      "color": "Đen",
      "unit_price_minor": 4500000,
      "quantity": 1,
      "line_total_minor": 4500000,
      "available_quantity": 1,
      "image_url": "https://..."
    }
  ],
  "item_count": 1,
  "subtotal_minor": 4500000,
  "currency": "VND"
}
```

Validation rules:

- `quantity` `ge=1`, `le=99`; `variant_id` `gt=0`.
- Unknown, inactive, or inactive-product variant → `404` (same code the catalog returns for a
  hidden SKU, see README "SKU hết hàng vẫn có trong danh sách biến thể").
- Adding a SKU already in the cart **adds** to the existing quantity in a single upsert
  (`ON CONFLICT (cart_id, variant_id)`), it does not create a second row.
- Adding or raising quantity above `available_quantity` → `409` with
  `{"variant_id", "requested", "available"}` — the cart must never hold more than is sellable.
  `available_quantity` of 0 still allows adding (README demo SKU `DEMO-X1-L-RED` has 0 on hand);
  the cart records intent and Checkout re-validates. **Scope decision:** allow it, keep 409 only
  for `requested > available` where `available > 0`. Record this in the PR body.
- The cart row is created lazily on the first read/write; concurrent first requests must not
  violate `uq_carts_active_user` — catch the unique violation and re-read.

Image: variant image first, then product-level image (`product_images.variant_id IS NULL`),
ordered by `sort_order` — same fallback the catalog uses in
`be/app/commerce/product/repository.py:149`.

## Scope

- New `be/app/commerce/cart/schemas.py`, `cart/repository.py`, `cart/router.py`.
- New `be/app/commerce/cart_item/repository.py` (quantity upsert helpers).
- Container factories + wiring entries for both routers.
- Tests for the rules above.

## Out of Scope

- Guest/anonymous carts (cart requires `user_id`, `carts.user_id` is NOT NULL).
- Merging a guest cart on login.
- Coupons, gift notes, shipping estimates, cross-device sync beyond the DB row.
- Frontend work (CG-06).

## Dependencies

None. Blocks CG-03 and CG-06.

## Implementation Requirements

1. `CartRepository(session_factory)` and `CartItemRepository` following
   `be/app/commerce/product/repository.py` (context-manager session, explicit commit on writes).
2. `CartService` or router-level helpers that return schemas, never ORM objects.
3. One query per request for lines (join `cart_items` → `product_variants` → `products` →
   `inventory`, left join images), plus one for the image fallback.
4. Register `app.commerce.cart.router` in `router_list` (`be/app/api/v1/routes.py`) and in
   `Container.wiring_config.modules` (`be/app/core/container.py`).
5. Use `Depends(get_current_user)` on every route; no cart is addressable by id from the client.

## Testing Requirements

New `be/tests/integration_tests/test_cart_router.py`, following
`be/tests/integration_tests/test_auth_router.py` fixtures:

- add → get → patch → delete happy path, asserting envelope `data`.
- second add of the same SKU merges quantities; no duplicate row.
- `quantity = 0` on PATCH → `422`; `quantity = 100` → `422`.
- unknown variant id → `404`; variant of an inactive product → `404`.
- quantity above `available_quantity` on a SKU with stock (`DEMO-HELMET`, on hand 8) → `409`.
- no `Authorization` header → `401`.
- two users get two independent carts.

Run: `cd be && python -m pytest tests/integration_tests/test_cart_router.py -q`.

## Acceptance Criteria

- [ ] #1 `GET /api/v1/cart` without a cart returns `200` with `items: []`, `subtotal_minor: 0`, and creates the active cart row.
- [ ] #2 `POST /api/v1/cart/items` with `{"variant_id": 11, "quantity": 1}` returns `201` and the line contains `sku`, `unit_price_minor`, `available_quantity`.
- [ ] #3 Adding the same `variant_id` twice yields one `cart_items` row with the summed quantity.
- [ ] #4 `PATCH /api/v1/cart/items/{variant_id}` with `{"quantity": 30}` on `DEMO-HELMET` returns `409` and the cart row is unchanged.
- [ ] #5 `DELETE /api/v1/cart/items/{variant_id}` returns `204` and a following `GET` no longer contains the line.
- [ ] #6 `POST /api/v1/cart/items` with an unknown `variant_id` returns `404`.
- [ ] #7 Any cart route without a valid JWT returns `401`.
- [ ] #8 `python -m pytest tests/integration_tests/test_cart_router.py -q` passes.
- [ ] #9 `GET /api/v1/cart` response `data` contains `currency: "VND"` and `subtotal_minor` equal to the sum of `line_total_minor`.

## Evidence of Completion

Pasted pytest output, one `curl` transcript per route against the docker compose stack
(`docker compose --env-file be/.env -f be/database/docker-compose.yml up -d --wait postgres`),
and the SQL used to prove a single `cart_items` row after a double add.

## Deliverables

`be/app/commerce/cart/{schemas,repository,router}.py`,
`be/app/commerce/cart_item/repository.py`,
edits to `be/app/core/container.py` and `be/app/api/v1/routes.py`,
`be/tests/integration_tests/test_cart_router.py`.

## Risks

- Lazy cart creation races on `uq_carts_active_user` — must be handled, not retried blindly.
- Availability is read outside the reservation transaction, so it is advisory only; Checkout
  is the authority. Do not attempt to hold stock here.
- `available_quantity` on 0-stock seed rows can confuse testers; assert explicitly.

## Completion Definition

All acceptance criteria pass, cart routes are in the OpenAPI document at
`/api/openapi.json`, and the router is registered in both `router_list` and
`Container.wiring_config.modules`.
