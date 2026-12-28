# MarketPilot 1.4.0 — Autonomous marketing engine audit

## Delivery scope

This release adds the persistent execution foundation and a limited set of real background jobs. It does not claim that social marketing channels are connected.

## Feature status

| Capability | Status | Evidence / limitation |
|---|---|---|
| Persistent PostgreSQL queue | Implemented in source | `automation_jobs`; jobs survive process restart. Migration 003 must be applied. |
| Independent worker process | Implemented in source | `worker/index.js`, `npm run worker`; separate Render worker required. |
| Scheduled execution | Implemented in source | `run_at timestamptz`; worker polls due jobs. |
| Hourly recurring monitors | Implemented in source | `repeat_seconds` is rescheduled after successful execution. |
| Atomic job claiming | Implemented in source | `FOR UPDATE SKIP LOCKED` claim RPC. |
| Retry and backoff | Implemented in source | Bounded retries and exponential delay. |
| Crash/restart recovery | Implemented in source | Expired running locks are reclaimed after 10 minutes. |
| Duplicate enqueue protection | Implemented in source | Workspace-scoped unique idempotency key. External publishing idempotency remains future work. |
| Workspace isolation | Implemented in source | `workspace_id` on queue/events/usage; authenticated reads use membership RLS; worker uses service role. |
| Subscription enforcement | Partially implemented | Active/trialing required; plan execution quotas metered. Billing checkout and paid plan verification remain unconfigured. |
| Marketing engine controls | Implemented in source | Owner/admin-only start, pause, emergency stop, execution mode and budget settings. |
| Campaign monitoring | Implemented for stored records | Reads workspace campaign/customer/sales JSONB; no external ad metrics. |
| Campaign report | Implemented for stored records | Produces summaries from saved records. |
| AI recommendations | Optional integration | Requires worker-only `OPENAI_API_KEY`; output is review-only. No automatic campaign mutation. |
| Content publishing | Not implemented | Jobs are deliberately blocked until per-workspace OAuth/provider adapters exist. |
| Lead follow-up messaging | Not implemented | Jobs are deliberately blocked until provider authentication, consent and opt-out handling exist. |
| Live lead capture | Not implemented | No Meta/WhatsApp/TikTok/email webhooks are connected. |
| Advertising spend optimization | Not implemented | No ad account API, spend reservation or reconciliation exists. |
| Daily/monthly budget controls | Configuration only | Values are persisted but cannot cap third-party ad spend without spend-capable integrations. |
| Worker health | Implemented in source | Heartbeat table and workspace-authorized health RPC; UI polls status. |
| Full timezone/DST scheduler | Partial | Absolute timestamp and hourly interval supported; calendar wall-time/DST recurrence not implemented. |

## Required production configuration

1. Back up the existing Supabase project.
2. Confirm migration 002 is applied; then apply `database/migrations/003_autonomous_marketing_engine.sql`.
3. Deploy the web service using existing Vite/Supabase public variables.
4. Deploy a separate Render Background Worker using `npm run worker` and server-only `SUPABASE_URL` plus `SUPABASE_SERVICE_ROLE_KEY`.
5. Optionally add `OPENAI_API_KEY` and `OPENAI_MODEL` to the worker service only.
6. Verify a fresh worker heartbeat and run the test plan below before enabling customer-facing automation.

Render Background Workers have no Free compute tier. The included blueprint selects Starter. A Free web service may spin down and is not an appropriate worker host.

## Verification performed in this environment

- Worker JavaScript syntax check: PASS (`node --check worker/index.js`).
- Express server syntax check: PASS (`node --check server/index.js`).
- `npm run check:worker`: PASS.
- `package.json` JSON parse: PASS.
- `render.yaml` YAML parse: PASS.
- Dependency installation: BLOCKED (`EAI_AGAIN` resolving registry.npmjs.org).
- Vite production build: NOT RUN successfully (`vite: not found` because dependency install was blocked).
- Supabase migration: NOT RUN (no access to user's Supabase credentials/database).
- Render worker deployment/restart test: NOT RUN (no Render access).
- Two-tenant RLS test: NOT RUN against live database.
- AI provider call: NOT RUN (no API key).
- Social publishing/messaging: NOT implemented and intentionally blocked.

## Required live test plan

- Schedule a monitor in the future and confirm it runs while the browser is closed and user is signed out.
- Restart the worker before the due time and confirm the database schedule remains and executes.
- Kill a worker during a claimed job; verify stale lock recovery and bounded retry.
- Run two workspaces concurrently and confirm each worker job reads only its own `workspace_documents` row.
- Confirm a workspace member can enqueue only jobs for workspaces they belong to; analyst cannot configure engine.
- Pause and emergency-stop; confirm pending jobs cancel and new enqueue attempts fail.
- Exhaust monthly execution allowance and confirm further claims stop.
- Queue content publication and lead follow-up; confirm both are blocked and no external request is made.
- Configure OpenAI only on worker; queue AI review and confirm recommendation event is stored for review.
- Expire/cancel subscription and confirm no new jobs are accepted or claimed.
