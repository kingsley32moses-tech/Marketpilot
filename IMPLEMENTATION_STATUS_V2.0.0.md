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


## External Tools & Execution Centre (added)

- Added workspace-scoped external tool connectors with server-side AES-256-GCM credential storage.
- Added a persistent external task queue, worker submission, asynchronous status polling, signed HMAC callbacks, output collection, execution events, retry and revision flow.
- Added deliverable review and administrator approval, plus a 30-day customer delivery page/link.
- Added the `External tools` workspace screen, capability-based tool matching, provider setup instructions and the provider contract in `EXTERNAL_TOOLS_EXECUTION.md`.
- Requires database migration `011_external_tools_execution_hub.sql`, `MARKETPILOT_CREDENTIAL_KEY` and `PUBLIC_API_URL` on web and worker services, and the separate worker to be running.
- Generic API connector compatibility is not universal. OAuth-only, browser-only, proprietary or binary-upload providers need a dedicated adapter or a small bridge service implementing the documented contract. Returned assets are linked from their provider; this release does not copy their bytes into MarketPilot object storage.

## Landing page and authentication visual refresh

- Rebuilt the first landing-page fold as a deep-blue, technology-themed hero with a translucent blue navigation header.
- Repositioned the product demonstration to the left and added an animated illustrative workspace preview with task progress, activity states and floating status cards.
- Added a paced typewriter reveal for the headline emphasis, with reduced-motion accessibility support.
- Kept the remaining public marketing sections white/light and retained the existing platform content and signup actions.
- Reworked the authentication entry screen to use a white background, a dedicated top header with a blue login/create-account action, and a wider form wrapper with improved desktop and mobile sizing.
- Validation: 19 automated tests pass; backend and worker syntax checks pass; JSX transpilation reports zero diagnostics. A full Vite production build was not run in this environment.
