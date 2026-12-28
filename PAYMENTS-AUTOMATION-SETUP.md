# Acedia payment automation setup

This guide reflects the current launch-stage payment implementation. For the full provider, bank and affiliate payout checklist, see `ACEDIA-LAUNCH-READINESS-PAYMENTS-AND-BANK-SETUP-2026-12-16.md`.

## Currency and payment routes

- Malawi workspaces: MWK subscription; TelcoMW checkout only (TNM Mpamba/Airtel Money wallet, and Visa card if enabled on the merchant account).
- International workspaces: USD subscription; PayPal recurring checkout only.
- The client UI and server both enforce this separation.
- School and independent-teacher workspaces use the same subscription payment verification flow. Student and parent accounts are not billed individually.

## TelcoMW — MWK

Configure `TELCOMW_API_KEY`, `TELCOMW_API_BASE=https://oneclient.telcomw.com`, `PUBLIC_API_URL`, and `TELCOMW_IPN_URL=https://YOUR-API-HOST/api/payments/telcomw/ipn`.

Acedia starts a payment with a unique server-generated reference and the stored MWK subscription amount. The IPN is a signal only: Acedia fetches the provider status and activates only on `feedback.payment_status='PD'` with the exact matching reference. TelcoMW's published status response does not include an amount/currency field in its example; if the provider returns either field, Acedia checks it against the stored payment intent. Never trust browser redirects or callback query values as proof of payment.

TelcoMW's documentation says Visa settlement can take 2–3 minutes. If an IPN is missed or delayed, the payment status can be checked again. Duplicate provider references cannot create a second subscription extension.

## PayPal — USD

Configure `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_PLAN_ID`, `PAYPAL_WEBHOOK_ID`, and `PAYPAL_API_BASE=https://api-m.paypal.com` for live (sandbox host only for testing).

Before creating checkout, Acedia retrieves the configured plan and verifies that it is active, monthly, USD and matches the workspace's exact USD subscription amount. After payment, the webhook signature must verify, the sale must match the Acedia subscription and amount, and a unique provider receipt prevents duplicate extension even if the same sale is delivered under another webhook event ID.

Register the webhook at `https://YOUR-API-HOST/api/payments/paypal/webhook`. Subscribe to `BILLING.SUBSCRIPTION.ACTIVATED`, `BILLING.SUBSCRIPTION.UPDATED`, `BILLING.SUBSCRIPTION.SUSPENDED`, `BILLING.SUBSCRIPTION.PAYMENT.FAILED`, `BILLING.SUBSCRIPTION.CANCELLED`, and `PAYMENT.SALE.COMPLETED`. Put the webhook ID returned by PayPal in `PAYPAL_WEBHOOK_ID`.

For Malawi accounts, review PayPal's current Receive Funds and Automatic Transfer Agreement. The agreement describes linked withdrawal instruments and an initial 30-day payment hold. Acedia therefore holds PayPal-originated affiliate rewards for 30 days before payout requests are allowed.

## Affiliate payouts and bank reconciliation

- `PAYOUT_DETAILS_ENCRYPTION_KEY` must be a stable 32-byte key encoded as base64 or hex. New affiliate payout destinations are encrypted at rest using AES-256-GCM. Existing legacy details are migrated when the owner or affiliate next opens the account view after the key is configured.
- Affiliate payouts are manual. Acedia does not send bank or mobile-money transfers automatically.
- The Platform Admin finance page has a bank settlement register. Record deposits only after they appear on the bank statement. Gross settlements are not counted as new income; provider fees entered in the register flow into platform expenses.
- Do not record the same provider fee a second time as a separate expense.

## Launch gate

Set `REQUIRE_LIVE_PAYMENTS=true` in Render only after the live TelcoMW key, public HTTPS IPN URL, live PayPal credentials/plan/webhook, stable payout encryption key, database, CORS origin and persistent upload storage are configured. The preflight checks configuration format; it does not perform provider or database transactions.

Do not advertise live checkout until TelcoMW and PayPal sandbox/live acceptance tests have been completed against the actual merchant accounts and the bank settlement routes have been confirmed.
