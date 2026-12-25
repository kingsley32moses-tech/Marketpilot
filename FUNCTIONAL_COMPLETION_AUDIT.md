# MarketPilot v2.0.0 — Functional completion audit

## What this codebase currently provides

- Supabase authentication and workspace-scoped data access, with migrations for workspace membership and role-based access.
- Workspace document persistence using an optimistic version check.
- CRM, business records, campaign drafts, content drafts, manual sales records and record-derived analytics.
- AI CMO chat using an authenticated, workspace-scoped server route; requires an OpenAI key.
- Competitor profile records maintained manually.
- Persistent marketing job queue and independent worker for supported internal monitoring/review tasks.
- Workflow draft designer and non-destructive validation queue.
- Facebook Page Messenger, WhatsApp Cloud API and Telegram Bot API adapters in source; activation requires provider authorization, webhook configuration and live tests.
- Google Places prospect discovery; requires a server-side API key and Google billing.
- Server-side encrypted provider credential storage; requires service-role credentials and a stable encryption key.
- AI Image Studio import endpoint and private workspace image storage; requires migration 011 and companion-site configuration.

## Features not yet production-complete

- Social publishing and most listed social integrations are not implemented as live adapters.
- Campaign scheduling currently records/plans work; it does not publish to ad or social platforms.
- Workflow builder is a step-list designer; it does not yet provide branching, timers or arbitrary external actions.
- CRM automation does not perform autonomous outbound follow-ups. Outreach remains consent- and provider-gated.
- Content Studio is a draft workspace, not a complete content calendar/publishing system.
- Finance is based on manually recorded sales; expense accounting, payment reconciliation and verified ROI are incomplete.
- Analytics are based on MarketPilot records, not live ad-platform metrics.
- Notifications and reminders are not a fully configured email/push delivery system.
- Subscription rows and plan labels exist, but checkout, signed payment webhooks and paid entitlement enforcement are not complete.
- Team membership and invitations exist, but complete member/role administration and audited offboarding are incomplete.

## Deployment requirements before production

1. Apply the ordered Supabase migrations from 002 through 011 after a database backup.
2. Configure Supabase Auth site URL, redirect URLs, and a custom SMTP provider for reliable verification and recovery email delivery.
3. Configure Render web service environment variables and the separate background worker with server-only credentials.
4. Configure a stable `MARKETPILOT_CREDENTIAL_KEY`; do not rotate it without re-encrypting existing credentials.
5. Configure provider-specific Meta, WhatsApp, Telegram, Google Places and OpenAI credentials only for the capabilities being activated.
6. Run live tests with at least two separate users in separate workspaces to verify tenant isolation and role permissions.
7. Run the Vite production build and desktop/mobile browser acceptance tests.
8. Configure billing and verify signed webhooks before collecting subscription payments.

## Release truth

A green source test suite is not proof of live Supabase, SMTP, provider, billing, or deployment functionality. The application must show an integration as verified only after provider-side verification and a successful end-to-end test. Never enter service-role keys or provider secrets in the browser or in chat.
