# Acedia Group Chat and Mobile Conversation Refinement — 2026-12-13

## Changes
- Group chat now uses a bounded conversation viewport with its own vertical scrolling, keeping the newest messages and composer accessible without requiring the user to scroll the entire workspace page.
- New group messages and chat-tab entry scroll the message viewport itself to the latest message rather than calling `scrollIntoView` on a page-level element.
- Direct-message threads now use a bounded, internally scrolling message area on desktop and mobile.
- Direct-message threads refresh while open and preserve a user's reading position when they have scrolled away from the bottom; when already near the bottom, new messages remain visible.
- Direct-message history now fetches the newest 100 messages and returns them in chronological order, rather than returning the oldest 200 messages.
- Study-group cards use a consistent full-height layout so their action controls align more predictably.

## Preservation
- No database migration or destructive data operation was introduced.
- Existing school-scoped messaging authorization and group-membership checks remain in place.
- Existing React/Vite and Express architecture is retained.

## Verification limitations
- Static syntax and existing automated tests are run for this package.
- A production frontend build and live PostgreSQL integration cannot be claimed without installed dependencies and a configured database.
