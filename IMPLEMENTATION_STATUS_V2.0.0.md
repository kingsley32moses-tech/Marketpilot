# MarketPilot v2.0.0 — multi-platform social integration development status

## Existing project preserved

This update continues the supplied React 18/Vite, Express and Supabase project. It retains the existing application modules, workspace authentication and RLS model, Facebook Messenger adapter, worker, and migrations 002–009. No replacement application or database reset was created.

## Implemented in this development stage

### Existing Facebook Messenger
- Preserved `server/facebook.js`, its Meta Page OAuth, Page selection, signed webhook, inbox synchronization, send endpoint and handover controls.
- Kept Facebook Page-only semantics; personal Facebook profiles are not connected.

### WhatsApp Cloud API
- Added a native webhook receiver with Meta `X-Hub-Signature-256` HMAC verification against the exact raw request body.
- Added Meta webhook challenge verification.
- Added workspace routing by the authorized WhatsApp Phone Number ID.
- Added inbound text-message synchronization into the existing `mp_prospects`, `mp_conversations` and `mp_messages` tables.
- Added duplicate-event protection and server-side webhook event audit.
- Added outbound text replies through the official WhatsApp Cloud API.
- Enforced the 24-hour free-form service window and the existing workspace consent/opt-out gate.
- Phone-number credential verification remains `authorized_unverified` until a signed inbound message is received.

### Telegram Bot API
- Added bot token verification through `getMe`.
- Added HTTPS webhook registration using Telegram `setWebhook` and a per-workspace secret token.
- Added secret-token validation on inbound webhook requests.
- Added inbound text-message synchronization and outbound `sendMessage` replies.
- Added duplicate-event protection and workspace consent/opt-out checks.
- A bot is not marked fully verified until a valid signed webhook update arrives.

### Unified Inbox and Acquisition Network
- Added the missing `server/native-messaging.js` module already imported by the supplied server entry point; without this file, the server import could not resolve.
- Connected the existing WhatsApp/Telegram inbox component to authenticated inbox, reply and conversation-update endpoints.
- Added customer notes and conversation status persistence.
- Improved Acquisition Network capability, permission, setup-instruction, account identity and last-sync reporting.
- Credential entry is enabled only for providers with implemented credential adapters. Other providers remain informational catalogue entries and cannot be falsely activated.
- YouTube is explicitly scoped to comments/replies if implemented later, not private DMs. Threads is not presented as a private-message channel.

### Database
- Added additive migration `database/migrations/010_native_messaging_webhooks.sql`.
- Adds conversation notes, assignment/read metadata, platform permission records, webhook event audit, sync history and integration logs.
- Adds server-only OAuth state storage and expands the provider metadata constraint.
- Preserves existing inbox tables and workspace membership isolation. Webhook event records are service-role only.

## Platforms not implemented as live integrations

Instagram, TikTok, X, YouTube, LinkedIn, Reddit, Pinterest, Snapchat and Threads remain catalogue-only. Their official APIs, app approval, scopes and product-specific limitations must be implemented and tested before they can be described as connected. No private-message capability is claimed for YouTube or Threads.

## Verification performed

- `npm run check`: passed; Node syntax checks include the new adapter.
- `npm test`: 12 tests passed.
- Live Supabase migration execution: not performed.
- Live Meta/WhatsApp/Telegram authorization and webhook delivery: not performed.
- Production Vite build: not verified because dependencies were not available and dependency installation did not complete in this environment.
- Browser UI, external provider send/receive, RLS under real workspace accounts and Facebook regression acceptance: not verified against live services.

## Required deployment configuration

1. Back up Supabase and apply migrations in the project's documented order, including `010_native_messaging_webhooks.sql` after 009.
2. Keep the existing `MARKETPILOT_CREDENTIAL_KEY` unchanged. Rotating it without re-encrypting saved credentials makes existing secrets unreadable.
3. Configure server-only `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`, `MARKETPILOT_CREDENTIAL_KEY`, and `META_APP_SECRET`.
4. For WhatsApp, set `WHATSAPP_WEBHOOK_VERIFY_TOKEN` and configure the Meta callback `https://YOUR-DOMAIN/api/native/webhooks/whatsapp`, subscribe to `messages`, and complete the required Meta app review.
5. For Telegram, set `PUBLIC_API_URL` to the public HTTPS API origin and save a bot token plus a strong webhook secret in Acquisition Network.
6. Keep all service-role keys, provider tokens and encryption keys out of `VITE_*` variables and browser code.

## Remaining release gates

A successful frontend production build, live migration test, authenticated workspace/role acceptance tests, provider webhook/send/receive tests, and Facebook regression test remain required before production release. This package does not claim those external checks have been completed.

