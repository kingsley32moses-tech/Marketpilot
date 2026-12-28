# Acedia manual subscription payments — 21 December 2026

## Launch approach

For the initial Malawi launch, Acedia subscriptions use owner-verified manual mobile-money payments. Customers select Airtel Money or TNM Mpamba, generate a unique Acedia serial reference, send the prefilled payment message to Acedia's official WhatsApp contact before transferring, then send their mobile-money transaction ID after payment.

A WhatsApp message, screenshot or customer-submitted reference does not activate access. The platform owner must independently confirm that the funds arrived in the correct wallet and verify the actual mobile-money transaction reference in `/platform-admin`. Verification records the receipt and activates the relevant school or independent-teacher subscription for one month. Duplicate transaction references and repeat verification are rejected.

## Render environment variables

Set these on the Acedia server service (not in frontend build variables):

- `ACEDIA_WHATSAPP_NUMBER`: official Acedia WhatsApp contact in international digits-only format.
- `ACEDIA_MPAMBA_NUMBER`: the TNM Mpamba receiving number.
- `ACEDIA_AIRTEL_MONEY_NUMBER`: the Airtel Money receiving number.

These are public payment contact details, not passwords or PINs. Never add wallet PINs, OTPs or personal account passwords to Acedia. Verify the account provider's terms for receiving business subscription payments through a personal wallet and maintain accurate financial records.

## Owner workflow

1. Open `/platform-admin` and locate the workspace.
2. Match the Acedia serial reference with the WhatsApp conversation.
3. Check the actual incoming transaction in the correct Airtel Money or Mpamba wallet.
4. Select **Verify mobile-money payment** and enter the actual provider transaction ID.
5. Acedia records the payment, marks the serial verified and activates the subscription for one month.

Never verify from a screenshot alone. If the amount, currency or workspace does not match, do not approve it.

## Current scope and coming soon

- Active for Malawi subscriptions: manual Airtel Money and TNM Mpamba reference and owner-verification flow.
- Coming soon: international USD payment methods, PayPal seller onboarding, school merchant connections, automated checkout, paid marketplace transactions and merchant-dependent payout features.
- Affiliate / Partner Programme: full public launch planned for February 2027. Applications and referral tracking are closed until launch; historic owner records are retained.

## Migration and deployment

The additive migration is `server/migrations/20261221_manual_whatsapp_subscription_payments.sql`. The application startup schema in `server/src/db.js` also creates the table idempotently. Apply the migration to the production database before enabling the updated frontend. Existing schools, users, subscriptions and verified payment records are preserved.

## Customer guidance and review window refinement — 21 December 2026

The subscription page now keeps its own payment instructions visible even when paid workspace features are restricted. School administrators and independent teachers are routed to the Subscription page when an inactive subscription blocks normal workspace loading; the subscription endpoint remains available to those authorized workspace owners.

The page explains the payment sequence before the customer starts: choose Airtel Money or TNM Mpamba, generate/retain the Acedia reference, contact the official Acedia WhatsApp account before sending money, confirm the official receiving number, transfer the exact amount, and report the mobile-money transaction ID. Customers are warned never to share a PIN, password or OTP.

Payment reports and subscription activations are normally reviewed between 12:00 a.m. and 4:00 a.m. Malawi time (CAT, UTC+2). This is an operating review window, not an instant-service or guaranteed activation promise. Requests submitted outside the window remain pending until the next review period. The public wording does not disclose the operator's personal device arrangements.

Customers can now submit the provider transaction ID in Acedia. This changes the request status to `payment_reported` only; it does not activate the subscription. The platform owner sees the reported ID in the admin queue, checks the actual wallet receipt independently, and enters/confirms the transaction ID before the existing verification transaction activates the subscription. Duplicate references and cross-school request access are rejected.
