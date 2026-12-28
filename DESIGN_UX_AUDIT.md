# MarketPilot v1.5.0 — Design and customer experience audit

## Audit basis and scope

This audit was performed against the supplied `MarketPilot-v1.4.0-Autonomous-Marketing-Engine.zip` source, before the v1.5.0 changes. It covers the public landing page, authentication, the workspace shell and each route represented in `src/main.jsx`, plus the existing responsive CSS. It is a source-code and interaction-structure audit; it is not a claim that the deployed site was visually inspected in a browser.

## Existing application map

| Area / route | Existing implementation | Audit findings |
|---|---|---|
| Public homepage | `LandingPage` in `src/main.jsx` | Clear positioning and product preview, but capability story was compressed into generic feature cards; the product preview was illustrative, not live data; some footer contact/legal labels were plain text rather than working destinations. |
| Registration / login / reset | Supabase Auth flow in `App` | Existing single authentication path is retained. Email verification is controlled by Supabase project settings. No duplicate auth implementation was introduced. Labels and validation are present, but production redirect and email flows still require live configuration/testing. |
| Workspace shell / navigation | `WorkspaceApp` sidebar and topbar | Navigation is a single long list. On smaller screens it becomes a drawer; on narrow desktops the list needed a bounded scroll area. Notification icon previously showed a static “no alerts” toast. |
| Overview dashboard | `page === 'Overview'` | Uses real saved workspace records for sales, prospects and campaign drafts. It lacked a guided first-time setup and a clear first milestone. Metrics are not live ad-platform metrics. |
| My businesses | `page === 'My businesses'` | Useful business cards and creation flow; new users had to infer that they should add a business before creating a campaign. |
| Strategy Studio | `Strategy` component | Structured strategy form already exists. It is configuration, not an AI-generated strategy service. |
| Market research | `page === 'Market research'` | Prospect qualification checklist and saved-record counts. No external market-data feed or lead scraping is connected. |
| Campaign manager | `page === 'Campaign manager'` | Creates and tracks local campaign drafts. No social publishing, scheduling API or connected channel execution is present. |
| AI operations | `page === 'AI operations'` | Safety settings and disclosure exist. This is not a conversational AI CMO workspace. |
| Marketing engine | `page === 'Marketing engine'` | Queue, worker heartbeat, job history and engine controls exist from v1.4.0. Social publishing and outbound messaging remain blocked. |
| Customers / CRM | `page === 'Customers'` | Customer/prospect records and stage management exist in the workspace document. No connected inbox sync or automated contact workflow is active. |
| Unified inbox | `page === 'Unified inbox'` | Explicitly a handover/record view; no live inbox provider is connected. |
| Finance & revenue | `page === 'Finance & revenue'` | Records manually entered sales and status; it is not a bank feed or payment processor. |
| Analytics | `page === 'Analytics'` | Based on recorded workspace data. It must not be represented as live platform attribution or verified ad-spend analytics. |
| Growth intelligence | `page === 'Growth intelligence'` | Uses existing records and deterministic insights; not a connected competitor-intelligence or live market-research feed. |
| Content Studio | `page === 'Content studio'` | Saves content drafts. Publishing is not connected. |
| Team & subscription | `page === 'Team & subscription'` | Team invitations and subscription record visibility exist. Checkout, billing portal, verified payment webhooks and complete member administration are not active. |
| Settings & data | `page === 'Settings & data'` | Workspace profile, JSON backup/restore and integration status disclosures exist. Legal policy documents and account deletion flow were not present. |
| Mobile | CSS breakpoints at 1050/700/680px | Drawer navigation and responsive grids exist. Tables require horizontal scrolling. No device/browser visual QA could be performed in this source-only environment. |

## Cross-cutting design findings

