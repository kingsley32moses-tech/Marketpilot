# MarketPilot authentication configuration (v1.8.1)

## Important Supabase limitation

Supabase password sign-up does not provide a normal authenticated session while **Confirm email** is enabled. The supported hosted-project setting to remove that sign-in barrier is to disable email confirmation for the Email provider. Supabase then auto-confirms new email identities and returns a session from `signUp()`.

That setting does **not** provide an unverified-email session. Supabase treats the email as confirmed even though ownership was not proven by clicking a link. Therefore it is impossible to meet both of these requirements using Supabase's built-in email/password flow:

- allow immediate authenticated access without email confirmation; and
- preserve the email as genuinely unverified until ownership is proven.

MarketPilot does not alter `auth.users`, forge confirmation timestamps, or create a second authentication system. The default safe recommendation is to leave confirmation enabled until the business owner explicitly accepts Supabase's auto-confirm semantics. The application now adopts a returned signup session immediately and clearly explains when Supabase returns no session.

## If immediate access is the priority

1. Open the Supabase project dashboard.
2. Go to **Authentication → Sign In / Providers → Email** (the exact menu label can vary by dashboard version).
3. Turn **Confirm email** off and save.
4. Understand that Supabase will mark email addresses as confirmed on signup. Do not describe this as proof that the user owns the inbox.
5. Register with a brand-new test email and confirm that `signUp()` returns a non-null `session` and that MarketPilot opens the workspace.

Official references:
- https://supabase.com/docs/guides/auth/general-configuration
- https://supabase.com/docs/reference/javascript/auth-signup
- https://supabase.com/docs/guides/auth/testing-auth-flows

## Site URL and redirect allowlist

In **Authentication → URL Configuration**:

- Set **Site URL** to the exact production MarketPilot origin, for example `https://your-real-marketpilot-domain.example` (replace with the actual deployed domain; do not use the example literally).
- Add that production origin and the paths used by the app to **Redirect URLs**, e.g. `https://your-real-marketpilot-domain.example/**`.
- For local development only, add `http://localhost:5173/**`.
- The app sends `window.location.origin` for signup and password-recovery redirects. Keep the allowed origins synchronized with the actual deployment domains.

## Email delivery

If confirmation remains enabled, configure a custom SMTP provider under Supabase Auth SMTP settings. For Resend, use the SMTP host/port/username/password supplied by Resend and a sender address on a domain verified in Resend. Never place SMTP credentials in `VITE_*` variables or the browser bundle. Configure MarketPilot-branded confirmation and password-recovery templates in Supabase Auth email templates. The app currently uses Supabase's hosted email templates; it does not send authentication email itself.

## Security behaviour in this release

- The client opens the workspace only after Supabase supplies a valid session.
- The signup handler adopts a session returned by Supabase immediately; it does not fabricate one when `session` is null.
- The `/api/ai/cmo` server endpoint validates the access token with Supabase and rejects accounts without Supabase's confirmed-email timestamp.
- Workspace membership and database RLS checks remain in place.
- No user records, auth providers, RLS policies, or database rows are deleted or reset.

## Required live tests

Run these against the real Supabase project after configuration. Automated source checks cannot prove dashboard settings or provider delivery:

1. New email/password signup: inspect whether a session is returned; if confirmation is enabled, verify the confirmation-required message; if disabled, verify immediate workspace access and understand auto-confirm semantics.
2. Existing confirmed account login.
3. Existing unconfirmed account login (expected to be rejected while confirmation is required).
4. Password recovery email and password update.
5. Logout, subsequent login and persisted session after reload.
6. Confirmed-email guard on `/api/ai/cmo`.
7. Desktop and mobile registration/login layouts.
