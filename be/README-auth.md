# TK02–TK05 backend

## Existing local authentication (TK02, TK03)

- POST /api/v1/auth/sign-up: multipart/form-data email, password, phone_number; optional full_name/logo_file. Returns 201 with {email, expires_in, resend_after}; verification is required before a session is issued.
- POST /api/v1/auth/sign-in: JSON email/password and optional `remember_me` (default false). Returns 200; wrong credentials return 403; duplicate signup returns 400.
- GET /api/v1/auth/me: Authorization: Bearer <access_token>.
- POST /api/v1/auth/sign-out: revokes current database session; another device stays logged in.
- GET /api/v1/auth/admin/me: checks current database role, rejects customer with 403.
- Missing/invalid/expired bearer: 401; revoked session: 403. Existing v2 APIs remain available.

## Session lifetime and release

The same policy applies to password sign-in, email verification and OAuth exchange. Access JWTs are valid for up to 10 minutes. Customers without **Ghi nhớ đăng nhập** have a two-hour idle limit and a 24-hour absolute limit. Remembered customers have a seven-day idle limit and a 30-day absolute limit. Admin sessions have a 30-minute idle limit and an eight-hour absolute limit. The backend ignores `remember_me` for admin accounts. Each session starts with a new `session_id`.

- `POST /api/v{1,2}/auth/refresh` accepts the `cyclego_refresh` cookie and an `X-Refresh-Attempt` UUID. It rotates the cookie and returns `{access_token, expiration, session_id, user_info}`. A retry with the same UUID and cookie can recover the same successor for 15 seconds. A competing attempt during that interval receives 409. A used token presented after that interval revokes the session.
- `POST /api/v{1,2}/auth/end-session` accepts the refresh cookie and `X-Session-Action: logout`. It clears the cookie and revokes that session even after the access JWT expires. Existing bearer logout remains available at `/api/v1/auth/sign-out`.
- `POST /api/v{1,2}/auth/activity` accepts a verified bearer and extends the idle deadline within the absolute limit. The web client sends it after user input, at most once per minute. Refresh and account polling do not extend the idle deadline.
- `ACCESS_EXPIRED` identifies an expired JWT. `SESSION_INVALID` identifies a missing, expired or revoked session after authentication. A plain permission denial is separate from these session errors.

**Cutover.** Deploy matching backend and frontend, and apply `e02a4a947f11` with the old backend drained before reopening traffic. The migration deletes legacy sessions and adds the refresh schema. Users sign in again while account data and shopping data are retained. For rollback to an older backend, drain traffic again and reverse the auth migration before starting that backend. Downgrade also removes sessions, so previously issued JWTs remain revoked. Verify the deployment origin, API consumers and live provider callbacks on staging before opening production traffic.

## Google/Facebook (TK04, TK05)

Set the variables in .env.example. Register these exact public HTTPS callback URLs in the provider consoles:

- GOOGLE_REDIRECT_URI=https://<api-host>/api/v1/auth/oauth/google/callback
- FACEBOOK_REDIRECT_URI=https://<api-host>/api/v1/auth/oauth/facebook/callback
- OAUTH_FRONTEND_CALLBACK_URL=https://<web-host>/auth/callback
- FACEBOOK_GRAPH_VERSION: supported version configured for your Meta app.

Google requires a Web application OAuth client. Meta requires Facebook Login and a permitted test account/app role while in development mode. Backend startup does not require OAuth keys; attempting unconfigured login returns 503. Local HTTP is permitted only for localhost/127.0.0.1.

Frontend integration contract:

