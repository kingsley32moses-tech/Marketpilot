# MarketPilot v2.0.0 — implementation update

## Applied in this update

- Preserved the existing React/Vite frontend, Express API, Supabase authentication, workspace model, worker and existing modules.
- Added an additive migration (`008_server_only_integration_secrets.sql`) that moves encrypted provider credentials out of the workspace-readable integration metadata table into a server-only secrets table.
- Revoked `anon` and `authenticated` access to the secrets table; only the Supabase service role can access it.
- Updated server credential storage, verification and outbound messaging to use the server-only vault.
- Added owner/admin integration disconnection, including deletion of stored credentials and an activity record.
- Added DELETE to the API CORS allow-list.
- Expanded the platform catalogue to Facebook, Instagram, WhatsApp, TikTok, YouTube, X, LinkedIn, Telegram, Pinterest, Snapchat, Reddit, Threads, email and website live chat.
- Changed capability reporting so unimplemented publishing, OAuth and messaging are not advertised as active. Credential activation is deliberately limited to WhatsApp and Telegram; Google Places discovery remains a separate API-key-based adapter.
- Updated the Acquisition Network UI to show the expanded catalogue, explicit limitations, and disconnect controls.
- Updated Render and `.env.example` configuration for the web service's server-only `SUPABASE_SERVICE_ROLE_KEY`.

## Verification

- `npm run check`: passed (server, acquisition module and worker syntax).
- `npm test`: 7 tests passed.
- Production Vite build: not verified in this environment. Dependency installation did not complete before the execution timeout, so no successful build is claimed.
- Live Supabase migration, live WhatsApp/Telegram verification, provider sends, and Render deployment: not performed; these require the user's external project credentials and accounts.

## Required deployment action

1. Back up the Supabase database.
2. Apply migration 008 after migrations 002–007. It preserves existing encrypted credential values before dropping the old column.
3. Set `SUPABASE_SERVICE_ROLE_KEY` on both the web service and worker as a server-only secret.
4. Keep `MARKETPILOT_CREDENTIAL_KEY` unchanged for existing encrypted values; changing it without a planned key rotation makes old credentials undecryptable.
5. Deploy and verify health, then verify WhatsApp/Telegram connections using real provider credentials.

## Not yet delivered

OAuth authorization-code flows and refresh, inbound webhooks, publishing, unified inbox, social listening, complete sales/payment operations, broad platform API adapters and end-to-end live tests remain future implementation work. The platform cards are catalogue/status visibility only, not active integrations.

## Facebook Page Messenger inbox synchronization update

**Source implementation added:** `server/facebook.js`, registered by `server/index.js`.

- Meta OAuth authorization and Page selection flow.
- Encrypted Page/user tokens stored only in the server-side secrets table.
- Page webhook subscription and signed `X-Hub-Signature-256` verification.
- Incoming Messenger messages and Page message echoes synchronized into the CRM conversation/message tables.
- Bounded historical inbox synchronization (up to 50 conversations and 100 messages per conversation per manual sync).
- Replies sent through the authorized Facebook Page identity, with the standard 24-hour response window enforced.
- Delivery/read receipt handling when Meta webhook events are delivered.
- Native Facebook Page human replies pause MarketPilot AI; MarketPilot takeover/resume controls are available in Unified Inbox.
- AI replies remain off unless both the server feature flag and workspace autonomous authority rule are enabled.
- Unified Inbox UI includes Facebook Page conversation history, reply composer, sync-history and handover controls.

**Status:** Implemented in source; awaiting Meta app credentials, Page authorization, approved permissions/app review, deployed webhook configuration and real Page/customer acceptance testing. The production frontend build was not verified because dependencies were not installed in the source inspection environment. Source-level Node checks and all 9 automated tests passed.

**Important:** Facebook Page messaging only. No personal Facebook profile is connected or represented as connected.