1. `src/main.jsx` is a large, monolithic React module containing authentication, navigation, data access, pages and modals. This makes future page-specific testing and code ownership harder.
2. The visual language is a consistent navy/white/blue business interface, but the original landing page and dashboard use repeated rounded panels and card treatments. The v1.5 changes retain the established identity rather than performing a disruptive global redesign.
3. The dashboard had no explicit setup journey for a new workspace. Empty-state copy existed on individual routes but did not explain the first useful sequence.
4. The topbar notification button did not open a notification feed.
5. There was no searchable help area or clear in-product explanation of unavailable integrations and legal-document gaps.
6. The marketing site did not explain the distinction between planning, internal automation and external channel execution in enough detail.
7. The existing product has no dedicated AI CMO conversation/workspace component in this archive. A new fake chatbot or nonfunctional approval workflow would misrepresent the product, so this was recorded as an outstanding product gap rather than simulated.
8. No approved privacy policy, terms, subscription terms, support email, or verified support ticket integration was included in the source archive.

## Changes made in v1.5.0

- Added a short, skippable business onboarding panel to the Overview page. It saves business name, industry, products/services, audience and objective into the existing workspace document. It creates the first business record where needed and pre-fills the next campaign brief.
- Added a first-campaign milestone panel with a direct path to create a draft. The interface explicitly distinguishes a saved draft from a live campaign.
- Added an in-app Notifications page based on actual workspace activity and loaded automation events. Read state is stored in the existing workspace settings payload. It does not claim to send email or push notifications.
- Connected the topbar bell to the Notifications page and added a visible activity count.
- Added a searchable Help Center with instructions matching the actual workflows and limitations in this release.
- Added a Trust & Policies transparency page explaining workspace data, AI/automation boundaries, integrations, subscription state, and the missing legal approvals. It does not pretend to be legal advice or an approved privacy policy.
- Expanded the public homepage with specific AI/strategy, background engine, CRM, content, analytics and growth-intelligence sections, while retaining clear integration caveats and illustrative interface labels.
- Expanded the public customer journey to include review/approval and activity monitoring.
- Added accessible labels and expanded-state attributes to key navigation controls, stronger visible keyboard focus, reduced-motion support, improved form sizing, and mobile layouts for the new pages.
- Made the sidebar navigation independently scrollable so the larger route list does not push account controls off-screen.
- Added an explicit campaign modal disclosure that creating a campaign saves a draft and does not publish externally.

## Data and migration impact

- No SQL migration was added.
- No existing tables, RLS policies, authentication flows, workspace roles, subscription records, worker jobs or existing workspace fields were removed.
- New onboarding and notification-read values are additive properties inside the existing `workspace_documents.payload` JSON document (`settings.businessProfile` and `settings.notificationReadIds`).
- Older workspace documents continue to load through the existing `seed` merge. The application uses the existing version-checked `save_workspace_document` RPC to persist updates.

## Remaining product and launch blockers

- No dedicated conversational AI CMO workspace is present in the inspected source archive. AI recommendations and execution require their own verified service/API and review workflow.
- No Meta, Instagram, WhatsApp, TikTok, email or other publishing/inbox provider is connected. Campaign drafts cannot be published or messages sent.
- No real lead capture integration, live campaign metrics, ad spend feed or ROAS calculation is connected.
- Notification email/push delivery and user notification preferences are not implemented. The new page is an in-app activity view only.
- Subscription checkout, billing history, invoices, customer portal, upgrade/downgrade and cancellation automation are not active.
- Privacy policy, terms of service, subscription terms, retention/deletion procedures and verified support contact must be supplied and approved before commercial launch.
- The existing workspace document is a single JSONB payload per workspace; large-scale CRM querying, record-level audit trails and granular permissions need a future relational design.
- The app's monolithic component structure remains a maintainability and testability concern. It was not broadly refactored because the assignment requires preservation of existing behaviour.
- Performance work requiring live API traces, bundle profiling, pagination tests and production cache validation could not be responsibly completed without a working dependency install and deployed environment.

## Verification performed

- JSX syntax transpilation using the installed TypeScript JSX parser: passed.
- `node --check server/index.js`: passed.
- `node --check worker/index.js`: passed.
- `package.json` JSON parsing: passed.
- Static checks confirmed the new onboarding, Notifications, Help Center and Trust & Policies code paths exist.
- A full Vite production build, browser interaction tests, device screenshots, Supabase persistence/RLS tests and deployed integration tests were not completed in this environment. They must not be inferred from the static checks.
