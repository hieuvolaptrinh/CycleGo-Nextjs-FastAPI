# CG-02 — Address book API

**Complexity:** S

## Objective

Let a signed-in customer store shipping addresses and pick a default, so Checkout can create an
order from an address id instead of free text.

## Background

- `be/app/commerce/user_address/model.py` — `UserAddress(user_id, recipient_name,
  recipient_phone, address_text, is_default)` with partial unique index
  `uq_user_addresses_default` (`postgresql_where: is_default`) enforcing at most one default per
  user. Migrated by `f4a2c6e81b30_cyclego_shop_schema.py`.
- Package contains only `model.py`; no router/service/repository/schema.
- `orders` snapshots the address instead of referencing it:
  `be/app/commerce/order/model.py` stores `recipient_name`, `recipient_phone`,
  `shipping_address_text`. Editing an address later must not change past orders.
- Auth: `get_current_user` (`be/app/core/dependencies.py:16`).
- The user table also has a free-text `address`/`secondary_address`/`third_address`
  (`be/app/model/user.py`). They are legacy profile fields — **do not** read them at Checkout;
  `user_addresses` is the source of truth.

## Backend Contract

| Method | Route | Body | Success |
| --- | --- | --- | --- |
| GET | `/api/v1/me/addresses` | — | 200 list, default first |
| POST | `/api/v1/me/addresses` | `{recipient_name, recipient_phone, address_text, is_default?}` | 201 |
| PATCH | `/api/v1/me/addresses/{id}` | any subset + `is_default?` | 200 |
| DELETE | `/api/v1/me/addresses/{id}` | — | 204 |

Validation:

- `recipient_name` 1–120 chars, `recipient_phone` 8–20 chars digits/`+ - space`,
  `address_text` 1–500 chars. Trim before storing; store the trimmed values.
- Setting `is_default: true` must unset the previous default **in the same transaction**,
  otherwise `uq_user_addresses_default` raises. Order the UPDATE to clear first, then set.
- First address created for a user becomes the default automatically (README: "Mỗi tài khoản có
  tối đa một địa chỉ mặc định").
- Deleting the default leaves the user with no default; do not auto-promote another row.
  Checkout then falls back to "no default address" → `422`.
- Accessing another user's address id returns `404`, never `403` (do not leak existence).

## Scope

- `be/app/commerce/user_address/{schemas,repository,router}.py`.
- Container factory + wiring entry.
- Tests.

## Out of Scope

- Saved payment methods, phone verification (OTP), address autocomplete, geo/province API,
  shipping fee calculation by region.
- Modifying `users.address*` legacy columns; write a follow-up note in the PR instead.

## Dependencies

None. Blocks CG-03.

## Implementation Requirements

1. Prefix new router `"/me/addresses"` with tag `"profile"`; keep it separate from the legacy
   `be/app/api/v1/endpoints/user.py` router — do not modify that file.
2. Repository with `list_for_user`, `get_for_user`, `create`, `update`, `delete`,
   `set_default` (single transaction), `get_default`.
3. Register in `router_list` (`be/app/api/v1/routes.py`) and
   `Container.wiring_config.modules` (`be/app/core/container.py`).

## Testing Requirements

`be/tests/integration_tests/test_address_router.py`:

- CRUD happy path.
- second `is_default: true` unsets the first (query DB directly to assert one default).
- first created address gets `is_default: true`.
- `recipient_phone: "abc"` → `422`; 501-char `address_text` → `422`.
- user B `GET`/`PATCH`/`DELETE` on user A's id → `404`.
- deleting the default leaves zero defaults and `GET` still returns `200`.

## Acceptance Criteria

- [ ] #1 `POST /api/v1/me/addresses` with only name/phone/address returns `201` and `is_default: true`.
- [ ] #2 Creating a second address with `is_default: true` leaves exactly one row with `is_default = true` in the database.
- [ ] #3 `PATCH /api/v1/me/addresses/{id}` updates fields and returns `200` with the new values trimmed.
- [ ] #4 `DELETE /api/v1/me/addresses/{id}` of another user's address returns `404` and the row still exists.
- [ ] #5 `POST` with a 7-character phone returns `422`.
- [ ] #6 `GET /api/v1/me/addresses` orders the default address first.
- [ ] #7 `pytest tests/integration_tests/test_address_router.py -q` passes.

## Evidence of Completion

pytest output plus a `psql`/Adminer query showing at most one `is_default = true` per `user_id`
after the default-switch test.

## Deliverables

`be/app/commerce/user_address/{schemas,repository,router}.py`, container/routes edits,
`be/tests/integration_tests/test_address_router.py`.

## Risks

- The partial unique index makes the default-switch order-sensitive; a naive two-statement
  update fails under concurrency. Use `UPDATE ... SET is_default = false WHERE user_id = :id`
  then set the target row, both inside one transaction.
- Legacy `users.address` columns may tempt a worker to reuse them; keep them untouched.

## Completion Definition

All acceptance criteria pass, routes appear in `/api/openapi.json`, and `orders` creation in
CG-03 can resolve a default address without any further schema change.
