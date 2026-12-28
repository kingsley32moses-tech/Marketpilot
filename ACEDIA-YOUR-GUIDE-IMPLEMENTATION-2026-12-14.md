# Acedia — Your Acedia Guide

## What was implemented

- Added a first-login welcome experience with **Start exploring** and **Skip introduction** actions. Skipping never blocks access to the workspace.
- Added **Your Acedia Guide** to the persistent navigation for students, teachers, parents and school administrators.
- Added modular, role-specific tutorial content for the actual pages available to each role.
- Added guided walkthroughs that navigate to the real Acedia page, highlight the relevant navigation item/page heading/action control, and keep the real workspace available behind a non-blocking coachmark.
- Added practical examples, access instructions, role-aware permission explanations and frequently asked questions.
- Added a role-specific explanation of how the platform's features connect.
- Added feature completion tracking, restart, individual tutorial revisits and resume of the last unfinished tutorial step.
- Added responsive mobile styling and reduced-motion support.

## Role coverage

- **Student:** Study Materials, Study Room, Course Room, My Progress, School Community and Communication.
- **Teacher:** dashboard, academic/teaching workspaces, Study Materials management, Study Room, student progress, assignments/assessments, communication and School Community.
- **Parent:** dashboard, verified child connection, available academic information, progress/activity and school communication. The guide explicitly explains that parent access is limited to verified children and information shared by the school.
- **School administrator:** dashboard, school setup, teacher/student/parent account management, academic organisation, learning monitoring, community and school functions. The content explains that availability depends on the actual account and school configuration.

## Persistence and access control

- Added the additive `user_onboarding_progress` table, keyed to the existing user and school records.
- Stored completed feature IDs, first-introduction state, skip state, active feature and active step.
- Added authenticated `GET /api/onboarding/progress` and `PUT /api/onboarding/progress` endpoints.
- The API scopes reads and writes to the authenticated user, school and current role, and validates feature IDs against a server-side role allowlist.
- Existing authentication and school separation remain in place. No existing data is dropped or rewritten.

## Verification

- Regression suite: **93/93 passed**.
- Static source audit: **238 checks passed**.
- Role-workflow audit: **67 checks passed**.
- JSX/TSX parser: **13 files parsed, 0 syntax errors**.
- `node --check` passed for `server/src/index.js` and `server/src/db.js`.
- Build attempt: could not run because this working environment does not have the Vite executable installed (`vite: not found`). This is an environment limitation, not a confirmed application build failure.

## Important release note

This ZIP is based on the latest Acedia source archive available in the project files and includes the previous Tutor and messaging fixes. It has not been deployed to Render and has not been tested against a live production database or live role accounts in this session. Render deployment, production data and GitHub were not changed. Apply the ZIP to the intended source branch/deployment only after reviewing the diff and running the production build in the deployment environment.
