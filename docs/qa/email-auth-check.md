# Email verification and password reset verification

## Scope and environment

Implemented local registration verification, six-digit email codes, resend, password recovery, and the Next.js UI. Tests used dedicated PostgreSQL databases `cyclego_email_test` and `cyclego_email_migration_test`. Application data and the running Docker backend were not migrated or redeployed.

## Automated checks

- Backend: 45 passed for `test_email_auth.py`, `test_auth_router.py`, `test_oauth_router.py`, `test_mail_service.py`, and `test_container.py` on isolated PostgreSQL. This includes normalization, leading-zero code format, OTP shape validation, expiration, replay, resend replacement/cooldown/hourly cap, attempts surviving resend, SMTP failure recovery, password validation, local/social separation, all-session revocation, concurrent consumption and stale-password session rejection.
- Final follow-up after reviewing session revocation/template formatting: logout isolation and SMTP tests, 4 passed.
- Frontend: `npm run test:unit` (17 passed), `tsc --noEmit`, `npm run lint`, and `npm run build` passed. The build includes `/verify-email` and `/forgot-password`.
- Migration: upgraded a fresh database to the previous head, inserted an existing local account, applied the new migration and checked its verification timestamp; inserted a new account and checked its verification timestamp stayed NULL. Downgrade and re-upgrade passed.
- `git diff --check` passed.

The order-status regression suite was also attempted: its five tests fail during fixture setup because it inserts lower-case `paid`, while the existing `orders` model permits uppercase `PAID` (and other uppercase statuses). The existing order service also uses lower-case statuses. This mismatch predates the auth change and was left outside this task. Its account-registration helper now performs email verification before creating its fixture orders.

## Browser workflow

Edge headless via the already installed Playwright package exercised the frontend on `localhost:3333`, with browser API calls routed to the updated isolated FastAPI test server on `127.0.0.1:18889` and SMTP delivery replaced by a test outbox.

Passed:

1. Create account, open the verification screen, verify no login token exists yet, and check the resend countdown is disabled.
2. Enter an incorrect code and see the Vietnamese error; submit the received code and reach `/account` with a valid session.
3. Open forgotten-password from sign-in and request a reset code.
4. Enter mismatched passwords and see confirmation validation.
5. Complete reset, see the success state, and check an old session is rejected.
6. Return to sign-in: the old password is rejected and the new password succeeds.
7. Check the verification UI at desktop 1366px and mobile 390px, including no horizontal overflow. Browser JavaScript reported no errors.

Browser test scripts, synthetic outbox, and screenshots are outside the repository at `C:/Users/LOQ/AppData/Local/Temp/cyclego-email-flow/`. The interactive browser tool could not start because of a Windows sandbox registration error, so these checks used headless Edge instead.

## Required runtime configuration

No Mailtrap SMTP credentials were present in the existing environment files. Real Mailtrap delivery has not been tested. Fill the SMTP settings in the backend environment using `be/.env.example`; see `be/README-auth.md`. For root Docker Compose, use the repository-root `.env` and rebuild/restart the backend with `docker compose up -d --build backend` (its startup command applies Alembic). For native Python, use `be/.env`, run `python -m alembic upgrade head`, then restart FastAPI.

Mailtrap Sandbox captures test mail in its sandbox inbox. Real recipient delivery requires Mailtrap live sending credentials and a verified sender.
