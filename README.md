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

In Supabase Authentication, enable Email and configure the production Site URL and redirect URLs. Email confirmation is controlled by the Supabase Auth project setting. Password reset links must also be allowed by the configured redirect URL policy.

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
