# Acedia Final Product Polish & Launch Readiness

This programme is the active product-quality plan for the existing Acedia application. It is not a rebuild and does not authorize a GitHub push or production deployment.

## Release principles
- Preserve the existing React, Node and PostgreSQL architecture.
- Preserve authentication, roles, school boundaries, independent-teacher workspace separation and existing records.
- Make every existing workflow dependable before expanding the feature set.
- Verify claims with repeatable tests; distinguish static checks from live integration and device testing.
- Keep the navy-blue-and-white Acedia identity consistent across roles and screen sizes.

## Workstreams
1. **Stabilisation and bug elimination:** reproduce and fix crashes; audit route/component wiring; test critical API and learning workflows.
2. **Design and organisation:** standardise navigation, page structure, responsive layouts, typography, forms, tables, empty/loading/error states.
3. **Production engineering:** review authorization, data boundaries, uploads, backups/restore, migrations, logging, monitoring and performance.
4. **Real-world QA:** run complete student, teacher, school-admin and independent-teacher journeys on representative desktop and mobile sizes.
5. **Launch preparation:** production build, release checklist, documentation, privacy/legal review, support process and controlled rollout.
6. **Post-launch operations:** monitor errors and performance, gather feedback and ship tested incremental updates.

## Initial correction in this programme
- Fixed the missing `goNext` page-advance handler in `client/src/StudyExperience.jsx`.
- The handler now advances within the document through the existing `savePage` path and preserves page-based Pomodoro breaks.
- Added a regression test ensuring the reader controls and 2X recall path have a defined page-advance function.

## Verification status for this correction
- Regression tests: 48 passed.
- Static source audit: 225 checks passed.
- Role-workflow static audit: 67 checks passed.
- Backend syntax check: passed.
- Production frontend build: not run; dependency installation timed out in this environment.
- Preflight: not passed in this environment because `DATABASE_URL` and a sufficiently long `JWT_SECRET` are not configured. This is an environment prerequisite, not a test of the live deployment.
- Live Render database, role-account and physical-device tests: not performed.

## Remaining launch gates
The programme is not complete until the production build succeeds, the live database and role workflows are verified, backups and restoration are tested, and the critical user journeys pass in production-like conditions.
