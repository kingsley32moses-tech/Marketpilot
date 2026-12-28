# Acedia owner profile and security update — 16 December 2026

## Delivered in source
- Added an additive PostgreSQL `platform_owner_account` table with a bcrypt password hash and session version.
- Platform-owner login bootstraps the persistent owner record once from `PLATFORM_ADMIN_EMAIL` and `PLATFORM_ADMIN_PASSWORD_HASH`; subsequent restarts do not overwrite owner changes.
- Added authenticated owner account read/update endpoints.
- Added the owner dashboard **Profile & Security** panel to update the sign-in email and/or password.
- Every change requires the current password. New passwords must be at least 12 characters and must match confirmation.
- Credential changes increment the owner session version, invalidating other active owner sessions while issuing a fresh token to the current browser.
- Owner tokens are checked against the live database record on every authenticated request.

## Important deployment notes
1. Set `PLATFORM_ADMIN_EMAIL` and `PLATFORM_ADMIN_PASSWORD_HASH` in Render for the first owner login if no persistent owner record exists yet. Generate the hash locally with the bcrypt command in `README.md`; never put a plain password in source or this ZIP.
2. If the database already has an owner record from an earlier deployment of this feature, use the current owner login and change it in **Profile & Security**. Environment values do not overwrite an existing owner record.
3. Deploy the source and allow the additive database migration to run before using the new panel.
4. No live Render settings, production database, or production credentials were changed from this workspace.

## Verification
- `node --check` passed for `server/src/index.js`, `server/src/auth.js`, and `server/src/db.js`.
- `npm run test:regressions`: 126 tests passed.
- `npm run audit`: passed (source audit 238 checks and role-workflow audit 67 checks).
- `npm run preflight` could not pass because this workspace has no production `DATABASE_URL` or `JWT_SECRET`; provider credentials are also not configured here.
- `npm run build` could not run because Vite dependencies are not installed in this workspace. Install the repository dependencies and run the build before deployment.
- Live database migration, browser-based UI verification, and Render deployment were not performed.
