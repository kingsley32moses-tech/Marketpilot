# Acedia Groups 2.0 & School Community Upgrade — 10 December 2026

## Scope

This is a targeted extension of the existing Acedia group and school-community architecture. Existing school-scoped groups, membership relationships, school community posts, school events, messaging permissions and role navigation are retained. Groups remain school-scoped; this update does not expose them across schools or to independent teacher workspaces.

## Groups workspace

- Added a group Members tab alongside existing Posts, Chat and Meetings areas.
- Added an authenticated group-members endpoint. It requires current membership, constrains the group to the signed-in school, joins member accounts to the same school, and returns only basic identity/role/avatar metadata.
- Added Helpful reactions and threaded comment/reply UI to group posts using the existing post reaction and comment APIs. Existing APIs enforce group membership before interactions.
- Added author-only edit and delete actions for group chat messages. Both endpoints require current group membership and match the message author to the signed-in user; message lookup is constrained through the group and school.
- Added an additive `updated_at` column to `study_group_messages` so edited messages can be identified without replacing existing message rows.
- Fixed missing React state declarations for the existing group post composer image, image name, category and background controls.

## School Community

- Replaced the static Members placeholder with a searchable directory of contacts returned by the existing `/community/contacts` endpoint.
- Directory visibility follows the API's existing role-based contact policy; it does not widen who a student, parent or teacher may contact.
- Added direct navigation into the existing Messages workspace for permitted contacts.
- Improved responsive presentation for member cards, group member cards, post interactions and reply threads.

## Data and permissions

- Database change is additive only: `ALTER TABLE study_group_messages ADD COLUMN IF NOT EXISTS updated_at ...`.
- No tables, posts, messages, users, groups or memberships are deleted or rewritten.
- Group membership and school ownership are verified server-side for the new member directory and message mutation endpoints.
- Existing school community and direct-message authorization rules remain authoritative.
- Static asset cache advanced to `acedia-static-v9`.

## Verification

- `node --check server/src/index.js` — passed.
- `node --check server/src/db.js` — passed.
- TypeScript JSX transpilation of `client/src/main.jsx` — passed.
- Regression tests — 46 passed, 0 failed.
- Static source audit — 225 checks passed.
- Role-workflow source audit — 67 checks passed.
- Vite production build — not run successfully because Vite dependencies are not installed (`vite: not found`).
- Live PostgreSQL migration, real account permission tests and deployed Render behavior — not tested in this environment.

## Deployment

Deploy the source normally. The existing database initializer applies the additive `updated_at` migration at startup. Confirm successful database initialization in Render logs before testing group message edits. No manual SQL or data migration is required. Keep current environment variables and do not expose independent teacher workspaces to school community routes.
