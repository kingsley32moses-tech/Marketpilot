# Acedia — Consolidated Release Candidate Report

Date: 12 December 2026

## Delivery scope

This package consolidates the previously reviewed Acedia source and adds a final hardening pass. It preserves the existing React client, Node/Express API, PostgreSQL schema/migration approach, account roles, workspace separation and existing learning/community areas. No production database was accessed or modified.

## Changes implemented in this pass

1. **Study Room 2X pause/resume:** the full-screen recall overlay now has its own Pause timer / Resume timer control. Pausing the session stops the recall countdown; resuming restarts it. Timeout processing is gated on the session being active so a paused recall cannot expire in the background. The control is styled for narrow mobile screens.
2. **Production startup preflight:** `scripts/preflight.mjs` now checks the Node.js minimum, PostgreSQL URL shape, JWT secret length, exact HTTPS `CLIENT_ORIGIN` values, and that the production `UPLOAD_DIR` exists as a writable directory. It never prints credentials.
3. **Render startup gate:** `render.yaml` runs `npm run preflight` before `npm start`, preventing startup with missing CORS origin or unusable upload storage configuration.
4. **Regression coverage:** added `scripts/study-pause.test.mjs` and `scripts/preflight.test.mjs`; wired both into `npm run test:regressions`.

## Verified automated checks

- Regression and focused tests: **54 passed, 0 failed**.
- Static source audit: **225 checks passed**.
- Role-workflow source audit: **67 checks passed**.
- Backend and script JavaScript syntax checks: **passed**.
- ZIP integrity: verified after packaging.

The source and role audits are static checks. They are not end-to-end, penetration, accessibility or production integration tests.

## Not verified / external blockers

- **Frontend production build:** not verified. Dependency installation was attempted but timed out in this environment; no successful Vite build is claimed.
- **Production database:** not connected. `DATABASE_URL` is not available in this environment.
- **Production secrets:** not available. `JWT_SECRET` must be set privately in Render and must be at least 32 characters.
- **Live account journeys:** student, teacher, parent, school-admin and independent-teacher flows still need staging/live test accounts and a real database.
- **Real devices and browsers:** physical Android, tablet and desktop browser checks remain outstanding.
- **Uploads and recovery:** actual persistent upload write/read, backup and restore drills remain outstanding.
- **Third-party integrations:** payment callbacks, email/notifications and external study integrations need provider sandbox/live verification where enabled.
- **Operations and compliance:** privacy/terms review, monitoring/alerts, support process, rollback and controlled rollout remain to be completed.

## Render configuration required before startup

Set `CLIENT_ORIGIN` to the exact public HTTPS frontend origin (no path or trailing slash). Keep `UPLOAD_DIR=/var/data/uploads` and confirm the Render persistent disk is mounted at `/var/data/uploads`. Set `DATABASE_URL` through the Render database connection and set a unique strong `JWT_SECRET` in Render's secret environment settings. Never commit or paste production secrets into source files or chat.

## Deployment status

No GitHub push, Render deployment, production database mutation or secret change was performed. This is a consolidated **release candidate**, not a claim of production launch approval. Complete the external checks above before opening the service to real users.
