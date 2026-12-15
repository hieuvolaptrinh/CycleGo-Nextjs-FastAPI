# CG-06 — Frontend catalog and cart

**Complexity:** M

## Objective

Replace the create-next-app landing page with the CycleGo storefront: category/product browsing with
filters, a product detail page with variant selection, and a cart page backed by the CG-01 API.

## Background

- `fe/app/` contains only `layout.tsx` (Geist fonts, `LayoutProps<"/">`) and the stock `page.tsx`;
  there is no API client, no components directory and no `env` handling.
- Stack: Next **16.5.1**, React **19.3.1**, Tailwind **4.3.3** via `@tailwindcss/turbopack`,
  TypeScript 5 (`fe/package.json`). `fe/next.config.ts` enables `cacheComponents`,
  `partialPrefetching`, and `experimental.agentFeedback`.
- `fe/AGENTS.md` warns that this Next.js version differs from training data and instructs reading
  `fe/node_modules/next/dist/docs/` before writing code. Do that first; do not assume older App
  Router semantics (`LayoutProps`/`PageProps` typed helpers are already in use in `layout.tsx`).
- Backend contract (verified on `main`):
  - `GET /api/v1/categories` → list of `{id, name, slug}`.
  - `GET /api/v1/products?q&category&product_type&min_price&max_price&in_stock&page&page_size` →
    `{items, page, page_size, total}`; cards expose price range of *matching* SKUs,
    `in_stock`, `matching_in_stock`, `matched_variant_id` (README "API danh mục và sản phẩm").
  - `GET /api/v1/products/{slug}?variant_id=` → product detail with brand, `bicycle_specs`,
    shared images, visible variants and `selected_variant_id`; `available_quantity` is
    `on_hand - reserved`.
  - Cart routes from CG-01 (implemented behind this ticket; coordinate if CG-01 lands later).
- Envelope: every response is `{success, message, data, errors}`
  (`be/app/core/middleware.py:13`) — unwrap `data` once in the client, not per call site.
- In production nginx serves `/api/` from the same origin as the frontend
  (`nginx/nginx.conf:201`), and `docker-compose.yml` already passes `NEXT_PUBLIC_API_URL`.

## Backend Contract

- Cart requires a JWT (`get_current_user`). Unauthenticated browsing must work; cart actions
  redirect to sign-in instead of failing silently.
- Auth endpoints today: `POST /api/v1/auth/sign-in` and `POST /api/v1/auth/sign-up`
  (`be/app/api/v1/endpoints/auth.py`). Note `sign-up` is declared with `SignUp.as_form`
  (multipart) — check the generated OpenAPI at `/api/openapi.json` before wiring the form.
- Money arrives as integer minor units with `currency: "VND"`; format with `Intl.NumberFormat("vi-VN")`.
- Not validated by the backend: no guest cart, no server-side pagination beyond `page_size <= 100`,
  and stock changes between list and detail — `available_quantity` is advisory.

## Scope

- `fe/lib/api.ts` — fetch wrapper with base URL, envelope unwrapping, `ApiError {status, code}`.
- `fe/lib/format.ts` — VND money formatter.
- `fe/app/(shop)/page.tsx` home with category rail + product grid,
  `fe/app/(shop)/products/[slug]/page.tsx` detail with variant picker,
  `fe/app/(shop)/cart/page.tsx` cart.
- `fe/components/` — `ProductCard`, `Filters`, `VariantPicker`, `QuantityStepper`, `CartLine`.
- Loading/empty/error states, responsive layout (mobile first), Tailwind only.

## Out of Scope

- Checkout, payment, order history (CG-07).
- Sign-in/sign-up pages beyond a minimal `/sign-in` needed to unblock cart actions (CG-07 owns the
  full auth UX; keep it to a form that stores the token).
- Wishlist, reviews, search suggestions, image uploads, dark-mode design work.
- Any change to `/api/v1/products*` behaviour.

## Dependencies

Requires CG-01 (cart API). Blocks CG-07.

## Implementation Requirements