1. Navigate the browser to GET /api/v1/auth/oauth/google/login or /facebook/login. Do not use a background fetch; the browser must receive the HttpOnly state cookie and follow the redirect.
2. Provider returns to backend callback. A five-minute, browser-bound state is consumed once. On consent denial the backend redirects to the configured frontend callback with #error=access_denied; show the sign-in page and allow retry. Other provider denial codes become #error=oauth_failed.
3. Success redirects to the fixed frontend callback with #code=<one-time-code>&provider=google (or facebook). No access token is placed in the URL. Remove the fragment with history.replaceState, then POST {"code":"..."} as JSON to /api/v1/auth/oauth/{provider}/exchange within 60 seconds.
4. The frontend exchanges through its same-origin session route. The response envelope includes `{access_token, expiration, session_id, user_info}` and sets an HttpOnly refresh cookie. `/me` and sign-out work for social sessions too.
5. Callback validation failures return 403; provider transport/token/profile failures return 502. Provide a retry path. Exchange codes are single-use even across workers.

Identity is (provider, provider_subject). Repeat login preserves the same user ID and profile, including edits. Matching email never automatically links local/social accounts. Email and phone can be null for social users; frontend types must permit that. New social users are always customers.

Run migrations before serving requests: python -m alembic upgrade head. The Docker backend command already runs this. oauth_tickets stores expiring state and exchange grants; expired entries are purged when issuing tickets. SQL statement logging is disabled to avoid logging credentials and tickets.

## Verification

Use a dedicated PostgreSQL database with 'test' in DB_NAME. tests/conftest.py drops/recreates its tables. Run from be/: python -m pytest tests/integration_tests/test_auth_router.py tests/integration_tests/test_oauth_router.py -q

Tests cover registration, duplicate normalized email, wrong password, /me, sign-out and independent sessions, admin permissions, validation, v2/OpenAPI; OAuth first/repeat login, missing email, cancellation/retry, state replay/expiry, exchange replay/expiry, configuration failure, transport contract with mocked providers, and separation from local accounts sharing an email.

Actual deployed Google/Meta consent, callback routing through proxy, browser reload, UI evidence and video still require configured provider apps, frontend integration, and a deployed environment. Automated provider responses are mocked; they are not evidence of a successful live provider login.

For the root Docker Compose workflow, keep .env at the repository root and run docker compose up -d --build. Native Python execution still reads be/.env unless environment variables are supplied directly. The backend image copies app and migration files at build time; after changing backend code, use `docker compose up -d --build --no-deps backend`. A container restart alone does not load updated workspace code.


## Email verification and password recovery

Run `python -m alembic upgrade head` before serving the updated API. Migration `a317b6c902ef` leaves existing local accounts unverified, just like new signups. Only successful code confirmation sets `email_verified_at`; legacy accounts are not automatically trusted. Google/Facebook identities continue through their provider flow.

Configure these backend environment variables (repository-root `.env` for Docker Compose, `be/.env` for native Python):

```dotenv
MAIL_MAILER=smtp
MAIL_HOST=sandbox.smtp.mailtrap.io
MAIL_PORT=2525
MAIL_USERNAME=<sandbox SMTP username>
MAIL_PASSWORD=<sandbox SMTP password>
MAILTRAP_SENDER=CycleGo <no-reply@cyclego.example>
```

Copy the host, port, username and password from Mailtrap > Sandboxes > your sandbox > Integration > SMTP. SMTP uses certificate-verified STARTTLS, or implicit TLS on port 465, with a 10-second timeout. Sandbox emails are captured in Mailtrap, not delivered to the recipient's real mailbox. For actual delivery, supply your Mailtrap sending-domain SMTP credentials and a verified sender. See [Mailtrap SMTP integration](https://docs.mailtrap.io/email-sandbox/setup/sandbox-smtp-integration).

Both `/api/v1/auth` and `/api/v2/auth` expose these JSON endpoints:

| POST endpoint | Request | Success data |
| --- | --- | --- |
| `/resend-verification` | `{email}` | `{email, expires_in:600, resend_after:60}` |
| `/verify-email` | `{email, code, remember_me?}` | `{access_token, expiration, session_id, user_info}` and refresh cookie |
| `/forgot-password` | `{email}` | `{email, expires_in:600, resend_after:60}` |
| `/reset-password` | `{email, code, new_password}` | `{password_reset:true}` |

