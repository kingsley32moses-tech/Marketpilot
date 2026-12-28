# MarketPilot Business Growth Platform — implementation audit (v1.6.0)

## Existing architecture inspected

- React 18 + Vite single-page frontend (`src/main.jsx`, `src/styles.css`).
- Express web server (`server/index.js`) and Supabase JS client (`src/lib/supabase.js`).
- Supabase Auth, workspace membership/roles, JSONB workspace documents and optimistic version-save RPC.
- Existing migrations 002 (team workspaces/subscriptions) and 003 (persistent automation queue).
- Existing separate Node background worker (`worker/index.js`).
- Existing CRM, campaign drafts, content drafts, manually recorded sales/analytics, team invitations, marketing-engine controls and notification/help UX.

## v1.6.0 additions actually implemented

1. Dedicated AI CMO workspace in the main navigation.
2. Persistent workspace-scoped conversations and messages.
3. Authenticated `POST /api/ai/cmo` route. It validates the Supabase bearer token, verifies workspace membership and conversation ownership, and queries workspace data through the user's RLS-scoped client.
4. Aggregate business context for AI: lead counts, stage totals, campaign summaries, content summaries and received revenue totals. Direct customer contact fields are excluded from the AI context.
5. Workspace-specific business knowledge profile. Owners/admins can edit business summary, products/services, audience, objectives, brand voice and content rules.
6. AI prompt guardrails against fabricated business metrics and false claims of execution. AI output is advisory; the endpoint reports `externalActionsExecuted:false`.
7. Manual competitor profile CRUD, with public website URL, observations and last-reviewed timestamp. No crawler or social listening service is claimed.
8. Additive migration 004 for AI memory/chat, recommendation records, competitor profiles, budget records, workflow definitions, channel metadata and audit events. Workspace RLS and role checks are applied. Authenticated clients cannot mark channel connections as verified; provider-side code must do that.

## Capability-by-capability status

| Requested capability | Current state | Next engineering requirement |
|---|---|---|
| AI CMO | Initial real chat, persisted history, aggregate workspace context | Tool planning, approval objects, campaign/task execution adapters, conversation management and broader evaluation |
| Business growth strategist | Existing manual growth observations; AI CMO can advise | Structured recommendation generation, saved lifecycle UI, outcome measurement |
| CRM and sales pipeline | Existing workspace customer records and sales entries | Normalized CRM tables, configurable stages, assignment, follow-up scheduler and channel lead capture |
| Content Studio | Existing draft creation and storage | Brand profile integration into generator, richer asset workflows, content calendar and provider publishing adapters |
| Competitor intelligence | Manual competitor records in v1.6.0 | Compliant public data sources, freshness tracking, change detection and source citations |
| Revenue and ROI | Manual sales records and calculated lead conversion | Spend integrations, attribution IDs, refund reconciliation and CAC/ROAS/CLV calculations with provenance |
| Customer retention | Not implemented as automated messaging | Consent ledger, suppression lists, customer segments, verified messaging provider and opt-out handling |
| Visual workflow builder | Schema foundation only | Drag/drop editor, validated workflow DSL, worker job types, branch/delay engine, retries and audit trail |
| AI marketing memory | Workspace memory profile and conversation history | User-facing deletion/retention controls, versioning, structured knowledge ingestion and evaluation |
| Marketing health score | Not implemented | Defined evidence thresholds, transparent scoring model and missing-data states |
| Smart budget allocation | Budget table foundation only | Actual spend provider, reservations, hard caps, reconciliation and approval gates |
| Multi-channel marketing | Existing UI labels; no verified provider auth | Official OAuth/API integrations, token vault/refresh, scopes, webhook verification and disconnect lifecycle |
| Opportunity alerts | Existing in-app notifications and automation events | Trigger definitions, monitored source connectors and preferences/deduplication |
| Team/agency | Multiple workspaces, invitations and roles | Agency-client workspace console, client-scoped switching, consolidated limits and audited delegation |
| Subscription monetization | Workspace subscription record/readiness only | Billing provider, signed webhooks, plan catalogue, server-side entitlements and cancellation/renewal flows |
| Admin control center | Not implemented | Platform admin identity, privileged server APIs, aggregate-only metrics, audited support access |

