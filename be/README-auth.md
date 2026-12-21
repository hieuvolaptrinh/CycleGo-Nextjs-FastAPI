# TK02–TK05 backend

## Existing local authentication (TK02, TK03)

- POST /api/v1/auth/sign-up: multipart/form-data email, password, phone_number; optional full_name/logo_file. Returns 201.
- POST /api/v1/auth/sign-in: JSON email/password. Returns 200; wrong credentials return 403; duplicate signup returns 400.
- GET /api/v1/auth/me: Authorization: Bearer <access_token>.
- POST /api/v1/auth/sign-out: revokes current database session; another device stays logged in.
- GET /api/v1/auth/admin/me: checks current database role, rejects customer with 403.
- Missing/invalid/expired bearer: 401; revoked session: 403. Existing v2 APIs remain available.

## Google/Facebook (TK04, TK05)

Set the variables in .env.example. Register these exact public HTTPS callback URLs in the provider consoles:

- GOOGLE_REDIRECT_URI=https://<api-host>/api/v1/auth/oauth/google/callback
- FACEBOOK_REDIRECT_URI=https://<api-host>/api/v1/auth/oauth/facebook/callback
- OAUTH_FRONTEND_CALLBACK_URL=https://<web-host>/auth/callback
- FACEBOOK_GRAPH_VERSION: supported version configured for your Meta app.

Google requires a Web application OAuth client. Meta requires Facebook Login and a permitted test account/app role while in development mode. Backend startup does not require OAuth keys; attempting unconfigured login returns 503. Local HTTP is permitted only for localhost/127.0.0.1.

Frontend integration contract (frontend implementation is still required):

1. Navigate the browser to GET /api/v1/auth/oauth/google/login or /facebook/login. Do not use a background fetch; the browser must receive the HttpOnly state cookie and follow the redirect.
2. Provider returns to backend callback. A five-minute, browser-bound state is consumed once. On consent denial the backend redirects to the configured frontend callback with #error=access_denied; show the sign-in page and allow retry. Other provider denial codes become #error=oauth_failed.
3. Success redirects to the fixed frontend callback with #code=<one-time-code>&provider=google (or facebook). No access token is placed in the URL. Remove the fragment with history.replaceState, then POST {"code":"..."} as JSON to /api/v1/auth/oauth/{provider}/exchange within 60 seconds.
4. Exchange returns the existing {success,message,data:{access_token,expiration,user_info},errors} envelope. Store the session with the existing frontend session mechanism, then navigate to the destination. /me and sign-out work for social sessions too.
5. Callback validation failures return 403; provider transport/token/profile failures return 502. Provide a retry path. Exchange codes are single-use even across workers.

Identity is (provider, provider_subject). Repeat login preserves the same user ID and profile, including edits. Matching email never automatically links local/social accounts. Email and phone can be null for social users; frontend types must permit that. New social users are always customers.

Run migrations before serving requests: python -m alembic upgrade head. The Docker backend command already runs this. oauth_tickets stores expiring state and exchange grants; expired entries are purged when issuing tickets. SQL statement logging is disabled to avoid logging credentials and tickets.

## Verification

Use a dedicated PostgreSQL database with 'test' in DB_NAME. tests/conftest.py drops/recreates its tables. Run from be/: python -m pytest tests/integration_tests/test_auth_router.py tests/integration_tests/test_oauth_router.py -q

Tests cover registration, duplicate normalized email, wrong password, /me, sign-out and independent sessions, admin permissions, validation, v2/OpenAPI; OAuth first/repeat login, missing email, cancellation/retry, state replay/expiry, exchange replay/expiry, configuration failure, transport contract with mocked providers, and separation from local accounts sharing an email.

Actual deployed Google/Meta consent, callback routing through proxy, browser reload, UI evidence and video still require configured provider apps, frontend integration, and a deployed environment. Automated provider responses are mocked; they are not evidence of a successful live provider login.

For the root Docker Compose workflow, keep .env at the repository root and run docker compose up -d --build. Native Python execution still reads be/.env unless environment variables are supplied directly.
