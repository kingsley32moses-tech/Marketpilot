# Acedia launch readiness QA record — 16 December 2026

## Work completed in this source package

- PayPal plan pre-validation: active monthly USD plan and exact workspace price required before checkout.
- PayPal webhook verification: exact USD currency/amount checks, support for both documented amount object formats, signed webhook requirement and unique sale receipt idempotency.
- TelcoMW verification: unique server-bound payment reference, provider `PD` required, optional provider amount/currency fields checked if supplied, and unique provider receipt idempotency.
- Currency-specific checkout: PayPal for USD; TelcoMW for MWK, enforced in both UI and server.
- Affiliate payout security: AES-256-GCM encrypted payout destinations, key validation, lazy migration of legacy details, 30-day release for PayPal-originated commissions and owner void workflow for unpaid commissions.
- Finance: bank settlement register with gross/fee/net, bank statement reference, duplicate protection and audited voiding. Provider fees flow into finance expenses without treating settlement deposits as additional income.
- Launch preflight: optional strict live-payment gate via `REQUIRE_LIVE_PAYMENTS=true`.
- Operational docs: provider setup, bank reconciliation, fees, PayPal Malawi hold/withdrawal conditions and end-to-end acceptance checklist.

## Automated checks completed

- `npm run test:regressions`: 126 tests passed, 0 failed.
- `npm run audit`: source audit 238 checks passed; role-workflow audit 67 checks passed.
- `node --check`: server API, database module, payout-security module and preflight script passed.
- Frontend JSX syntax parse using the installed TypeScript parser: passed.
- Archive integrity check: must be run on the final ZIP before release.

## Checks not completed

- Production Vite build: unavailable because Vite dependencies were not installed. `npm install` timed out in this environment; `npm run build` reports `vite: not found`.
- PostgreSQL migration execution: not run; no production/staging database connection was supplied.
- PayPal sandbox/live API calls and webhook delivery: not run; no merchant credentials or webhook registration were supplied.
- TelcoMW sandbox/live payment, IPN delivery and status polling: not run; no merchant API key or test payer was supplied.
- Bank settlement/reconciliation against an actual statement: not run; no receiving bank details or statement were supplied.
- Render deployment or production database changes: not performed.

## Release decision

**Code-level refinement is complete; live launch is not yet certified.** Do not set `REQUIRE_LIVE_PAYMENTS=true` or open public checkout until the provider accounts, bank/withdrawal destinations, secrets, database migration and end-to-end acceptance tests in the launch runbook are completed. Keep the existing live deployment and production database unchanged until a reviewed staging release passes.
