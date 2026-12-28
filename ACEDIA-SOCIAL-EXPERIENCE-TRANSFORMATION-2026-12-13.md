# Acedia Social Experience Transformation — 13 December 2026

## Source base
Built on the existing Acedia Group Chat Upgrade release candidate. Existing React/Vite, Express and PostgreSQL architecture, account roles, school-scoped community APIs, connection model, group posts, direct messages and moderation flows were retained.

## Implemented
- Reworked Discover's first-screen message from a generic discovery/search landing into an Acedia Community entry point.
- Added a prominent, compact conversation composer entry point so students can participate without scrolling past a large search panel.
- Shortened the mobile search prompt and tightened the Discover hero, navigation, search, suggestion chips, filters and section spacing.
- Converted the four connection destinations into a compact four-column mobile navigation while retaining the existing desktop layout and destination behavior.
- Added a direct Message action for accepted non-family connections, using the existing permitted message-thread workflow. Family relationships remain separate and do not unlock messaging through this action.
- Fixed group chat retrieval so it returns the newest 100 messages in chronological display order instead of the oldest 300 messages. This prevents active groups from appearing frozen at the beginning of their history.
- Preserved all existing group posts, comments, reactions, memberships, direct-message routes and school scoping. No destructive database changes or migrations were introduced.

## Screenshot-specific corrections
- Reduced the tall hero and duplicate visual emphasis.
- Reduced the dark connection navigation panel's height on phones.
- Prevented the search input from being forced into an awkward truncated prompt by using a shorter placeholder and a responsive grid.
- Reduced vertical whitespace so the community composer and actual discussions are reached sooner.
- Kept Acedia's navy, white and blue visual identity.

## Verification
- `node --check server/src/index.js`: passed.
- `node --check server/src/db.js`: passed.
- Source audit: 238 checks passed.
- Role-workflow source audit: 67 checks passed.
- Focused group/community and product-experience tests: passed after adding regression coverage.
- Full frontend production build: not run; client dependencies are not installed in this environment.
- Preflight correctly reported missing DATABASE_URL and JWT_SECRET; live database integration and account workflows were not run.
- No deployment, GitHub push or production database changes were made.
