# Acedia product experience redesign — 12 December 2026

## What changed in this consolidated release candidate

### Public website and first impression
- Rewrote the homepage hero and key section headings to explain the actual school work Acedia supports instead of relying on broad motivational SaaS slogans.
- Replaced the role-preview fake dashboard skeleton with role-specific capability lists for students, teachers, school leaders and parents.
- Removed hard-coded sample activity counts from the public dashboard illustration. The remaining preview is explicitly labelled illustrative and uses capability descriptions rather than invented activity totals.
- Replaced repeated generic capability-card links with clearer action labels.
- Reduced ornamental hero effects, gradients, floating shapes and excessive visual treatment while preserving Acedia's navy, white and blue identity.

### Signed-in workspaces
- Added an authoritative product-system stylesheet loaded after the existing feature and compatibility styles. It standardises colour tokens, typography, surfaces, borders, buttons, focus states and responsive behaviour.
- Reduced decorative dashboard chrome and removed the decorative sidebar help card, giving role navigation and real workspace information more room.
- Made role navigation sections collapsible, with core sections open by default and secondary sections tucked away; navigating to a page automatically expands its section.
- Made dashboard welcome copy and its primary action role-specific: students open Study Room, parents open Parent Portal, teachers review assignments, and administrators open School Management.
- Refined sidebar, topbar, dashboard cards, form controls and page headings into a consistent restrained interface.
- Applied consistent surface and control styling to Study Room, Course Room and academic workspaces without replacing their existing task-specific layouts.

### Navigation and usability corrections
- Corrected the workspace search label and placeholder so they describe its actual destination (Discover Schools and community search), while retaining the existing query handoff.
- Removed a duplicate profile-menu action that sent users to the same Settings page; the second action now opens Notifications.
- Added clearer keyboard focus visibility, mobile layout rules and reduced-motion safeguards.
- Advanced the service-worker cache version to v10 so deployed clients invalidate prior static asset caches.

## Preservation
- Existing React, Node and PostgreSQL architecture retained.
- Existing roles, school boundaries, independent-teacher workspace separation, authentication, permissions, records and database relationships retained.
- No records or tables were deleted. No GitHub push or Render deployment was performed.

## Verification
- Regression and product-experience tests: 62 passed, 0 failed.
- Source audit: 225 passed.
- Role workflow audit: 67 passed.
- All 12 client JSX files parsed with TypeScript's JSX parser with 0 syntax diagnostics.
- All 4 server JavaScript source files passed `node --check`.
- ZIP integrity checked after packaging.

## Verification limits
- A production frontend build could not be completed because dependency installation timed out and the required Vite packages were not available locally. An offline install also confirmed that the npm cache did not contain the required dependencies.
- No live Render database, production secrets, authenticated customer accounts, physical mobile device, payment provider or live file storage were available. Those checks remain deployment/operations checks, not claims made by this source review.
- The CSS history still contains legacy compatibility stylesheets. The new product system is the final authoritative layer, but a destructive one-file CSS merge was deliberately avoided because it could break existing feature layouts.
