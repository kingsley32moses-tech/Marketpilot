# Platform Owner Sidebar Organisation — 22 December 2026

## Purpose
Reorganise the existing platform-owner console into a clear, persistent navigation structure without replacing existing workflows or APIs.

## Sidebar groups
- Overview: Dashboard overview
- People & access: All user accounts; Schools & workspaces
- Revenue: Payment approvals; Subscriptions; Platform finance
- Business: School commerce; Affiliates
- Account: Profile & security

## Behaviour
- Desktop: persistent left sidebar with grouped navigation and active-section state.
- Mobile/tablet: compact horizontally scrollable sticky navigation to preserve screen space.
- Account and school links open the existing tabs in the People, schools & payments control centre.
- Payment approvals opens the existing payment queue; subscription, finance, commerce and affiliate items scroll to their existing sections.
- Profile & security opens the existing owner profile panel.
- The owner dashboard heading now describes the broader platform administration role.

## Verification
- 10 focused tests passed across owner entry, owner directory/payment safeguards and sidebar navigation.
- Backend syntax check passed.
- Frontend JSX transpilation passed using the installed TypeScript compiler.
- Full Vite production build not run; the source environment does not have the frontend build dependency installed.
- No production deployment or database change was performed.
