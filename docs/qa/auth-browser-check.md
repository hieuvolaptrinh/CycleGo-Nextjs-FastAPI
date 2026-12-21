# Local authentication browser verification

Verified against the actual Next.js server at http://localhost:3333 and FastAPI at http://127.0.0.1:8888 using Playwright with installed Microsoft Edge in headless mode. API responses were not mocked. Synthetic account data was used; no passwords or bearer tokens are included here.

## Defect found and fixed

Submitting the sign-in form initially produced net::ERR_CONNECTION_REFUSED for http://127.0.0.1:8888/api/v1/auth/sign-in. The root Docker Compose exposed the API only inside Docker/proxy networks.

Added docker-compose.local.yml with 127.0.0.1:8888:1888 for the backend and recreated the backend with the latest code/migrations. Existing PostgreSQL volumes were preserved. Use this command from the repository root when starting locally:

```powershell
docker compose --env-file be/.env -f docker-compose.yml -f docker-compose.local.yml up -d --build
```

## Observed results

| Case | Result |
| --- | --- |
| Sign up with a new synthetic email through the UI | PASS: API 201; navigates to /account; profile visible |
| Reload after successful authentication | PASS: profile persists |
| Sign in with incorrect password | PASS: API 403; Vietnamese error visible |
| Sign in with correct credentials | PASS: API 200; navigates to account |
| Sign up using the same email | PASS: API 400; duplicate-email message visible |
| Sign out using the UI | PASS: API 200 |
| Reuse the revoked token against /auth/me | PASS: API 403 |
| Navigate between account pages, sign out, browser Back, then reload | PASS: account requires sign-in; previous profile not displayed |
| Sign in with next=/account/addresses | PASS: returns to the requested page |
| Authenticated request to /auth/me | PASS: API 200 |
| Customer request to /auth/admin/me | PASS: API 403 |
| Click header account link | PASS: navigates to /sign-in |
| Show/hide password | PASS: input type toggles |
| Social button and password-toggle cursors | PASS: computed cursor is pointer |
| Desktop layout | Inspected at 1366 x 900; hero image successfully decodes |
| Mobile sign-in/sign-up | PASS: no horizontal overflow at 390 x 844 |

Initial E2E execution reported no pageerror events. A subsequent capture briefly observed a React hydration attribute warning in the running development server; three subsequent clean page loads did not reproduce it. No speculative UI change was made for that warning.

Google/Facebook authentication with real provider accounts was not tested in this verification. It still depends on provider app credentials, callback registration and a deployed/public callback where required.

Temporary Playwright installation, scripts and screenshots are outside the repository at C:/Users/LOQ/AppData/Local/Temp/cyclego-auth-browser/. The verification created a synthetic local test account.
