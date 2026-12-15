# CG-07 — Frontend sign-in, checkout and Stripe redirect

**Complexity:** L

## Objective

Complete the purchase path in the storefront: sign in, pick a shipping address, place the order with
an idempotent `checkout_key`, get redirected to Stripe, and land on an order result page that
reflects the webhook outcome — without ever double-creating an order on refresh or retry.

## Background

- Depends on: CG-03 (`POST /api/v1/checkout`, `GET /api/v1/orders/{order_code}`,
  `POST /api/v1/orders/{order_code}/cancel`), CG-04 (`POST /api/v1/orders/{order_code}/payments`
  returning `checkout_url`), CG-02 (`/api/v1/me/addresses`), CG-06 (API client, cart, layout).
- Auth today: `POST /api/v1/auth/sign-in` (`be/app/api/v1/endpoints/auth.py:27`) returns a token
  used as `Authorization: Bearer` (`be/app/core/dependencies.py:16`, `JWTBearer` in
  `be/app/core/security.py`). `POST /api/v1/auth/sign-up` is a **multipart** endpoint
  (`SignUp.as_form`) with an optional `logo_file` — verify the field names in
  `/api/openapi.json` before building the form; do not assume JSON.
- Token storage: no cookie/session infrastructure exists in `fe/`. Use an httpOnly cookie set by a
  Next Route Handler under `/api/session` so the token is never in `localStorage`; document the
  choice in the PR.
- Checkout idempotency (CG-03): the client generates a UUIDv4 `checkout_key` **once per cart
  attempt** and re-sends the same key on retry; a changed cart payload under the same key returns
  `409 checkout_key_reused`, so regenerate the key whenever the cart contents change.
- Stock hold TTL is 15 minutes with `pending_payment` status; after expiry the order is released by
  `python -m app.commerce.inventory.expire` and payment results become `needs_review`.
- Money: integer minor units, `VND`, formatted with CG-06's `format.ts`.
- Stripe redirect URLs: the Checkout Session returns `checkout_url`; the backend sets
  `success_url`/`cancel_url` — confirm the exact paths with CG-04's implementation before hardcoding
  `/checkout/success?order_code=...` and `/checkout/cancel?order_code=...`.

## Backend Contract

- `POST /api/v1/checkout` `{checkout_key, address_id}` → `201` with `order_code`, `total_minor`,
  `hold_expires_at`; `409` `insufficient_stock` / `checkout_key_reused`; `422` `empty_cart`;
  replay with identical payload → `200` same order.
- `POST /api/v1/orders/{order_code}/payments` `{method: "stripe"}` → `201` with `checkout_url`;
  `409 order_not_payable`; `502 stripe_unavailable`.
- `POST /api/v1/orders/{order_code}/cancel` → `200`, releases the hold.
- `GET /api/v1/orders/{order_code}` → order with `status`, `total_minor`, items.
- Backend does **not** poll Stripe: the success page must poll `GET /api/v1/orders/{order_code}`
  until `status` leaves `pending_payment` (paid or cancelled) with a bounded retry (e.g. 10 × 2s)
  and a clear "payment still processing" message after that.

## Scope

- `fe/app/sign-in/page.tsx`, `fe/app/(shop)/checkout/page.tsx`,
  `fe/app/(shop)/checkout/success/page.tsx`, `fe/app/(shop)/checkout/cancel/page.tsx`,
  `fe/app/(shop)/orders/page.tsx`, `fe/app/(shop)/orders/[orderCode]/page.tsx`.
- `fe/app/api/session/route.ts` (set/clear httpOnly token cookie).
- `fe/lib/session.ts`, `fe/lib/checkout.ts` (key generation, fingerprint-safe retry).
- `fe/components/AddressPicker`, `CheckoutSummary`, `OrderStatusBadge`.

## Out of Scope

- Stripe Elements/embedded card forms — redirect to Stripe Checkout only.
- Social login (`google`/`facebook`) despite `users.auth_provider`; local password only.
- Refunds, retries from the order page beyond "reopen Stripe session", emails, invoices.
- Admin order management, VIP tier display beyond a read-only badge.

## Dependencies

Requires CG-03, CG-04, CG-06 (and CG-02 for addresses).

