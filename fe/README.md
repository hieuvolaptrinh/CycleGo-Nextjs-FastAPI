# CycleGo Frontend

## Local setup

Use Node.js 24 with npm. From `fe/`, install from the checked-in lockfile and start Next.js.

```sh
npm ci
npm run dev
```

Open `http://localhost:3333` for the storefront or `http://localhost:3333/admin` for the admin demo. Authentication and the cart use FastAPI. Demo orders and admin edits use this browser's local storage. Use demo information in the forms. In PowerShell, use `npm.cmd` if the execution policy blocks `npm.ps1`.

The storefront routes are under `app/(storefront)/`. Their page sections live in `components/section/user/`; admin page sections live in `components/section/admin/`.

Open `http://localhost:3333/RAG` to ingest text or JSON and ask questions. That route uses FastAPI at `http://127.0.0.1:8888` by default. Set `NEXT_PUBLIC_API_URL` to override it. See the [backend setup and seed instructions](../be/README.md).

## Admin access

Start [FastAPI](../be/README.md) with the auth migrations and a signing key. Set `NEXT_PUBLIC_API_URL` before starting or building Next.js if FastAPI runs elsewhere. Use the FastAPI origin without `/api/v1`. The local default is `http://127.0.0.1:8888`.

Customers and admins use the same form at `/sign-in`. The legacy `/admin/sign-in` link redirects there and preserves the requested admin page. Signing out clears the shared login and requests revocation through FastAPI. The admin guard reads the current role from `/api/v1/auth/me` on entry, navigation, tab focus and account changes. Only a verified `admin` sees the menu. The dashboard and management screens still show demo data.

For admin requests, import `adminApi` from `@/lib/api`. For example, `adminApi.get("/promotions?page=1")` calls `/api/v1/admin/promotions?page=1` through the same client as the cart. A 401 clears the matching session. A 403 reports a permission error and keeps the login. Every FastAPI admin endpoint must enforce the role independently.

## Checks

Run from `fe/`.

```sh
npm run test:unit
npx tsc --noEmit
npm run lint
npm run build
```

For WEB-12a, `pnpm test:unit` runs the same tests. With pnpm 11 and npm-installed dependencies, use `pnpm_config_verify_deps_before_run=false pnpm test:unit` to skip automatic reinstallation.

Check `/admin` at 390 px and 1366 px with both roles. Verify the five menu items, admin name and sign-out, then check that a customer sees no menu. In another tab, sign out via `/account` and check that the admin menu disappears. Leave a short-lived session idle and check that sign-in restores the original page, query and fragment.

For UI changes, also open the affected route and check the workflow described in the request. For API integration changes, exercise the relevant loading, success, empty, and error states. See [frontend agent instructions](AGENTS.md) for coding conventions.
