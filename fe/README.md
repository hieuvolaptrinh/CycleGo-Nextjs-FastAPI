# CycleGo Frontend

## Local setup

Use Node.js 24 with npm. From `fe/`, install from the checked-in lockfile and start Next.js.

```sh
npm ci
npm run dev
```

Open `http://localhost:3333` for the storefront or `http://localhost:3333/admin` for the admin demo. Authentication, the cart, customer orders and checkout use FastAPI. In PowerShell, use `npm.cmd` if the execution policy blocks `npm.ps1`.

## Stripe test checkout (MH02–MH04)

Configure the Stripe test key and webhook on the backend only. Set the two backend return URLs to match the exact origin used to open the storefront, including the port. For local development use

```dotenv
STRIPE_SUCCESS_URL=http://localhost:3333/account/orders?order_code={order_code}
STRIPE_CANCEL_URL=http://localhost:3333/account/orders/{order_code}?cancelled=1
```

The order detail button opens Stripe in the same tab. The order history reads the returned order code and fetches the authenticated order from FastAPI. Only the server can confirm payment. If the code is unavailable, open the order from `/account/orders`. Leaving Stripe does not cancel the order. Retry with the existing order while its stock hold is active.

To check the production UI with simulated API and Stripe responses, run `npm.cmd run build` and `npm.cmd start` in `fe`. From another terminal in `fe`, run `node scripts/verify-mh-payment.mjs`. The check uses Edge and Playwright. If Playwright is installed separately, set `MH_PLAYWRIGHT_MODULE` to the absolute path to its `playwright-core/index.mjs`. Optional variables are `MH_FRONTEND_URL` for a different storefront origin and `MH_OUTPUT` for screenshots. This check does not exercise a live webhook.

The storefront routes are under `app/(storefront)/`. Their page sections live in `components/section/user/`; admin page sections live in `components/section/admin/`.

Open `http://localhost:3333/RAG` to ingest text or JSON and ask questions. That route uses FastAPI at `http://127.0.0.1:8888` by default. Set `NEXT_PUBLIC_API_URL` to override it. See the [backend setup and seed instructions](../be/README.md).

## Admin access

Start [FastAPI](../be/README.md) with the auth migrations and a signing key. Set `NEXT_PUBLIC_API_URL` before starting or building Next.js if FastAPI runs elsewhere. Use the FastAPI origin without `/api/v1`. The local default is `http://127.0.0.1:8888`.

Set server-side `AUTH_APP_ORIGIN` to the public frontend origin, such as `https://<web-host>`, if a reverse proxy rewrites the origin seen by Next.js. When unset, the session route checks against the origin of the incoming request URL. Use HTTPS outside local development and route `/api/session/*` to Next.js. Login and refresh use that same-origin route and a scoped HttpOnly cookie. The browser keeps access JWTs in memory and removes the old JWT from local storage on startup.

Customers and admins use the same form at `/sign-in`. The legacy `/admin/sign-in` link redirects there and preserves the requested admin page. Signing out clears the shared login and requests revocation through FastAPI. The admin guard reads the current role from `/api/v1/auth/me` on entry, navigation, tab focus and account changes. Only a verified `admin` sees the menu. The dashboard and management screens still show demo data.

For admin requests, import `adminApi` from `@/lib/api`. For example, `adminApi.get("/promotions?page=1")` calls `/api/v1/admin/promotions?page=1` through the same client as the cart. The shared client refreshes an expired access token when the session is still valid, clears a revoked session and preserves login on a permission denial. Every FastAPI admin endpoint must enforce the role independently.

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

## Google and Facebook sign-in

Both auth forms navigate to FastAPI OAuth login using NEXT_PUBLIC_API_URL. The frontend callback is /auth/callback. For the local frontend, set OAUTH_FRONTEND_CALLBACK_URL=http://localhost:3333/auth/callback in the repository-root .env. Configure backend GOOGLE_REDIRECT_URI and FACEBOOK_REDIRECT_URI to the corresponding public /api/v1/auth/oauth/{provider}/callback routes registered with the providers; supply their client IDs/secrets and a supported FACEBOOK_GRAPH_VERSION. See ../be/README-auth.md.

Start login and return on the same frontend origin/tab: a short-lived sessionStorage entry preserves the provider and safe next destination. Callback removes the fragment, exchanges the one-time code once, saves the existing session, then navigates to next (default /account). Cancellation and failed/expired exchanges offer a return to sign-in. Header Tài khoản always links to /sign-in. Provider credentials and deployed consent still need real-environment verification.

## Backend Docker access for the local frontend

Place the application .env at the repository root, next to docker-compose.yml, be/ and fe/. Compose reads it for interpolation and passes it to the backend. From the repository root run:

```powershell
docker compose up -d --build
```

FastAPI is exposed on 127.0.0.1:8888, matching the frontend default NEXT_PUBLIC_API_URL. PostgreSQL data volumes are preserved. No local/override Compose file is required. The proxy network configured in the main Compose file must exist.


## Checkout và thanh toán Stripe test

Checkout lưu khóa thử lại theo tài khoản và nội dung giỏ trong sessionStorage trước khi tạo đơn. Sau khi có mã đơn, Checkout mở chi tiết đơn tại `/account/orders/[code]`. Nút “Thanh toán” mở phiên Stripe qua backend. Khi quay về `/account/orders?order_code={order_code}`, web đọc trạng thái từ API đơn hàng, đồng bộ theo giờ máy chủ và tự kiểm tra đến khi giao dịch được xác nhận hoặc kết thúc. Quay lại từ Stripe bằng URL hủy không tự hủy đơn hoặc nhả hàng. Cấu hình các URL trả về có `{order_code}` theo hướng dẫn backend khi triển khai.

## Email verification and forgotten passwords

`/sign-up` now opens `/verify-email` after registering. The six-digit code must be confirmed before a session is stored. The page supports pasting the full code, resending with a 60-second countdown, and changing the email address used to request a code. Signup requires a matching password confirmation before sending a request. Returning users enter email/password on the sign-in page; only a correct password for an unverified account triggers a verification-code request and redirects directly to code entry. Failed credentials stay on sign-in without requesting a code. There is no separate unfinished-verification link. If mail delivery fails, code entry shows a retryable error and enables resend. The safe `next` destination is preserved through these pages.

`/sign-in` links to `/forgot-password`: request a code, enter it with a new password and confirmation, then return to sign-in. Password reset ends all previous backend sessions and clears the current browser session. Loading, delivery errors, invalid/expired codes and attempt lockouts are shown in Vietnamese with accessible status/error messages. Passwords and codes stay in the form and are not stored in URL or browser storage.

The backend must have the latest migration and Mailtrap SMTP configuration from `../be/README-auth.md`. Mailtrap Sandbox captures messages in its inbox; configure Mailtrap live sending credentials for delivery to real recipients.


## Verifying a new profile email

Saving a different email on `/account` opens a six-digit OTP panel. The displayed current email remains unchanged until the code sent to the new address is confirmed. The panel supports resend, editing the proposed address, and resuming an unexpired request after reload. Name/phone edits still save normally. Account state is updated only after the verification API succeeds. See `be/README-auth.md` for the authenticated pending-email endpoints.