## Implementation Requirements

1. Session: Route Handler writes `cyclego_token` httpOnly, `secure` in production, `sameSite=lax`;
   server components read it via `cookies()`. Client requests go through a Next Route Handler proxy
   so the Bearer header is added server-side.
2. `checkout_key` stored in component state (or sessionStorage keyed by cart snapshot hash) so a
   double-click or reload does not mint a new key while the cart is unchanged.
3. Checkout button is disabled while the request is in flight; both `201` and `200` transitions go
   straight to the payment step (`checkout_url` redirect).
4. Handle `409 insufficient_stock` by listing the affected SKUs (`shortages[].variant_id`) with a
   link back to the cart so the customer can adjust quantities, and refresh the cart.
5. Success page polls the order, renders `paid`/`cancelled`/`pending` states, shows the order code,
   total and items. Cancel page offers "retry payment" (reuse the same order + checkout_key).
6. Read `fe/node_modules/next/dist/docs/` before writing Route Handlers and cookies code for this
   Next version.
7. Never log the JWT or full Stripe URLs containing session ids.

## Testing Requirements

- `npx tsc --noEmit`, `npm run lint`, `npm run build` clean in `fe/`.
- Manual end-to-end against the compose stack with Stripe test mode + `stripe listen`:
  sign in → add `DEMO-X1-M-BLK` → checkout → pay with `4242 4242 4242 4242` → success page shows
  `paid`; `inventory` reaches `on_hand 0 / reserved 0`.
- Double-click the "Place order" button → exactly one order row (`GET /api/v1/orders` count check).
- Reload the success page → still correct, no extra payment row.
- Abandon on the Stripe page and return → order page shows `pending_payment` with the hold deadline
  and a cancel action that releases stock.
- Sign out then open `/checkout` → redirected to `/sign-in`; after signing in the cart is intact.
- 12-item cart with a lost race on one SKU → error banner names the SKU and no order is created.

## Acceptance Criteria

- [ ] #1 Signing in with a seeded local account sets an httpOnly cookie; `/checkout` is reachable and no token is present in `localStorage` or `sessionStorage`.
- [ ] #2 `/checkout` lists saved addresses, preselects the default one, and disables "Place order" when no address exists.
- [ ] #3 Placing an order redirects to the Stripe test checkout page returned in `checkout_url`.
- [ ] #4 Two rapid clicks on "Place order" create exactly one order and one payment row.
- [ ] #5 The success page polls the order and renders `paid` with the ordered items after the Stripe test payment.
- [ ] #6 Returning from the Stripe cancel URL shows the order in `pending_payment` with the hold deadline and a working cancel action.
- [ ] #7 A `409 insufficient_stock` response renders the affected SKU codes and leaves the cart unchanged server-side.
- [ ] #8 `/orders` lists the customer's orders newest first and `/orders/{code}` shows status, total and items.
- [ ] #9 `npx tsc --noEmit`, `npm run lint`, `npm run build` all succeed in `fe/`.
- [ ] #10 Signing out clears the cookie and `/checkout` redirects to `/sign-in`.

## Evidence of Completion

Build/lint/typecheck output, the Stripe test-mode transcript (session id, event id, resulting order
status), a DB query showing one `orders` row and one `payments` row after the double-click test, and
screenshots of checkout, Stripe redirect, success and cancel pages.

## Deliverables

Route files listed in Scope, `fe/app/api/session/route.ts`, `fe/lib/session.ts`,
`fe/lib/checkout.ts`, three components, screenshots under `docs/images/fe/`.

## Risks

- Hidden double submission (Stripe redirect + client retry) is the top risk; the idempotency key is
  the only guard, so it must survive re-renders.
- Backend `sign-up` being multipart breaks a JSON form; verify against OpenAPI first.
- Success-page polling can race the webhook; show "processing" rather than a false failure.
- Cookie + nginx `/api/` proxying must keep `SameSite`/HTTPS consistent in production.
- If `success_url`/`cancel_url` differ from what CG-04 built, fix one side only — document it.

## Completion Definition

All acceptance criteria pass with a real Stripe test payment through the compose stack, and a
refreshed success page never duplicates orders or payments.
