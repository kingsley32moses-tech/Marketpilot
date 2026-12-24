# MarketPilot 1.3.0 — Render + Supabase team workspaces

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
