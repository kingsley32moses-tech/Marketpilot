# MarketPilot 1.5.0 — Customer experience and product quality update

MarketPilot is a React/Vite business operations platform served by Express. Supabase Authentication manages individual user accounts; Supabase PostgreSQL stores workspace data; Row Level Security (RLS) separates organisations and controls access by workspace role.

## What is implemented in this release

- Supabase email/password registration, sign-in, email verification flow, sign-out and password reset.
- Public product landing page with capability explanations and clearly configurable plan placeholders.
- Multiple independent workspaces per user, with a workspace switcher.
- Shared workspace records stored by `workspace_id`, not by individual user.
- Workspace roles: owner, admin, member and analyst (read-only). Legacy `operator` role is accepted as a member-equivalent during migration.
- Time-limited email-address-bound invitations. Owners/admins create a link and share it with the invited person; the person must sign in using that exact email address to accept.
- Workspace member list, pending invitations and subscription status visibility.
- Free/Professional/Business subscription data model readiness. Checkout, payment processing and paid entitlement enforcement are not active.
- Existing business, campaign, customer, sales, content and strategy records remain in the existing JSON payload model and are shared inside a workspace.
- Render Express health/readiness endpoints and existing backup/export features.

## Important data and migration instructions

**Do not reset or recreate the production Supabase project.** The migration is designed to preserve existing per-user `workspace_state` payloads by copying each user's existing payload into a new personal workspace document.

1. Open the existing Supabase project and take a database backup/snapshot first.
2. In Supabase SQL Editor, run `database/migrations/002_team_workspaces.sql` once.
3. Verify that `workspaces`, `workspace_members`, `workspace_documents`, `workspace_invitations` and `workspace_subscriptions` exist.
4. Confirm each existing user with a legacy `workspace_state` row now has a workspace membership and a corresponding `workspace_documents` row.
5. Deploy the updated application only after the migration succeeds.

For a brand-new Supabase project, run `database/supabase.sql` first, then `database/migrations/002_team_workspaces.sql`.

The legacy `workspace_state` table is intentionally retained as a rollback/reference source. The application now reads and writes `workspace_documents` using the active workspace ID. Saves use a version-checked RPC so a stale browser session cannot silently overwrite a newer team update; the stale user must reload and retry. Do not drop the old table until backups, migrated payload counts and production behaviour have been verified.

## Workspace roles

- **Owner:** owns the workspace and its subscription record; full workspace access.
- **Admin:** manages workspace operations and can invite team members.
- **Member:** can view and update shared business records.
- **Analyst:** read-only access to shared business records.

Invitations are stored as hashes, expire after seven days and are bound to the email address entered by the inviter. The app displays a shareable invitation link; this release does not send invitation emails automatically. Owners/admins should share the link privately with the intended recipient.

A user can belong to multiple workspaces and switch between them. A new workspace is independent of the user's other workspaces. Removing a user from a workspace is currently an administrator/database operation and should be implemented as a dedicated audited control before broad commercial rollout.

## Subscription readiness

Each workspace receives a `free` subscription record. The database supports `free`, `professional` and `business` plan identifiers and subscription lifecycle statuses. There is no active checkout, payment provider, webhook verification or server-side usage enforcement in this release. Do not advertise paid checkout as available or collect subscription payments until a provider integration and webhook verification have been implemented and tested.

## Supabase configuration

Set these Render environment variables before building:

- `VITE_SUPABASE_URL` — Supabase project URL.
- `VITE_SUPABASE_ANON_KEY` — Supabase publishable/anon key.
- `NODE_ENV=production`.
- `APP_ORIGIN` — optional comma-separated allowed origins.

Never put the Supabase `service_role` key in the browser, Vite variables, GitHub or this repository. The frontend uses the publishable/anon key. RLS and narrowly scoped security-definer RPCs are the access boundary.

In Supabase Authentication, enable Email and configure the production Site URL and redirect URLs. Email confirmation is controlled by the Supabase Auth project setting. Password reset links must also be allowed by the configured redirect URL policy. See [AUTHENTICATION_SETUP.md](./AUTHENTICATION_SETUP.md) for the immediate-access trade-off: Supabase does not issue an unverified-email password session; disabling Confirm email auto-confirms the address in Supabase.

## Render deployment

- Build command: `npm install --include=dev && npm run build`
- Start command: `npm start`
- Health check: `/api/health`

Set the environment variables above in Render before deployment. Vite variables are embedded at build time, so changing them requires a rebuild.

## Verification checklist

After applying the SQL migration and deploying:

1. Register two different accounts and verify each can sign in independently.
2. Confirm each account gets a separate personal workspace by default.
3. From account A, create a workspace and invite account B's email as a member.
4. Sign in as account B using the invited email and open the invitation link; confirm the workspace appears in the workspace switcher.
5. Add a test business as account A and verify it appears for account B in the same workspace.
6. Confirm account B cannot see account A's separate personal workspace.
7. Invite an analyst and verify database writes are denied for that role.
8. Confirm a user not invited to a workspace cannot read its document or membership data.
9. Test invitation expiry and email mismatch handling.
10. Test password reset using the configured Supabase email provider.
11. Verify `/api/health` and `/api/readiness` after deployment.

These are verification steps, not claims that production Supabase credentials or live deployment have been tested from this source package.

## Known limitations

- Workspace business data is stored in one JSONB document per workspace. This is backward-compatible and suitable for the current product foundation, but large-team scale and audit-grade record-level permissions warrant a future relational migration. Version checks detect stale concurrent edits but do not automatically merge changes.
- Invitation links are generated in-app and must be shared manually; automatic invitation email delivery is not configured.
- Team removal and role editing UI are not yet included.
- Subscription checkout, payment webhooks, billing portal and paid-plan entitlements are not active.
- Social publishing, WhatsApp/email messaging, live market data and AI execution are not active without their respective provider integrations.
- The application still requires a production build and live Supabase RLS/invitation tests after the migration is applied.

## Persistent 24/7 marketing engine (v1.4.0)

The automation engine uses a PostgreSQL-backed queue and a separate Node.js worker. It does not depend on a browser tab, local storage, or the web server process remaining alive. Scheduled jobs, retry counts, locks, idempotency keys, results and execution events persist in Supabase.

### Database migration

After backing up production, apply in order:

1. `database/migrations/002_team_workspaces.sql` (only if not already applied).
2. `database/migrations/003_autonomous_marketing_engine.sql`.

Migration 003 creates:

- `automation_controls`: workspace-level enable/pause/emergency-stop state, execution mode, budget limits and timezone.
- `automation_jobs`: durable scheduled queue, per-workspace idempotency, retry state, worker locks and recurring jobs.
- `automation_events`: tenant-scoped execution and error history.
- `automation_worker_heartbeats`: worker health signals.
- `automation_usage_monthly`: monthly execution metering, including retries and recurring runs.

The migration preserves existing workspace documents and adds paused-by-default engine controls for existing workspaces. It does not reset or delete business records.

### Deploy two Render services

The `render.yaml` blueprint defines:

- `marketpilot` web service (existing React/Vite + Express app).
- `marketpilot-automation-worker` background worker (`npm run worker`).

