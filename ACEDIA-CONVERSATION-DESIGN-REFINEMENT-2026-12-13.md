# Acedia Conversation Design Refinement — 2026-12-13

## Scope
Refined the existing Group Chat and direct Messages interfaces in the supplied Acedia source. No new messaging backend, database migration, role model, or deployment configuration was introduced.

## Group Chat
- Reduced duplicate/oversized workspace heading treatment.
- Refined group identity header, tabs, search/filter row, message surfaces, spacing, and composer.
- Kept the message history in a dedicated scroll container with the composer visible.
- Changed auto-scroll so polling does not force a reader back to the bottom after they scroll upward; entering the Chat tab resets the view to the latest messages.
- Improved narrow-screen sizing and tab distribution.

## Direct Messages
- Refined contact list, active contact identity, message bubbles, and composer.
- On mobile, selecting a contact opens a focused full-height conversation instead of leaving the contact list stacked above it.
- Added a mobile-only return-to-conversations control.

## Preservation
- Existing API calls, message data, permissions, school identity, and navy/white visual language retained.
- No database migration or production data changes.

## Verification limits
- ZIP archive integrity checked after packaging.
- Frontend production build not run because client dependencies are not installed in this environment.
- No live database, multi-user messaging, or physical Android browser test was available; those remain required before deployment.
