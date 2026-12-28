# Acedia Premium School Payment Centre — implementation update

Date: 17 December 2026

## Source baseline

Based on the latest Acedia source package available in the Library: `Acedia-Affiliate-Design-and-7-Day-Trial-2026-12-17.zip`. This is an additive update to the existing School Commerce module. Existing school, course, teacher, student, live-meeting, subscription and affiliate records are preserved.

## Implemented in this update

- Replaced the single-purpose Payment setup panel with a dedicated **Payment & Finance** workspace for school administrators.
- Added overview, payment connections, transactions, reports and settings sections.
- Added currency-separated MWK and USD financial summaries. Pending orders are shown separately from verified ledger sales.
- Added PayPal and TelcoMW provider information cards with official setup documentation links.
- Added a school-scoped merchant onboarding request flow. Requests are stored with school ID, submitting administrator, business contact details, provider, currency and explicit request status.
- Added duplicate-open-request prevention per school and provider.
- Added school-scoped payment-centre API and sanitized platform-owner monitoring of provider connections and onboarding requests.
- Added an additive database migration for `school_payment_onboarding_requests`.
- Kept merchant secrets out of the onboarding form and out of ordinary request records.
- Updated platform-owner commerce monitoring to explain that Acedia earns through platform subscriptions. Per-sale school commerce commissions are disabled; sale verification no longer writes commission ledger entries.
- Existing manual bank transfer workflow remains available as an interim, manually reconciled option.

## Provider capability review

### PayPal

PayPal's current seller-onboarding country eligibility table lists Malawi as eligible for **Business seller onboarding before payment using PayPal Checkout**. It does not list Malawi as eligible for Casual sellers, and Expanded Checkout is not marked available for Malawi in the same table. The integration still requires Acedia to be approved for PayPal's Complete Payments / multiparty platform capabilities before the platform can create seller referrals and process payments on behalf of schools. No seller authorization is simulated in this release.

Official documentation:
- https://developer.paypal.com/platforms/seller-onboarding
- https://developer.paypal.com/platforms/get-started/

### TelcoMW

TelcoMW's public API documentation confirms TNM Mpamba and Airtel Money through the `wallet` channel, plus Visa through the `card` channel. It describes a single API key, payment initiation, IPN callback and status lookup. Its public business page describes two commercial arrangements:

1. Direct integration: the merchant gets its own direct channel connection and API from TelcoMW, with once-off channel setup fees currently shown publicly as MWK 450,500 for TNM, MWK 450,500 for Airtel Money and MWK 520,000 for Visa.
2. Third-party gateway: use TelcoMW's gateway with a publicly stated 3% transaction commission and no once-off setup fee.

The public materials do **not** document a self-service way for Acedia to provision separate school API keys or prove that each school can be independently onboarded through a multi-tenant platform connection with direct settlement. Acedia must obtain written confirmation from TelcoMW about school-level merchant credentials, merchant account ownership, settlement routing, callback configuration and the supported commercial model before implementing automated school checkout. This release therefore records onboarding requests only and does not activate a shared Acedia TelcoMW key for school sales.

Official documentation:
- https://telcomw.com/payonline
- https://telcomw.com/docx/payments
- https://telcomw.com/docx/payments-receive
- https://telcomw.com/docx/payments-ipn

## Security and financial rules

- Onboarding requests are read and written using the authenticated administrator's `schoolId`.
- Teachers cannot submit or inspect school merchant onboarding records.
- The platform owner sees sanitized onboarding metadata and connection statuses, not merchant secrets or school financial account credentials.
- A request is explicitly `request_submitted`; it is not an active provider connection.
- PayPal is USD-only in the current school payment request flow; TelcoMW is MWK-only.
- No payment access is granted from a frontend success signal.
- No percentage is automatically deducted from school commerce sales. Acedia's school/independent-teacher monetization remains the platform subscription model.

## Migration

The migration is additive and idempotent:

`server/migrations/20261217_school_commerce.sql`

It creates `school_payment_onboarding_requests` and its school/date index. The same table is included in the startup schema initializer in `server/src/db.js`. The migration was not executed against a live or staging PostgreSQL database in this environment.

## Validation

- `node --check server/src/index.js`: passed.
- `node --check server/src/db.js`: passed.
- TypeScript JSX transpile/parse for `client/src/SchoolCommerce.jsx` and `client/src/main.jsx`: passed.
- `npm run test:regressions`: 142 passed, 0 failed.
- `npm run audit`: source audit 238 checks passed; role-workflow audit 67 checks passed.
- ZIP integrity: checked after packaging.
- Vite production build: not run because dependencies are not installed in the workspace.
- PostgreSQL migration execution, real PayPal seller onboarding, TelcoMW merchant provisioning, provider webhooks, live payment tests and Render deployment: not performed.

## Release status

This release delivers the Acedia-native Payment & Finance interface, school-scoped onboarding request workflow, safer owner monitoring and the no-per-sale-commission business rule. It is **not** a completed live PayPal/TelcoMW checkout integration. Those final steps depend on PayPal platform-partner approval and written TelcoMW confirmation of independent school merchant provisioning and settlement capabilities.