The worker must be deployed as its own continuously running service. Render background workers do not have a Free compute tier; the blueprint uses the Starter worker plan. A Render Free web service can spin down when idle, so it must not be used as the worker process. See [Render service types](https://render.com/docs/service-types), [free instance limitations](https://render.com/docs/free), and [compute plans](https://render.com/docs/compute-plans).

Set the worker environment variables in Render:

- `SUPABASE_URL` — existing Supabase project URL.
- `SUPABASE_SERVICE_ROLE_KEY` — server-only Supabase service-role key. Store ONLY on the worker service. Never add it to `VITE_*`, client code, public Git, or the web service.
- `WORKER_POLL_MS=5000` — queue polling interval.
- `WORKER_HEARTBEAT_MS=15000` — heartbeat interval.
- `OPENAI_API_KEY` — optional server-only key for AI recommendation jobs.
- `OPENAI_MODEL=gpt-4.1-mini` — optional model override.

Keep the existing web service's `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and `NODE_ENV=production` values unchanged. Deploy the worker after the SQL migration succeeds. Verify the worker's Render logs show `MarketPilot automation worker started` and that the Marketing engine page reports a recent heartbeat.

### What the worker currently executes

| Job type | Behaviour |
|---|---|
| `campaign_monitor` | Reads a campaign and associated customer/sales records from the correct workspace document; writes an execution event. It does not invent ad metrics. |
| `campaign_report` | Creates a report summary from stored campaign, lead and received-sale records. |
| `ai_recommendation` | Calls the configured OpenAI API, if a key is present, with supplied workspace facts; stores the recommendation for human review. It cannot publish, message, spend or change campaign settings. Without a key, it records that AI is unavailable. |
| `content_publish` | Safely blocked until a real authenticated workspace-level social publishing integration exists. No post is sent. |
| `lead_followup` | Safely blocked until a real messaging integration, recipient consent and opt-out controls exist. No message is sent. |

The current release does NOT include Meta/Facebook, Instagram, WhatsApp, TikTok or email publishing credentials/OAuth flows. Do not advertise live publishing, automated lead messaging, ad buying or campaign optimization as active. A job with no supported integration is marked `blocked` rather than falsely reported as completed.

### Queue reliability and safety

- PostgreSQL `FOR UPDATE SKIP LOCKED` is used for atomic job claiming.
- Worker locks are reclaimed after ten minutes if a worker dies.
- Failed jobs retry with exponential backoff, up to the configured attempt count.
- Workspace-scoped unique idempotency keys prevent duplicate enqueue for the same action key.
- Pausing or emergency-stopping a workspace cancels pending queued/scheduled jobs; active jobs are not force-killed mid-request.
- Workers claim only jobs whose workspace engine is enabled and not emergency-stopped, and whose subscription is active/trialing.
- Job creation checks workspace role, subscription status and per-plan monthly worker-execution allowance (Free 50, Professional 2,000, Business 10,000), metered for each worker claim including retries and recurring executions. Paid plan upgrades are not purchasable until a billing provider is implemented.
- Every job and event is scoped to `workspace_id`; user-facing reads are protected by workspace membership RLS.

### Budget and execution-mode limitations

The workspace stores daily/monthly budget values and the selected approval mode. At present, the engine has no advertising-spend connector and therefore cannot spend money or enforce third-party ad account spend caps. These settings are guardrail configuration for future integrations, not proof of ad spend control. Do not connect a spend-capable provider until server-side budget reservation, provider-side hard caps, reconciliation and failure handling are added and tested.

`permitted_auto` does not override provider permissions. In this release, the only autonomous work is internal monitoring/report generation; AI recommendations are returned for review. Publishing and follow-up jobs are blocked.

### Scheduling

The Marketing engine page can queue immediate campaign monitoring, queue AI review, or schedule a campaign monitor for a selected device-local date/time. Hourly recurring monitors are persisted and re-scheduled by the worker after completion. The selected absolute timestamp is stored in PostgreSQL as `timestamptz`; the workspace timezone is stored, but a full wall-clock/DST-aware recurring calendar scheduler is not yet implemented.

### Verification

Run:

```bash
npm install --include=dev
npm run check:worker
npm run build
```

Then, against a non-production Supabase project first:

1. Apply migration 003 and verify the four automation tables and RPC functions exist.
2. Deploy the worker with the service-role key in worker-only environment variables.
3. Start automation as workspace owner/admin; confirm an analyst cannot configure it.
4. Queue a campaign monitor and verify the worker claims/completes it and writes a workspace event.
5. Schedule a future monitor, restart/redeploy the worker, and verify it executes after its due time.
6. Enable hourly recurrence and verify a subsequent occurrence is scheduled after completion.
7. Pause/emergency-stop and verify queued jobs are canceled and new jobs are rejected.
8. Simulate a transient worker failure and verify retry/backoff; terminate a worker while holding a job and verify stale-lock recovery after ten minutes.
9. Verify a second workspace cannot read the first workspace's jobs/events or claim its jobs through authenticated access.
10. Queue `content_publish` and `lead_followup` and verify they are blocked with explicit integration/consent errors and no external action occurs.
11. Verify subscription expiry prevents new job creation and worker claiming.

These are test instructions. They are not claims that your production Supabase instance, Render worker, OpenAI key or social accounts have been tested from this package.


## Customer experience update (v1.5.0)

The v1.5.0 update adds a first-run business setup panel, a first-campaign milestone, an in-app activity notification view, a searchable Help Center, and a Trust & Policies transparency page. The public homepage now explains campaign planning, internal background automation, CRM, content drafting and analytics with clearer limitations. Mobile navigation scrolling, focus visibility, reduced-motion handling and responsive layouts for the new pages have also been improved.

No database migration is required. New onboarding and notification-read state are stored as additive fields in the existing workspace document payload. Authentication, workspace membership, roles, subscriptions and the v1.4.0 automation queue are retained.

Important: notifications are in-app only; campaign creation saves drafts; social publishing, outbound messaging, live channel analytics, billing checkout and a dedicated conversational AI CMO workspace are not connected in this archive. Approved legal documents and a verified support contact must be supplied before commercial launch. See `DESIGN_UX_AUDIT.md` for the page-by-page audit, implemented changes, verification results and remaining gaps.


## Business growth platform foundation (v1.6.0)

This release adds an initial real AI CMO and workspace-scoped business-growth data foundation. It is an incremental release, not completion of every capability in the larger Business Growth Platform specification.

### Added in v1.6.0

- **AI CMO workspace:** a dedicated strategy conversation area, persistent conversation/message history and a workspace context panel.
- **Authenticated AI endpoint:** `POST /api/ai/cmo` verifies the Supabase access token, confirms membership in the requested workspace, validates the conversation belongs to that workspace, and loads the saved workspace records through the user's RLS-scoped Supabase client before calling OpenAI.
- **Workspace marketing memory:** owners/admins can edit a structured profile (business summary, products/services, audience, objectives, brand voice and content rules). It is stored per workspace, not per user.
- **Aggregate-only business context:** customer names, phone numbers, emails and other direct customer contact details are not sent to the AI endpoint. The endpoint supplies counts, pipeline totals, received revenue totals, campaign summaries, content summaries, business knowledge and saved competitor notes.
- **Competitor intelligence records:** add, list, mark reviewed and delete manually researched competitor profiles. This is not an automated website/social monitoring service. Record sources and dates in the notes.
- **Additive database foundation:** migration 004 adds AI memory, conversation/message history, growth recommendation records, competitor profiles, budget records, workflow definitions, channel-connection metadata and workspace audit-event tables. All are workspace-keyed with RLS. Channel connection metadata is read-only to authenticated clients; provider integrations must write verified connections server-side.

### New server environment variables

- `OPENAI_API_KEY` — required on the web service to enable AI CMO responses. Keep it server-side; never prefix it with `VITE_`.
- `OPENAI_MODEL` — optional model selector; defaults to `gpt-4.1-mini`.
- The server uses the existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` values to validate user sessions and query workspace data with the user's bearer token. No service-role key is needed by the web AI route.
- The background worker can separately receive `OPENAI_API_KEY` to support its existing AI recommendation job. The worker's Supabase service-role key remains worker-only.

### Migration and deployment

Apply migrations in order: `002_team_workspaces.sql`, `003_autonomous_marketing_engine.sql`, then `004_business_growth_platform.sql`. Do not skip the earlier workspace and automation migrations. Deploy the web service with `OPENAI_API_KEY` configured if AI CMO is required. The endpoint returns a clear 503 when the key is absent; the UI does not fabricate an AI answer. The AI CMO is advisory only: it does not publish, message customers, spend money, alter campaigns or execute workflows.

### Current capability boundaries

| Capability | v1.6.0 status |
|---|---|
| AI CMO chat and persistent history | Implemented, requires OpenAI key and migration 004 |
| Workspace-scoped marketing memory | Implemented, owner/admin editable |
| Competitor profile records | Implemented as manual research notes; no automated monitoring |
| Existing CRM | Retained; lead records remain workspace document data |
| Existing content studio | Retained as draft creation; no live publishing |
| Existing worker | Retained for internal monitoring and review jobs |
| Growth recommendation table | Schema foundation only; no full recommendation lifecycle UI |
| Marketing budget table | Schema foundation only; no external spend enforcement |
| Visual workflow definitions | Schema foundation only; no drag/drop builder or execution engine |
| Channel connection records | Schema foundation only; no OAuth providers or verified channel integrations |
| ROI attribution | Existing manual sales records only; no ad-platform attribution or spend data |
| Customer retention automation | Not implemented; messaging remains blocked without verified consent and provider integrations |
| Agency/client management | Multiple workspaces and team invitations exist; no dedicated agency client-management console |
| Subscription checkout/entitlement catalogue | Not implemented; existing subscription records remain readiness only |
| Platform administrator control center | Not implemented |

### AI safety and privacy

The AI route requires a valid authenticated Supabase session and active workspace membership. It rejects malformed workspace/conversation identifiers, applies a per-session in-memory request limit, and only reads records through RLS. The prompt explicitly forbids inventing performance data or claiming external execution. Do not put provider secrets in browser variables. Review your OpenAI data handling settings and customer privacy disclosures before enabling this for real customer workspaces.

### Verification for v1.6.0

Run `npm install --include=dev`, `npm run check:worker`, `node --check server/index.js` and `npm run build`. Against a non-production Supabase project, apply migration 004 and verify: (1) member can open a conversation in their workspace; (2) analyst can read but cannot insert messages; (3) user from a different workspace cannot read the conversation or memory; (4) only owner/admin can update marketing memory; (5) competitor records persist and remain workspace-scoped; (6) AI route rejects missing/invalid tokens, unauthorized workspace IDs and invalid conversation IDs; (7) AI route returns 503 without the key; (8) AI responses are persisted with `externalActionsExecuted:false`. No production Supabase, OpenAI provider, or cross-tenant live test is claimed by this source package.


## v1.7.0 — Visual workflow builder

- Adds a workspace-scoped Workflow builder for ordered internal process steps (manual start, condition, human review, internal task and content brief).
- Saves workflow definitions in `marketing_workflows` using the existing RLS-protected table from migration 004.
- Adds migration `005_workflow_builder_worker_access.sql` so the isolated service-role worker can read saved workflows for validation.
- Workflow validation is queued through the existing persistent `automation_jobs` queue using the existing `campaign_report` job type. The worker checks workspace ownership, workflow status and allowed node types, then writes an `automation_events` record.
- Validation is not workflow automation execution: it does not change CRM records, publish content, send messages, connect providers or spend money. A live worker, active subscription and enabled Marketing engine are still required to process queued validations.

Apply database migrations in order: 002, 003, 004, then 005.

## v1.8.0 — Autonomous operator control foundation

This release adds a workspace-scoped Business Operator control center, persisted action-level authority (`independent`, `approval`, `prohibited`), approval records, an operator activity feed, and a background CRM review job that reuses the existing workspace customer records. It does not create a duplicate prospect CRM.

Apply migrations in order: `002_team_workspaces.sql`, `003_autonomous_marketing_engine.sql`, `004_business_growth_platform.sql`, `005_workflow_builder_worker_access.sql`, then `006_autonomous_operator_control.sql`.

The background review job reads existing CRM entries and records a review summary. It does not discover people on external platforms, send messages, publish posts, modify customer stages, verify payments or spend money. Live Facebook/Instagram/LinkedIn/X/Reddit/TikTok/Google integrations require official API/OAuth applications, scopes, provider approval and workspace token storage/refresh/revocation implementation; none are supplied by this source archive. Do not set an authority rule to Independent as a substitute for those integrations.

The existing `SUPABASE_SERVICE_ROLE_KEY` remains server/worker-only. Never expose it through `VITE_` variables. The separate Render background worker must be deployed for queued reviews to run when the browser is closed.


## MarketPilot v2.0.0 — acquisition network

### Added in this build
- Additive migration `database/migrations/007_multiplatform_acquisition.sql` creates workspace-scoped provider connections, prospects, identity references, conversations, messages, consent records, discovery runs, operator activity and autonomy-rule storage.
- RLS policies scope records to `workspace_members`.
- `/api/acquisition` routes authenticate Supabase bearer sessions and verify workspace membership before reads/writes.
- Provider credentials are encrypted with AES-256-GCM before storage. Generate `MARKETPILOT_CREDENTIAL_KEY` using `openssl rand -base64 32`. Keep it only in the server environment; losing it makes stored credentials undecryptable.
- Google Places Text Search (New) can discover business listings using a server-only `GOOGLE_PLACES_API_KEY`; source evidence is stored with prospects.
- A unified prospect view and connection-status UI is available under Acquisition network.
- WhatsApp Cloud API and Telegram send adapters are implemented behind verified-connection and explicit recorded opt-in gates. Provider account verification calls Meta Graph API or Telegram getMe before the status can become verified. Workspace daily outbound limit defaults to 30 and can be lowered with `MARKETPILOT_DAILY_MESSAGE_LIMIT`.
- Existing frontend, authentication, workspace documents, CRM, campaigns, AI CMO, worker and migrations 002–006 are retained.

### Required environment variables
Existing:
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (frontend build)
- `SUPABASE_URL`, `SUPABASE_ANON_KEY` (server session verification)
- `SUPABASE_SERVICE_ROLE_KEY` (background worker only)
- `OPENAI_API_KEY`, `OPENAI_MODEL` (AI CMO/worker)
- `APP_ORIGIN`, `PORT`, `NODE_ENV`

New:
- `MARKETPILOT_CREDENTIAL_KEY` — base64-encoded 32-byte AES-256 key; server only.
- `GOOGLE_PLACES_API_KEY` — Google Places API (New) key with billing and API restrictions enabled.
- `MARKETPILOT_DAILY_MESSAGE_LIMIT` — optional hard cap; default 30.

### Database and deployment
1. Apply migrations in order: 002, 003, 004, 005, 006, 007, then 008_server_only_integration_secrets.sql. Migration 008 moves encrypted provider credentials into a server-only table. Set SUPABASE_SERVICE_ROLE_KEY on the web service as a secret environment variable (never VITE-prefixed).
2. Deploy the Express service and separate worker. The worker still requires `SUPABASE_SERVICE_ROLE_KEY`.
3. Set the same credential encryption key on every web-server instance that needs to decrypt saved integration credentials.
4. Configure Google Places API (New), billing, and key restrictions.
5. Configure provider credentials from Acquisition network. Saving credentials yields `authorized_unverified`; use Verify with provider to test WhatsApp or Telegram and promote a successful connection to `verified`.
6. Do not manually set a provider to `verified` until the provider account, scopes, webhook, and send/receive behavior have been tested.

### Provider status and limitations
- Google Places: a real Text Search adapter is implemented; it requires the key and an external API test. It is business listing discovery, not consent to contact.
- WhatsApp Cloud API: outbound text adapter is implemented; requires Meta app/business setup, phone number ID, access token, verified connection status and recipient opt-in. Template/session policy and Meta review still apply.
- Telegram: outbound send adapter is implemented; requires bot token, chat ID and recipient opt-in. A bot cannot initiate arbitrary conversations; users generally must start it first.
- Facebook Pages/Messenger, Instagram, LinkedIn, TikTok, X and Reddit: connection status catalog only in this build. OAuth, webhooks, provider-specific publishing and discovery are not represented as operational.
- Google Search, approved directories and third-party lead providers: status catalog only; no unsupported scraping or unapproved data acquisition is used.
- Other than the Facebook Page Messenger adapter documented below, inbound provider webhook receivers, OAuth callback flows, live publishing, billing verification, cross-provider identity auto-merge, revenue attribution and AI autonomous sales execution are not claimed operational.
- No deployment URL or provider credentials were supplied, so no live provider or deployment verification has been performed.

### Verification commands
- `npm run check` — backend and worker syntax checks.
- `npm run build` — frontend production bundle.
- `npm test` — runs the project Node test suite. The added Facebook checks are source-level contract tests, not a substitute for Meta live integration testing.


## v2.0.0 security update (migration 008)

Apply `database/migrations/008_server_only_integration_secrets.sql` after migration 007. It moves encrypted provider credentials into `mp_integration_secrets`, revokes access from `anon` and `authenticated`, and removes the secret column from workspace-readable integration metadata. Set `SUPABASE_SERVICE_ROLE_KEY` on the web service as a server-only environment variable; it must never use a `VITE_` prefix. Live credential setup is currently implemented only for WhatsApp Business Cloud API and Telegram Bot API. Other listed platforms are catalogued but not active integrations.


## Facebook Page Messenger inbox synchronization (migration 009)

MarketPilot includes a Facebook **Page** Messenger adapter. It does not connect a personal Facebook profile for automated messaging. The adapter uses Meta OAuth, stores Page/user access tokens encrypted in the server-only `mp_integration_secrets` table, subscribes the authorized Page to Messenger webhooks, synchronizes inbound messages and Page message echoes, and sends replies through the Page identity.

### Required setup

1. Apply `database/migrations/009_facebook_messenger_inbox.sql` after migrations 002–008.
2. Configure a Meta developer app with the Facebook Login/OAuth and Messenger API products. Add the exact redirect URI from `META_REDIRECT_URI` to the app's valid OAuth redirect URIs.
3. Request the Page permissions `pages_show_list`, `pages_messaging`, `pages_manage_metadata`, and `pages_read_engagement`. Meta app review/advanced access and business verification may be required before production use.
4. Configure the Meta Webhooks product for the **Page** object with callback URL `https://YOUR-DOMAIN/api/facebook/webhook` and the same `META_WEBHOOK_VERIFY_TOKEN`. Subscribe to `messages`, `message_echoes`, `messaging_postbacks`, `message_deliveries`, and `message_reads`.
5. Set server-only `META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URI`, `META_WEBHOOK_VERIFY_TOKEN`, `META_GRAPH_VERSION` (default `v26.0`), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `MARKETPILOT_CREDENTIAL_KEY`. Never use a `VITE_` prefix for secrets.
6. As a workspace owner/admin, call `GET /api/facebook/oauth/start?workspaceId=...` with the user's Supabase bearer token, then redirect the browser to the returned `authorizationUrl`. The callback connects the selected authorized Page.
7. Confirm the connection appears as verified, then test from a real external Messenger account. Meta must deliver the webhook for the Page.

### API routes

- `GET /api/facebook/oauth/start?workspaceId=...` — create an OAuth authorization URL.
- `GET /api/facebook/oauth/callback` — Meta OAuth callback.
- `GET /api/facebook/webhook` and `POST /api/facebook/webhook` — Meta webhook verification and signed event receiver.
- `GET /api/facebook/inbox?workspaceId=...` — fetch synchronized Page conversations and message history.
- `POST /api/facebook/sync-history` — import the first 50 conversations and up to 100 messages per conversation returned by Meta.
- `POST /api/facebook/messages/send` — send a Page reply to an open conversation within the standard 24-hour response window. Body: `{ "workspaceId": "...", "conversationId": "...", "text": "..." }`.
- `POST /api/facebook/conversations/:id/takeover` — pause MarketPilot AI replies for a conversation.
- `POST /api/facebook/conversations/:id/resume-ai` — resume AI replies (owner/admin only).

### Autonomous replies and handover

AI auto-replies are OFF by default. To enable, set `FACEBOOK_MESSENGER_AUTO_REPLY=true` and create an enabled workspace autonomy rule with `action_key='facebook_messenger_ai_reply'`, `authority='autonomous'`. Example owner-controlled SQL after migration 006: `insert into mp_autonomy_rules(workspace_id,action_key,authority,daily_limit,enabled) values ('YOUR-WORKSPACE-UUID','facebook_messenger_ai_reply','autonomous',100,true) on conflict(workspace_id,action_key) do update set authority='autonomous',daily_limit=100,enabled=true;` Use a suitable limit and only enable this after reviewing your reply policy. Replies are sent only in the standard 24-hour response window. MarketPilot does not use prohibited workarounds or imply that an unavailable message tag is supported. A new Page inbox message echo that was not created by MarketPilot is treated as a human reply and changes the conversation to `human_takeover`. Human takeover through MarketPilot also pauses AI replies.

### Limitations and verification

Meta app review, permissions, Page role/task access, webhook delivery, Page subscription and live tokens are external prerequisites. This source implementation has not been live-tested against a Meta app or real Page. `sent` means Meta's send API accepted the request; delivery/read receipts are updated only when corresponding webhook events arrive. Attachment payloads are retained as a descriptive placeholder; full media download/rendering is not implemented.


## v2.0.0 native messaging extension (WhatsApp + Telegram)

The native messaging extension is additive. It preserves the existing Facebook Page Messenger adapter, React/Vite application, Express API, Supabase authentication, workspace membership checks and the existing prospect/conversation/message tables.

### What is implemented in source

- **WhatsApp Cloud API:** server-side credential verification, signed webhook verification using Meta `X-Hub-Signature-256`, inbound message and delivery/read-status synchronization, deduplicated webhook events, unified inbox history, and outbound text replies through the official Cloud API.
- **Telegram Bot API:** bot identity verification, automatic `setWebhook` registration using Telegram's secret-token header, inbound message synchronization, unified inbox history and outbound text replies through the official Bot API.
- Native WhatsApp and Telegram inbox views include platform/customer identity, message history, timestamps/status, search, conversation open/close, and customer notes.
- Outbound messaging is blocked unless the provider is verified and the customer has a recorded opt-in. WhatsApp free-form replies are blocked outside the 24-hour customer-service window. Telegram requires a customer who has initiated a bot conversation.
- New migration `010_native_messaging_webhooks.sql` adds webhook idempotency, synchronization audit history, and additive conversation metadata. Existing tables are extended, not replaced.
- Acquisition Network cards now expose implementation capabilities, required permissions, account identity, granted scopes, last verification time and last error.
- WhatsApp remains `authorized_unverified` after token verification and is promoted to `verified` only after a valid signed inbound message arrives for its configured phone-number ID. Telegram is marked verified only after bot verification and successful webhook registration.

### Deployment steps for migration 010

Back up the Supabase database first. Apply migrations in the existing sequence, including migrations 002 through 009 as required by the current deployment, then apply:

`database/migrations/010_native_messaging_webhooks.sql`

Do not re-run old migrations blindly against a modified production database; compare applied migration history first.

### Server environment

Keep these values server-side only:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `MARKETPILOT_CREDENTIAL_KEY` (keep the existing key; rotating it without re-encrypting stored credentials makes them unreadable)
- `META_APP_SECRET` (also used to validate WhatsApp webhook signatures)
- `WHATSAPP_WEBHOOK_VERIFY_TOKEN` (random verification token configured in Meta Webhooks)
- `PUBLIC_API_URL` (deployed HTTPS API origin, e.g. `https://your-marketpilot-domain.example`)
- Existing `META_APP_ID`, `META_REDIRECT_URI`, and `META_WEBHOOK_VERIFY_TOKEN` for Facebook

### WhatsApp setup

1. Create/configure a Meta app with the WhatsApp product and an eligible WhatsApp Business Account/phone number.
2. In MarketPilot Acquisition Network, save encrypted credentials JSON containing `accessToken`, `phoneNumberId`, and optionally `apiVersion` (for example `v22.0`).
3. Verify the provider. MarketPilot confirms that the token can access the phone-number object, but correctly leaves the integration in **Authorized · awaiting verification** until a signed inbound message arrives.
4. In the Meta developer dashboard, configure the callback URL as `https://YOUR-DOMAIN/api/native/webhooks/whatsapp`, set the verify token to `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, subscribe to the `messages` field, and ensure the app is subscribed to the relevant WhatsApp Business Account webhook events.
5. Complete Meta business/app verification and any required production permissions. Send a real inbound test message to the connected business number. The signed event promotes the integration to fully verified.
6. A customer-service free-form reply is only available within the platform's 24-hour customer-service window. Approved template messaging outside that window is not implemented in this release.

### Telegram setup

1. Create a bot with Telegram's official BotFather and copy its bot token.
2. In Acquisition Network, choose Telegram and save credentials JSON with `botToken` and a random `webhookSecret` (at least 16 characters; use letters and numbers). The secret is encrypted at rest.
3. Set `PUBLIC_API_URL` to the deployed HTTPS API origin.
4. Click **Verify with provider**. MarketPilot calls `getMe` and registers `https://YOUR-DOMAIN/api/native/webhooks/telegram` through Telegram `setWebhook`, including the secret-token header.
5. Have a customer start the bot and send a real message. Telegram does not permit a bot to initiate a private conversation with an arbitrary user.

### Platform capability truthfulness

Facebook Page Messenger remains the existing native OAuth/webhook/inbox integration. Instagram DMs, TikTok Business Messaging, X DMs, YouTube comments/replies, LinkedIn, Reddit, Pinterest, Snapchat and Threads are still catalogue/requirements entries only in this package. They are not shown as connected, and no private-message or publishing capability is fabricated. Instagram needs its own eligible professional-account/API permissions and review path; that adapter is not yet implemented.

### Validation boundary

Run `npm run check` and `npm test` after extracting the updated package. These are source-level checks. This development environment does not have the user's Supabase project, Meta/WhatsApp Business assets, Telegram bot token, public webhook domain or provider approval. Therefore database application, real webhook delivery, real provider sends, OAuth review and live deployment cannot be claimed as tested here.


## Native WhatsApp and Telegram messaging inbox (v2.0.0)

The server includes native WhatsApp Cloud API and Telegram Bot API adapters. Apply
`database/migrations/010_native_messaging_webhooks.sql` after migrations 002–009.
The migration is additive and adds conversation notes/assignment/read metadata,
platform permission records, webhook event/sync history and integration logs.

### WhatsApp Cloud API
- Save a WhatsApp permanent access token and Phone Number ID from the Meta developer app.
- Set `WHATSAPP_WEBHOOK_VERIFY_TOKEN` on the web service (or reuse `META_WEBHOOK_VERIFY_TOKEN`).
- In the Meta app, configure the callback URL `https://YOUR-DOMAIN/api/native/webhooks/whatsapp`,
  subscribe to the `messages` field and complete required WhatsApp Business app review.
- Run Verify in Acquisition Network. Phone-number verification is shown as
  `authorized_unverified` until the first valid signed inbound message is received.
- Replies from the inbox are limited to 24 hours after the latest customer message.
  Approved message templates outside the service window are not implemented.

### Telegram
- Create a bot with BotFather. Save its bot token and a strong `webhookSecret` (at least
  16 characters; letters, numbers, underscores and hyphens only).
- Set `PUBLIC_API_URL` to the deployed HTTPS API origin.
- Run Verify in Acquisition Network. MarketPilot checks the bot and registers the webhook
  at `/api/native/webhooks/telegram`. The connection is fully verified after a valid
  Telegram webhook update arrives.
- A customer must start the bot before the bot can message them.

### Platform truthfulness
Instagram, TikTok, X, YouTube, LinkedIn, Reddit, Pinterest, Snapchat and Threads remain
catalogue entries only in this package. YouTube is explicitly scoped to comments/replies,
not private DMs; Threads is not represented as a private-message inbox. No credentials
for these platforms are accepted as a live connection until their official adapters and
permission flows are implemented.

## AI Image Studio companion

MarketPilot includes a navigation handoff to the independent AI Image Studio site and an **AI Image Library** workspace page for viewing privately stored images. Set `VITE_AI_IMAGE_STUDIO_URL` to the deployed Studio origin in the MarketPilot Render service. Set `MARKETPILOT_BRIDGE_SECRET` to the same server-only random secret configured in the Studio service. Apply the Studio package's `database/011_marketpilot_image_library.sql` migration in the MarketPilot Supabase project. The image import route verifies the signed Studio request, the user's Supabase session and workspace membership before storing the image in the private bucket. The MarketPilot navigation handoff passes the current access token in a URL fragment (not sent in HTTP requests); Studio removes the fragment immediately and keeps the token in tab session storage.


## MarketPilot 2.0.2 — AI-assisted prospect research

The Acquisition Network now lets a workspace member define a product/service offer (description, price, currency and target audience), discover public business listings through the existing Google Places integration, and request an AI sales-fit assessment for each saved prospect. The assessment is stored additively in `mp_prospects.metadata.ai_sales_research`; no existing CRM records or tables are replaced and no database migration is required.

The assessment includes a cautious fit score, listing evidence, evidence gaps, a recommended sales angle, a manually reviewed introduction draft, discovery questions, a next step and price guidance that does not invent a price. The AI endpoint uses the server-side `OPENAI_API_KEY` and existing `OPENAI_MODEL` configuration.

Public phone numbers are displayed as contact details; an international-format number may open a WhatsApp chat for the user to review and send manually. A public listing is not consent. MarketPilot does not automatically send first-contact messages, and existing provider send endpoints continue to require recorded opt-in and verified integrations. AI research is limited to the public listing fields currently returned by Google Places; it does not claim to have crawled or verified a linked website.
