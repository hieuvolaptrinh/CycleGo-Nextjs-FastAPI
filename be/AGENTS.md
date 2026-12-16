# Backend Working Guidelines

Apply the [repository-wide instructions](../AGENTS.md) alongside this guide.

## Verify Business Rules Before Editing

- Start at [app/main.py](app/main.py) and trace the route through [API v1 registration](app/api/v1/routes.py) or [API v2 registration](app/api/v2/routes.py), its request and response schemas, dependencies, service, repository, and relevant [tests](tests/). Check existing callers in [fe/](../fe/) when changing an API contract.
- Check the implementation, tests, and confirmed contracts before documenting or changing a business rule. If the answer is unclear or sources conflict, explain the ambiguity and ask the requester to confirm the intended behavior before proceeding.
- During refactors, preserve paths, permissions, request and response fields, status codes, error messages, transaction boundaries, and the order of side effects. Treat changes to business behavior as a separate decision for the requester to confirm.

## API v1 Processing Flow

Use `route → service → repository` for new endpoints and approved changes to existing flows.

- Catalog routes in [app/api/v1/endpoints/](app/api/v1/endpoints/) handle HTTP input, dependencies, response schemas, status codes, and headers. They call the service to run the business operation.
- Catalog request and response schemas live in [app/schema/](app/schema/) and use `<feature>_schema.py`. They define API fields and input validation.
- SQLModel shop models live in [app/model/](app/model/). [app/model/shop.py](app/model/shop.py) registers their tables in SQLModel metadata for FastAPI, Alembic, and the inventory expiry command.
- Commerce services in [app/services/](app/services/) use `<feature>_service.py` and own business rules and operation ordering. They coordinate repositories and external services such as MinIO and Gemini. Pass IDs and required data explicitly and reuse existing operations when their behavior fits.
- Commerce repositories in [app/repository/](app/repository/) use `<feature>_repository.py` and own database queries, writes, and row locks. Keep related reads and writes in the same transaction and lock scope. Reuse the existing transaction owner and commit only after the full atomic operation succeeds. Inventory uses a caller-owned transaction.
- [app/core/container.py](app/core/container.py) wires dependencies. Extend the existing constructors and providers when they fit. Catalog routes share [CatalogService](app/services/catalog_service.py), which calls the existing category and product repositories.

## Confirmed Behaviors

- **HTTP responses.** Successful JSON API responses use `{success, message, data, errors}`. OpenAPI JSON keeps its standard shape. Request validation returns HTTP `422` with field-level entries in `errors`. See the [response middleware](app/core/middleware.py) and [exception handlers](app/core/exceptions_handler.py).
- **Catalog filtering.** Product lists contain one row per active product with a matching active variant. The displayed price range comes from matching variants. With `in_stock=true`, a single variant must satisfy both the price filter and availability. `in_stock` checks all active variants of the product, while `matching_in_stock` checks the matching variants. See the [product repository](app/repository/product_repository.py).
- **Variant selection.** Open product details from a list item using its `matched_variant_id` as `variant_id`. Without that parameter, detail selection prefers an in-stock variant, then lower price, then lower variant ID. Active out-of-stock variants remain visible. An inactive variant or one belonging to another product returns `404` when selected explicitly.
- **Stock reservations.** Available stock is `on_hand - reserved`. The service locks the order and acquires stock row locks in variant ID order. Reserving again for the same pending order and quantities returns the original expiry while the hold is active. Capture reduces both `on_hand` and `reserved` once. Release and expiry reduce only `reserved`. See the [inventory service](app/services/inventory_service.py), [inventory repository](app/repository/inventory_repository.py), and [expiry command](app/expire_inventory.py).
- **Local auth.** Password sign-in looks up local accounts by trimmed, case-insensitive email. API v1 sign-in accepts JSON and sign-up accepts form fields with an optional logo. `/api/v1/auth/me` resolves the authenticated user through the bearer token. See the [v1 auth router](app/api/v1/endpoints/auth.py), [auth service](app/services/auth_service.py), and [user repository](app/repository/user_repository.py).

Treat the cart, checkout, payment, and promotion models as schema support. Check router registration and confirm the intended business flow before building on them.

## Verification

- Run `python -m pytest` from `be/` with [requirements.txt](requirements.txt) installed. Follow the [backend README](README.md) for setup, migrations, seed data, and smoke checks. Use a dedicated local test database because the [test fixture](tests/conftest.py) can drop and recreate tables.
- For API or layer changes, run relevant HTTP checks for both success and error paths. Compare OpenAPI and actual responses for affected paths, payloads, statuses, and relevant headers. Check the frontend caller when the contract changes.
- For inventory or transaction changes, use isolated PostgreSQL to check contention, retries, rollback, and expiration through the affected operation.
- Record the commands run, their outcomes, and any verification you could not perform.