Sign-up keeps v1 multipart and v2 JSON requests, but now returns delivery metadata instead of a login token. A correct password on an unverified account returns 403 `Email is not verified`. Only successful `/verify-email` creates the first login session. For an unverified account, the frontend requests a verification code only after sign-in returns this password-checked error, then opens `/verify-email` directly at code entry. Wrong credentials do not trigger a verification request. If delivery fails, the verification screen enables resend. The separate unfinished-signup verification link has been removed; returning users recover through sign-in.

Codes contain exactly six ASCII digits (including leading zeros), expire after 10 minutes and are single-use. A successful resend invalidates the previous code. Per user and purpose: 60-second send interval, at most 5 sends and 5 incorrect attempts in an hour. Resending does not reset the incorrect-attempt counter. Throttled send requests receive the same acknowledgement without sending another message; wrong/expired/consumed codes return 400, locked verification attempts 429, malformed requests 422, missing SMTP/signing config or SMTP failure 503. Unknown, social and ineligible accounts receive the same send acknowledgement; they do not receive a code. Password recovery applies to verified local accounts only.

Only an HMAC digest of each code is stored. Codes and SMTP server replies are never logged or returned by the API. User row locks serialize concurrent sends and consumption across workers. Failed SMTP delivery rolls back code replacement, so the previous valid code remains usable. A first-send failure can leave an unverified account; use resend to recover. No profile/email linking happens during verification. The legacy multipart `/auth/me` route rejects direct email replacement. The JSON profile route `/user/me` uses the pending-email verification flow below.

Reset passwords must contain at least 8 characters and at most 72 UTF-8 bytes. Password replacement, code consumption and revocation of every account session commit atomically. The user then signs in again. Session creation checks credentials again under the same user lock, preventing a password check that raced with reset from creating a stale session. Auth responses use `Cache-Control: no-store`.

Run the regression tests on a dedicated PostgreSQL database with `test` in its name:

```powershell
python -m pytest tests/integration_tests/test_email_auth.py tests/integration_tests/test_auth_router.py tests/integration_tests/test_oauth_router.py tests/integration_tests/test_order_admin_status.py tests/unit_tests/test_mail_service.py -q
```

These tests mock SMTP delivery; they do not prove delivery through real Mailtrap credentials.


## Verifying a changed profile email

After merging main, migration `b624de91af03` combines the auth and address heads. Migration `c735e0b2a419` adds a target email bound to a `change_email` OTP. `python -m alembic upgrade head` now works from either branch history.

`PATCH /api/v1/user/me` still returns the profile for ordinary name/phone updates. If `email` differs from the current address, validated name/phone fields are saved and the email stays unchanged. The response includes `email_verification: {email, expires_in, resend_after}`. Mail delivery failure rolls back both the profile edit and the new challenge, preserving the previous valid challenge.

Authenticated endpoints:

| Method | Path | Request/result |
| --- | --- | --- |
| GET | `/api/v1/user/me/email-change` | `{pending: {email, expires_in, resend_after}}`, or `{pending:null}` if no live request. |
| POST | `/api/v1/user/me/email-change` | `{email}` requests/resends a code to the proposed address; returns delivery metadata. |
| POST | `/api/v1/user/me/email-change/verify` | `{email, code}` confirms the new address and returns the updated profile. |

Codes are bound to the authenticated user, proposed address and change-email purpose. Existing sessions remain valid; the profile read from the database reflects the newly verified address. Local users then sign in with the new address. Reset/registration codes for the previous address are invalidated. Social provider identity is retained. Email availability is rechecked at confirmation and the database unique constraint handles simultaneous claims. Resend and failed-attempt counters retain the same hourly limits as other OTPs; authenticated attempts to switch targets during cooldown or exceed the limits return 429.

The profile UI shows the OTP panel, preserves the original email until confirmation, offers resend and editing the proposed address, and resumes an unexpired request after reload. Password reset and signup verification continue to use their existing screens.
