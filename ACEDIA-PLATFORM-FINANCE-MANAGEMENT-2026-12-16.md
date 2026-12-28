# Acedia platform finance management — 16 December 2026

## Scope
This is the platform-owner finance workspace, separate from each school's own student-fee finance area. It is integrated into the existing `/platform-admin` owner console.

## Currency and payment channels
- USD subscription receipts flow into the finance ledger from the existing PayPal `PAYMENT.SALE.COMPLETED` webhook path after PayPal signature verification.
- MWK subscription receipts flow into the finance ledger from the existing TelcoMW status-verification path after the provider confirms payment status `PD`.
- Pending checkout attempts are not counted as income. The finance dashboard reads the existing `platform_subscription_payments` table, avoiding a second copy of provider receipts.
- Currency totals are always grouped by currency. MWK and USD are never added together or converted using an assumed exchange rate.

## Finance dashboard
- All-time verified income, expenses and net recorded movement, grouped by MWK and USD.
- Current-month totals, grouped by currency.
- Provider/channel totals and receipt counts.
- Recent transaction ledger (latest 500 records) with date, type, description, source, reference, amount and status.
- School and independent-teacher subscription receipts are included; school-collected student fees are intentionally excluded.

## Expenses and affiliate payouts
- Platform owners can record operating expenses in MWK or USD with category, date, payment method, reference and notes.
- An expense can be voided with a required reason. The original record remains in the database with the actor and timestamp; it is not deleted.
- Affiliate commissions automatically appear as outflows only after their status is marked `paid` and a payout timestamp exists.
- Affiliate payout transfers remain manual. Recording the paid reference in the affiliate programme is what brings the payout into the finance ledger.

## Refunds and important limitations
- The expense form supports recording a refund after it has actually been completed in the PayPal or TelcoMW provider account. It does not initiate a provider refund or reverse a subscription payment.
- PayPal and TelcoMW continue to process subscription receipts using the existing provider-specific code and environment configuration. This finance module does not replace provider credentials, webhook setup or TelcoMW API configuration.
- The finance ledger is a platform-management view, not a bank balance or a live wallet balance. Provider settlement timing, chargebacks, provider fees and bank reconciliation still need to be checked against the provider dashboards and bank/mobile-money statements.
- The recent activity table shows up to 500 rows; summary totals are calculated over the full matching ledger, not just those 500 rows.

## Database and deployment
- Added one additive table: `platform_finance_expenses`. No existing financial rows are deleted or rewritten.
- The table is created by the existing database initialization/migration routine when the updated server starts.
- Platform finance endpoints require the separate platform-owner authentication middleware.
- No Render deployment, live database migration, payment-provider call or production money movement was performed as part of this source change.


## Launch-stage refinements — 16 December 2026

- PayPal checkout now verifies the actual configured plan is active, monthly, USD and exactly matches the workspace price before redirecting the customer.
- PayPal sale webhooks support both `amount.value/currency_code` and `amount.total/currency`, and compare the verified amount/currency against the local USD subscription price.
- A provider receipt table uniquely records provider transaction references and prevents duplicate subscription extensions across different webhook event IDs. Existing TelcoMW/PayPal provider receipts are backfilled additively.
- TelcoMW status verification follows the provider's documented schema: the unique server-generated reference and `PD` state are authoritative; amount/currency are strictly checked when returned by the provider.
- PayPal is enforced for USD subscriptions only; TelcoMW is enforced for MWK subscriptions only.
- Added a manual bank settlement register. It records gross settlement, provider fee, net received, receiving bank/account label, settlement date and bank statement reference. Settlements are not counted as new revenue.
- Affiliate payout destinations are AES-256-GCM encrypted at rest. PayPal-originated affiliate commissions are held for 30 days before payout request eligibility, reflecting the current Malawi PayPal receiving agreement. Unpaid commissions can be voided by the platform owner with a reason.
- The launch preflight can require all live payment credentials and the payout encryption key using `REQUIRE_LIVE_PAYMENTS=true`.

The bank settlement register is manual; it does not connect to a bank API or initiate withdrawals. No live provider transaction, database migration, or Render deployment was performed.