## New environment variables

- Web service: `OPENAI_API_KEY` (optional; AI CMO returns 503 if absent), `OPENAI_MODEL` (default `gpt-4.1-mini`). Existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are reused server-side for user-scoped Supabase access; service-role credentials are not required by the AI CMO route.
- Worker: existing `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`; optional `OPENAI_API_KEY` for worker recommendation jobs; `OPENAI_MODEL` defaults to `gpt-4.1-mini`.

## Database migration

Apply `002_team_workspaces.sql`, `003_autonomous_marketing_engine.sql`, then `004_business_growth_platform.sql`. Migration 004 is additive and does not drop or rewrite existing application tables. It relies on workspace helper functions created by migration 002.

## Security review notes

- The AI CMO endpoint does not accept a workspace ID as proof of access; it verifies the bearer token and membership before reading workspace records.
- Reads are performed through the authenticated user's Supabase client so RLS remains in force.
- The AI route never uses the service-role key.
- Direct customer contact details are excluded from the aggregate AI context.
- Business memory writes are owner/admin only. Analysts are read-only and cannot send CMO prompts or edit competitor records.
- Channel connection rows are read-only from authenticated browser clients. Do not create a UI that manually sets a connection to `connected`.
- No external publishing, customer messaging, advertising spend or competitor scraping is executed.

## Verification performed in this build environment

- `node --check server/index.js`: passed.
- `node --check worker/index.js`: passed.
- TypeScript TSX transpilation/parser diagnostics for `src/main.jsx`: zero diagnostics.
- `package.json` JSON parse/version check: passed (1.6.0).
- `render.yaml` YAML parse: passed; two services present.
- `npm install --include=dev`: timed out; Vite dependencies were not installed.
- `npm run build`: not run successfully because Vite is unavailable in this environment.
- Supabase migration execution, live RLS/tenant-isolation tests, OpenAI API calls, Render deployment, provider OAuth and mobile browser tests: not performed.

## Release decision

This is an incremental platform expansion, not completion of the entire requested business-growth platform. Apply migration 004 and configure the server OpenAI key before using AI CMO. Run a full production build and non-production Supabase security tests before deploying to customer workspaces. Do not market unimplemented automation, billing, provider integrations, live ROI attribution or admin controls as available.


## v1.7.0 workflow-builder milestone

Implemented: workspace-scoped visual step-list designer; add/remove steps; saved workflow library; role-aware controls; queue-based validation using the existing persistent worker; worker-side workspace-scoped workflow lookup and node allowlist; validation event history. Migration 005 grants read-only workflow access to `service_role`.

Not implemented: drag-and-drop canvas, conditional branching execution, timers/triggers, CRM mutation actions, actual content generation in a workflow, external provider actions, approval inbox, retries at individual-node level, or workflow analytics. Validation is deliberately non-destructive and must not be described as autonomous workflow execution.

## v1.8.0 autonomous operator control foundation

Implemented: persisted workspace-scoped authority rules for discovery, qualification, outreach, replies, follow-up, quotes, discounts, publishing, advertising spend, refunds, payment verification and onboarding; pending approval records; operator activity trail; owner/admin authority controls; emergency-stop controls reusing the existing marketing engine; and a background CRM review that reuses `workspace_documents.payload.customers` rather than creating a second CRM.

Not implemented: official social/search OAuth connectors, live cross-platform prospect discovery, outbound messaging, inbound inbox sync, proposal/invoice/payment-link providers, payment webhook verification, ad account management, publishing, customer onboarding integrations or autonomous sales conversion. The new worker review is a real internal background review of stored CRM data, not a full sales agent. Authority settings are stored but must not be interpreted as proof that an external action is technically available.

Migration required: `006_autonomous_operator_control.sql` after migrations 002–005. Production migration, provider OAuth, live API operations, payment verification and cross-tenant integration tests have not been performed in this environment.
