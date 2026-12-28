# Acedia — Mobile Community Repair and Repeatable Sign-in Tour

## Source base
Applied to the latest `Acedia-Owner-Profile-Security-2026-12-16.zip` source package. Existing application architecture, authentication, database schema and account records are retained. This update does not require a destructive database migration.

## Changes

### Repeatable sign-in feature tour
- Replaced the one-time welcome prompt with a six-slide feature tour shown after each authenticated session is restored or a user signs in.
- The tour appears over the actual workspace and introduces Discover, School Community, Groups, Group Chat, posting/sharing, Study Room, Courses, Learning Materials and My Progress.
- Includes animated slide transitions, progress indicator, slide dots, next/back controls and touch gestures.
- Users can close the tour; it can be reopened later from the existing Your Acedia Guide navigation item.
- If the onboarding-progress endpoint is temporarily unavailable, the introduction still appears rather than silently disappearing.

### Discover Schools resilience
- Changed the discovery endpoint from `Promise.all` to `Promise.allSettled` so a failing category query does not fail the entire discovery response.
- Successful categories remain visible while failed category names are returned to the client.
- Failed SQL category names and error messages are logged to the server log for diagnosis. This makes the original database issue traceable in Render logs after deployment; the live database error has not been reproduced in this offline source workspace.
- Client displays a partial-results warning instead of reporting that the entire request failed.

### Group Chat mobile layout
- Changed the four group-workspace tabs to a readable two-column grid on narrow screens.
- Removed the fixed-height/hidden-overflow mobile chat panel so the message composer and resource fields remain reachable in the normal page scroll.
- Stacked resource title and resource URL fields on mobile and increased usable touch target sizes.

### Public sign-in header and Groups hero
- Prevented the Acedia wordmark from wrapping into multiple lines on narrow screens.
- Kept the sign-in call-to-action visible while moving secondary navigation links out of the narrow mobile header.
- Reinforced the dark Groups hero background and high-contrast text on mobile.

## Verification
- Server JavaScript syntax check: passed.
- Client JSX/TSX parser check using the installed TypeScript parser: passed.
- Static source audit: 238 checks passed.
- Role-workflow audit: 67 checks passed.
- Regression suite: 128 tests passed.
- Production Vite build: not completed. Vite dependencies were not present in the workspace and package installation timed out. Run `npm install` and `npm run build` in the project environment before deployment.

## Deployment and production notes
- No Render deployment was performed.
- No production database or account data was changed.
- After deploying, check Render server logs for `[discover] partial category failure` to identify and repair the exact underlying database query if any category still fails.
