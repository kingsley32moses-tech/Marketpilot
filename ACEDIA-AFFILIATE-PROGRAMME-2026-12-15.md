# Acedia Affiliate Programme — 15 December 2026

## Commercial terms implemented

- Malawi school or independent-teacher monthly subscription: **MWK 200,000**.
- International school or independent-teacher monthly subscription: **USD 200**.
- Affiliate reward for one referred Malawi school or independent teacher: **MWK 75,000**.
- Affiliate reward for one referred international school or independent teacher: **USD 75**.
- Reward is a **one-time commission per referred workspace**, earned only after Acedia has verified the first full subscription payment. Later recurring renewals do not create another commission.
- Students, parents, teachers joining an existing school, and other non-paying workspaces do not generate a commission.

## Affiliate journey

1. Applicant visits `/affiliate`, submits contact, password and payout details.
2. Acedia platform owner reviews the application in `/platform-admin`.
3. Approval issues a unique referral code and enables the affiliate's personal link.
4. The link opens `/get-started?ref=CODE`; the code is retained in the browser session and passed with new school or independent-teacher registration.
5. Referral attribution is stored once per newly created workspace. Self-referral by matching account email is rejected.
6. A commission is created only after verified subscription receipts, in the subscription's billing currency, add up to at least one full plan amount. A unique workspace constraint prevents duplicate rewards.
7. Affiliate requests payout from the Affiliate Centre. Platform owner records the payout reference to mark the commission paid.

## Owner controls

- Review, approve, reject, pause and reactivate affiliate accounts.
- View referral and paying-conversion counts.
- Review commissions with currency-separated balances.
- Mark requested commissions paid only after entering a payout transaction reference.
- Maintain country and billing currency for existing workspaces from subscription administration.

## Data and safety

- All new database changes are additive. No existing school, user, payment or learning record is deleted or rewritten.
- Affiliate passwords are hashed with bcrypt. Affiliate dashboard and payout endpoints use signed affiliate tokens.
- Platform owner controls use the existing separate platform-admin authentication.
- Referral attribution is immutable after initial workspace creation; it is not replaced by later links.
- Commissions are idempotent per referred workspace and tied to verified payment ledger rows, not account creation or an unverified checkout request.
- Balances are displayed separately by currency; MWK and USD are never added together.

## Deployment notes and limitations

- Database tables and the `schools.country` column are created by the existing additive `initDb()` startup migration.
- This source package has not been deployed to Render, and the production database has not been modified.
- Existing workspaces created before the country field was added default to Malawi for backward compatibility. The platform owner should correct the country and billing currency for existing international workspaces in subscription administration before their next billing cycle.
- Affiliate payout execution is intentionally manual: the platform owner transfers funds using the affiliate's approved payout destination and records the transfer reference in Acedia. No automatic mobile-money or bank payout provider is configured by this change.
- Acedia should publish final affiliate terms, tax obligations, payout timelines, refund/chargeback handling and geographic eligibility before opening the programme broadly.
