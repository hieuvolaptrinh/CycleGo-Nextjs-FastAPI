# Main merge and verified profile email changes

Merged target: `origin/main` at `a99902d` into `feat/auth-local-google-facebook` (starting at `8f80ecc`).

## Conflict resolution and compatibility

- Combined the conflicting `UserRepository` imports: kept auth/session checks from the feature branch and duplicate-email rollback handling from main.
- Kept main's profile/address, checkout and order-history implementation, alongside signup verification and password recovery.
- Added Alembic merge revision `b624de91af03` for `a317b6c902ef` and `fa06b1c2d3e4`, then revision `c735e0b2a419` for pending profile-email codes. There is one migration head.
- Updated main's HTTP fixtures and TK06/TK07 acceptance-script signup helpers to verify test-account emails before expecting a session.
- Per user confirmation, changing a profile email now sends an OTP to the proposed address and keeps the current email until confirmation. The UI supports resend, editing the proposed address and resuming after reload. Name/phone changes retain their normal behavior.
- Confirmation rechecks email availability, invalidates codes sent to the old mailbox and preserves provider identity and authenticated sessions. Candidate address, user ID and purpose are bound to the code.

## Verification

- 55 backend regression tests passed for email auth, local auth, OAuth, checkout, order history, SMTP transport and container wiring.
- 44 profile/address tests passed, including 7 new email-change cases. Two additional focused cases passed for the hourly send cap and concurrent claims of the same local email: 101 scoped backend tests total.
- 20 frontend unit tests passed. TypeScript, ESLint and production Next.js build passed. Standalone acceptance scripts passed Node syntax checks; their updated verification helper passed against the isolated API with SMTP captured in a test outbox. Their full evidence-generation runs were not repeated.
- Alembic upgrade from the auth branch preserved existing unverified accounts; a fresh main-only migration database upgraded successfully to the combined head, backfilled existing accounts and retained address fields. Pending-email migration downgrade/re-upgrade passed.
- Edge headless exercised registration, wrong/correct verification codes, password reset, rejection of old credentials/sessions, and profile email change. It checked that the old address remained displayed while pending, a wrong code was rejected, reload resumed the request, and confirmation persisted the new address and allowed login only through the new local email. Mobile 390px had no horizontal overflow; no browser JavaScript errors were reported.
- Git conflict-marker and whitespace checks passed.

All backend tests used dedicated local test databases/schemas. Browser checks used an isolated API on port 18889 and mocked SMTP. Real Mailtrap delivery and application database migrations/deployment were outside this merge verification. The application `.env` was kept out of Git. Browser scripts/screenshots are under `C:/Users/LOQ/AppData/Local/Temp/cyclego-email-flow/`.
