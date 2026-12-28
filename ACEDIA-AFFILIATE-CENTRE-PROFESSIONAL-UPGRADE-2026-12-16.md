# Acedia Affiliate Centre — Professional Upgrade

## What changed

- Reworked the approved affiliate portal into a responsive partner workspace with a clearer overview, a personal referral link, WhatsApp/email sharing, referral records, commission history, payout status and account settings.
- Added unique referral-link visit measurement. A visit is counted once per browser session and referral code. The system stores a random session token only; it does not store visitor names, email addresses, IP addresses or cross-device identity. Counts are directional analytics, not proof of a unique human being and not an anti-fraud guarantee.
- Added a referral journey view: link visits, registered workspaces and paying conversions. Paying conversions exclude commissions that have been voided.
- Added self-service phone and payout-destination updates for active and paused affiliates.
- Paused affiliates can sign in, review previous referrals and commissions, and request payouts already earned. Pausing blocks new attribution; the portal makes this clear and disables link-sharing actions until reactivation.
- Added a dedicated platform-owner affiliate management view with application approval/rejection, pause/reactivation, referral visit counts, conversion totals, currency-separated balances and payout-reference recording.
- Restored the platform-owner administration component and its existing finance/subscription workspace in the latest source tree, where the route was referenced but the component was missing.
- Corrected the platform affiliate reporting query to avoid duplicate commission rows caused by joining referral and commission collections together.
- Kept Malawi rewards at MWK 75,000 and international rewards at USD 75 per eligible referred school or independent teacher. Rewards remain one-time and only after the first full subscription payment is verified.

## Database and security

- Added `affiliate_clicks` with an additive startup migration and a uniqueness constraint per affiliate/browser session.
- Referral tracking is rate-limited separately from account creation so ordinary visitors are not blocked by the much stricter signup throttle.
- Affiliate endpoints remain protected by signed affiliate sessions; platform-owner management endpoints remain protected by the separate platform-admin role.
- Payouts remain manual. A payout is marked paid only after the owner records the completed transfer reference.
- Existing user, school, payment, academic and community records are not deleted or rewritten.

## Validation performed

- 123 automated Node regression tests passed.
- Source audit passed: 238 checks.
- Role-workflow audit passed: 67 checks.
- Server JavaScript syntax check passed.
- Database initializer JavaScript syntax check passed.
- TypeScript JSX parser check passed for `client/src/main.jsx`.
- Production Vite build could not be run because dependencies were not installed in this environment; package installation timed out.
- No live PostgreSQL, PayPal, TelcoMW, Render or browser-device integration test was performed. This package has not been deployed.

## Before public launch

1. Apply the additive database migration by deploying the updated server.
2. Configure the platform-owner credentials and payment-provider secrets in the hosting environment.
3. Test a referral from a fresh browser session through workspace registration and a verified payment in a staging environment.
4. Test affiliate approval, pause/reactivation, payout request and manual payout recording with test accounts.
5. Publish final programme terms covering payout timing, eligibility, taxes, chargebacks/refunds and acceptable promotion practices.


## Launch-stage payout safeguards — 16 December 2026

- Affiliate payout destination details are now encrypted at rest with AES-256-GCM. Existing plaintext destinations are migrated when the affiliate or platform owner next opens the relevant account view after the encryption key is configured.
- A stable `PAYOUT_DETAILS_ENCRYPTION_KEY` is required before new affiliate applications or payout-detail changes can be accepted.
- Commissions triggered by PayPal recurring receipts have a 30-day release date. Affiliates can see pending release separately from available funds and cannot request a held reward early.
- Platform owners can void unpaid commissions with a required audit reason after a confirmed refund/reversal. Already-paid commissions are not silently rewritten.
- Transfers remain manual; owners must record the actual payout transaction reference after the transfer succeeds.