1. Server Components fetch with `cache: "no-store"` or `revalidate` — decide once and state it;
   the catalog is dynamic, so do not cache product detail beyond the request.
2. Read `fe/node_modules/next/dist/docs/` for this version's async `params`/`searchParams`,
   `LayoutProps`/`PageProps`, and `cacheComponents` rules before writing routes.
3. Base URL: `process.env.NEXT_PUBLIC_API_URL ?? "/api/v1"`, normalised so a trailing `/v1` is not
   duplicated.
4. Product card links to `/products/{slug}?variant_id={matched_variant_id}` (README: the UI maps
   `matched_variant_id` → `variant_id` when opening detail).
5. Cart is client-side state reading `GET /api/v1/cart`; mutations call the API then re-fetch.
   Show `available_quantity` and disable + on a line that has reached it.
6. Images: plain `<img>` or `next/image` with the remote host allowed in `next.config.ts`
   `images.remotePatterns` — pick one and note the config change.
7. Accessibility: buttons have labels, focus-visible rings, quantity stepper is keyboard operable.

## Testing Requirements

- `cd fe && npx tsc --noEmit` clean, `npm run lint` clean, `npm run build` succeeds.
- Manual matrix against the seeded catalog (`python -m app.seed_shop`): filter by
  `product_type=accessory`, price range, `in_stock=true`, page 2 with `page_size=12`, a 0-stock SKU
  (`DEMO-X1-L-RED`) rendering as unavailable, and a 404 slug showing the not-found state.
- Cart: add `DEMO-HELMET` twice via UI shows quantity 2 and a single line; refresh keeps it.
- Browser check with screenshots of home, detail (with variant picker), cart, empty cart, and a
  mobile-width (390px) view.

## Acceptance Criteria

- [ ] #1 `/` renders the seeded categories and at least the three seed products with VND prices.
- [ ] #2 `/products/trail-x1` shows the brand, bicycle specs, and a variant picker listing both M and L SKUs with stock state.
- [ ] #3 `/products/trail-x1?variant_id=<L id>` preselects the L variant (the 0-stock one) and shows it as unavailable.
- [ ] #4 Selecting the `in_stock=true` filter returns no bicycle whose only matching SKU is out of stock.
- [ ] #5 A category/price/search filter combination round-trips through the URL and survives refresh.
- [ ] #6 Adding `DEMO-HELMET` twice from the UI produces exactly one cart line with quantity 2 (verified via `GET /api/v1/cart`).
- [ ] #7 Clicking add-to-cart while signed out navigates to `/sign-in` and returns to the product page after signing in.
- [ ] #8 An unknown slug renders a not-found page with a link back to the catalog, HTTP 404 status.
- [ ] #9 `npx tsc --noEmit`, `npm run lint` and `npm run build` all succeed in `fe/`.
- [ ] #10 Screenshots at 390px and 1280px show no horizontal scroll on home, detail and cart.

## Evidence of Completion

Build/lint/typecheck output, the manual matrix results, and five screenshots saved under
`docs/images/fe/` (home, detail, cart, empty cart, mobile home).

## Deliverables

`fe/lib/api.ts`, `fe/lib/format.ts`, route files under `fe/app/(shop)/`,
`fe/components/*`, `fe/app/layout.tsx` metadata update (`title: "CycleGo"`, `lang="vi"`),
any `next.config.ts` image host change, screenshots.

## Risks

- Next 16 API drift is the main hazard: read the bundled docs rather than recalling App Router APIs.
- `cacheComponents`/`partialPrefetching` can hide a data fetch from the build — verify pages render
  real data in `npm run build` output, not just in dev.
- Currency formatting mistakes (minor units as đồng) are easy: one formatter, used everywhere.
- CORS: in local dev the frontend on `:3000` calls `:8000` — confirm `BACKEND_CORS_ORIGINS` in
  `be/.env` (see `be/app/core/config.py`) rather than adding a proxy.

## Completion Definition

All acceptance criteria pass, the storefront is reachable through `docker compose`/nginx at `/`,
and no page depends on the stock landing page assets.
