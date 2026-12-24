# MarketPilot 1.2.0 — Render + Supabase deployment

MarketPilot is a React/Vite business operations workspace served by an Express web service. Supabase provides account authentication and per-user cloud persistence. Render builds and hosts the web app and API health endpoints.

## What is connected in this release

- Supabase email/password sign-up and sign-in.
- Supabase session persistence and sign-out.
- One cloud workspace record per authenticated user.
- Row Level Security (RLS) policies restrict each user to their own workspace row.
- Debounced cloud saves and cloud restore on sign-in.
- Render production server serves the built frontend and `/api/health` / `/api/readiness` endpoints.
- Local JSON backup and CSV customer export remain available.

A first login with no existing cloud row creates a fresh empty workspace; it does not silently import browser-local data from another account. Export any existing local workspace as JSON before moving it, then import that backup after signing in. The workspace payload currently stores the application data as one JSONB document per user. This is an initial cloud-persistence layer, not a fully normalized relational CRM schema. For larger teams and audit-grade reporting, migrate individual entities to relational tables and add workspace membership/roles.

## 1. Create the Supabase project

1. Create a project in Supabase.
2. Open **SQL Editor** in the Supabase dashboard.
3. Run the complete contents of `database/supabase.sql`.
4. In **Authentication → Providers**, enable Email.
5. Choose whether to require email confirmation. If enabled, configure the Site URL and redirect URLs for your eventual Render domain.
6. In **Project Settings → API**, copy the Project URL and the publishable/anon key.

Never use the `service_role` key in the browser, Vite variables, GitHub, or this repository. The browser must use only the publishable/anon key; RLS is the security boundary.

## 2. Deploy to Render

1. Push this project to a GitHub repository.
2. In Render, choose **New → Blueprint** and select the repository containing `render.yaml`, or create a Web Service manually.
3. Use these settings:
   - Runtime: Node
   - Build command: `npm install && npm run build`
   - Start command: `npm start`
   - Health check path: `/api/health`
4. Add environment variables in Render **before the first build**:
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your Supabase publishable/anon key
   - `NODE_ENV` = `production`
   - `APP_ORIGIN` = your Render site URL, e.g. `https://your-service.onrender.com` (optional for same-origin use; set it if you want explicit origin restrictions)
5. Deploy. Vite embeds the two `VITE_` values at build time, so changing either requires a new deployment/rebuild.

## 3. Verify deployment

- Open `https://YOUR-RENDER-DOMAIN/api/health`; expect `status: "ok"` and `database: "supabase_configured"`.
- Open `/api/readiness`; expect `ready: true`, authentication `supabase_auth` and workspace persistence `supabase_rls_protected_jsonb`.
- Create an account, sign in, add a test business, refresh the page, and confirm the business remains.
- Create a second test account and verify it sees a separate empty workspace.
- In Supabase Table Editor, inspect `workspace_state`; each user should have only their own row.
- Test email confirmation according to the Supabase Auth setting you chose.

## Local development

```bash
cp .env.example .env
# Fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

For production-like local serving:

```bash
npm run build
NODE_ENV=production npm start
```

## Current limitations — do not mistake configuration for live automation

- Social discovery, Facebook Marketplace, outbound messaging, WhatsApp inbox synchronization, publishing, AI generation/execution and payment-provider verification are not connected.
- Campaign and daily limit fields are planning controls; no background worker enforces daily limits or pauses real outbound actions.
- There is one private workspace per login. Team invites, workspace sharing and role-based access are not implemented.
- The current frontend records sales manually; it does not verify payments with a provider.
- The older `database/schema.sql` is a future normalized relational schema and is not currently used by this release.

Before enabling autonomous outreach, implement official provider OAuth and permissions, webhook signature verification, secure server-side token storage, consent and suppression checks, server-enforced quotas, job queues, AI provider controls, payment reconciliation, privacy/legal review and security testing. Never collect personal social passwords or scrape private accounts/Marketplace.
