# Acedia Group Chat Upgrade — 13 December 2026

## Scope
Targeted improvements to the existing Study Groups chat in the supplied Acedia Study Notebook Upgrade source project. Existing group posts, comments, members, meetings, direct messages and school identity are retained.

## Changes
- Added contextual message replies using an additive nullable `reply_to_message_id` self-reference. Deleting a replied-to message clears the reference rather than deleting the reply.
- Added additive `study_group_message_reactions` storage with three supported reactions: helpful, like and celebrate.
- Message reads now include reply context, per-reaction counts and the signed-in member's own reactions.
- Reply creation verifies that the referenced message belongs to the same group.
- Reaction changes verify the signed-in user is still a member of the same-school group.
- Added conversation search and message-type filters.
- Replaced browser-prompt message editing with inline editing.
- Added contextual reply preview in the composer, automatic scroll-to-latest, and a slower five-second polling interval with cleanup on group change/unmount.
- Added responsive navy/blue-compatible chat styling and bumped the service-worker cache version.

## Files changed
- `client/src/main.jsx`
- `client/src/style.css`
- `client/public/service-worker.js`
- `server/src/index.js`
- `server/src/db.js`
- `scripts/groups-community.test.mjs`
- `scripts/source-audit.mjs`
- `CHANGELOG.md`

## Verification
- Backend JavaScript syntax: passed (`node --check server/src/index.js`).
- Database initializer JavaScript syntax: passed (`node --check server/src/db.js`).
- Frontend JSX/JavaScript parse: passed using TypeScript transpilation diagnostics (0 diagnostics for `client/src/main.jsx`).
- Existing and focused automated tests: 79 passed, 0 failed.
- Source audit: 238 checks passed.
- Role-workflow source audit: 67 checks passed.
- Live PostgreSQL migration, real account permission workflows, browser interaction and Android device testing were not available in this environment.
- Production Vite build was not run because client dependencies are not installed in this working environment.

## Safety
No existing messages or group records were deleted. The database changes are additive. No deployment, Git push or production database change was performed.
