# Acedia Affiliate Earning Clarity Update — 16 December 2026

## User-facing explanation
The affiliate page and authenticated partner dashboard now state plainly that registration alone does not earn a commission. The referred school or independent teacher must make its first full subscription payment, and Acedia must verify that payment.

The qualification journey is presented as:
1. Share the personal referral link.
2. The school or independent teacher registers; this records attribution only and earns no commission.
3. The referred workspace makes its first full subscription payment.
4. Acedia verifies the payment and records the one-time reward.

## Commission schedule
- Malawi paying workspace: MWK 75,000 one-time reward.
- International paying workspace: USD 75 one-time reward.
- PayPal-originated rewards have a 30-day release hold.
- Payouts are manually reviewed and paid.
- A confirmed refund or reversal may void an unpaid reward.

## Technical eligibility correction
The previous award query used `SUM(payment.amount) >= subscription.amount`, which could qualify a workspace by adding multiple partial receipts together. The updated rule requires one verified receipt whose amount is at least the full subscription amount, in the subscription currency, for that subscription record. The earliest qualifying full receipt is linked to the one-time commission. The unique school constraint continues to prevent duplicate commissions.

The affiliate referral list now exposes the largest single verified payment and required subscription amount so the interface can distinguish registration, partial payment and full payment. No payment amounts are fabricated or inferred from registration status.

## Preservation and deployment
No database tables are dropped and no existing affiliate accounts, referral links, referrals, commission records or payout records are deleted. This is a source-code change; no production database migration or Render deployment has been run.