## AI Operations Command Center enhancement
- Replaced the former AI Operations settings placeholder with a workspace-scoped monitoring center.
- Displays provider connection state, account identifiers, conversation/message counts and unsupported catalogue-only platforms.
- Adds a 15-second refresh loop for channel connections, conversations, message records, discovery runs, operator activity, automation jobs/events and AI CMO chat history.
- Adds searchable activity feed, platform-by-platform view, read-only conversation transcript monitor, AI CMO transcript inspection and discovery query history.
- Provides a direct handoff to Unified Inbox for replies and human takeover; the monitor itself does not send messages or change provider state.
- Explicitly distinguishes recorded searches and actions from unlogged activity; it does not expose private model reasoning.

## Functional safety pass — 25 December 2026

### Fixed in this update

- Prospect consent changes now require a contributor-capable workspace role; analysts cannot change consent.
- Recording an opt-in now requires specific evidence describing when/how the customer explicitly agreed. A public business listing or a generic operator assertion is not accepted as consent evidence.
- Consent channel values are validated against the supported channel set.
- Consent-history insert and prospect-status update errors are surfaced instead of silently reporting success.
- Consent changes are added to the operator activity log.
- The Acquisition Network UI now asks the operator for opt-in evidence and no longer fabricates a generic statement that consent was reviewed.

### Validation performed

- `npm test`: 15 tests passed, 0 failed (including the new consent permission/evidence regression test).
- `npm run check`: Express server, integration adapters and worker syntax checks passed.
- TypeScript JSX transpilation diagnostics for `src/main.jsx`: 0.
- Full Vite production build: not verified; dependency installation timed out and Vite is not installed in this environment.
- Live Supabase migration/RLS, provider send/receive, email delivery, and Render deployment: not verified because no project credentials or live service access were available.

### Remaining completion requirements

This is a functional hardening increment, not a claim that every module is production-complete. The outstanding work documented in the automation and business-growth audits remains: billing and verified entitlements, additional official channel adapters, social publishing, workflow branching/actions, advanced CRM and content workflows, expense management, complete analytics, team administration, notification delivery, and production browser acceptance testing. External services must be configured and tested with the account owner before they can be marked live.

## Workspace navigation refresh

- Reorganized the authenticated sidebar into task-oriented groups: Home, Plan & Build, Execute, Customer Experience, Measure & Grow, and Workspace Admin.
- Added collapsible groups so the operator can focus on the current task while keeping every existing destination available.
- Kept all existing page identifiers, route switching, workspace selection, mobile drawer behavior, and the AI Image Studio handoff intact.
- Added active-page indication and accessible expanded/current-page states.
- Validation after this change: 15 automated tests passed; server/worker syntax checks passed; JSX transpilation reported zero diagnostics. Production Vite build and live browser/device QA remain unverified.

## Visual system refresh — Meridian ERP reference
- Recalibrated the authenticated workspace styling to the supplied reference: deep navy operational sidebar, compact grouped navigation, white utility header, pale neutral workspace canvas, and restrained blue accents.
- Tightened sidebar density, typography, KPI cards, panels, tables, form controls and button radii to create a calmer ERP-style interface.
- Preserved the existing MarketPilot page structure, navigation groups, data flows, and responsive mobile drawer. This is a visual styling pass; it does not represent new external integrations or alter backend capabilities.
- Validation after styling: `npm test` (15/15 passing), `npm run check` (server and worker syntax checks passing), JSX transpilation (0 diagnostics). A Vite production build and browser-based visual QA were not run in this environment.

## Meridian ERP visual system — whole-product rollout
- Extended the supplied Meridian ERP visual language beyond the workspace shell to the shared components and every major feature surface: forms, tables, filters, strategy and research panels, integrations, CRM/inbox, AI CMO, workflow builder, AI Operations, notifications, settings, modals, empty states, and responsive layouts.
- Applied the same restrained navy/blue/white/light-grey system to the public landing page and authentication screens so the product feels coherent from sign-in through daily workspace use.
- Standardised compact typography, low-radius surfaces, subtle borders, focus states, table hover states, button treatments, and mobile breakpoints.
- No feature logic, database schema, provider credentials, or integration behavior was intentionally changed in this styling pass.
- Validation: `npm test` passed (15/15); `npm run check` passed; JSX transpilation reported zero diagnostics. `npm run build` could not run because Vite is not installed in this environment (`vite: not found`); a browser visual QA pass remains outstanding.


## Sales desk usability enhancement — 27 December 2026
- Added a dedicated Sales desk navigation page using the existing workspace CRM records; no parallel CRM or database migration was introduced.
- Added optional per-prospect next-action text and date fields to the existing customer record editor. Older records remain compatible because these fields are optional.
- Sales desk groups active prospects into due/overdue, upcoming and unscheduled actions and shows counts for active prospects and action planning.
- Added clear permission-aware messaging: the page organizes work and reminders but does not automatically contact prospects.
- No customer records are migrated, deleted or rewritten. New fields are saved through the existing workspace document persistence.
- Validation: `npm test` and `npm run check` pass. Full Vite production build and live Supabase/browser testing remain unverified in this environment.
