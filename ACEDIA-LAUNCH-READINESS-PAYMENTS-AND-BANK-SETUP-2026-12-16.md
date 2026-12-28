# Acedia launch readiness — payments, settlement and bank operations

Date: 16 December 2026

## Commercial configuration already represented in the application

- Malawi workspace subscription: MWK 200,000 per month.
- International workspace subscription: USD 200 per month.
- Malawi affiliate reward: MWK 75,000 after the first full subscription payment is verified.
- International affiliate reward: USD 75 after the first full subscription payment is verified.
- Affiliate payouts are manual. Acedia does not automatically send bank or mobile-money transfers.

## Payment routes and launch safeguards

### Malawi — TelcoMW / MWK

- Accept TNM Mpamba and Airtel Money through the `wallet` channel; TelcoMW identifies the operator from the payer's number.
- Visa checkout is offered through TelcoMW's `card` channel only if enabled on the merchant account.
- The API amount is MWK 50–750,000; Acedia's current MWK 200,000 monthly plan is within that documented range.
- Acedia sends a unique server-generated reference and HTTPS IPN URL. The IPN is only a signal: Acedia queries TelcoMW's status endpoint and activates access only for `PD` (paid).
- TelcoMW's documented status response confirms reference and `payment_status`, but its example does not include amount or currency. Acedia binds the requested amount to the server-created payment intent and compares amount/currency strictly if the provider returns those fields. Never change this to trust the browser or callback query alone.
- TelcoMW says Visa settlement can take 2–3 minutes; the customer should be able to check status again rather than paying twice.
- TelcoMW's published gateway pricing describes a 3% transaction commission for the third-party gateway route. Confirm the actual merchant contract, settlement cycle, fee and bank destination with TelcoMW before pricing your net revenue.

Official docs: https://telcomw.com/docx/payments, https://telcomw.com/docx/payments-receive, https://telcomw.com/docx/payments-receive-status, https://telcomw.com/docx/payments-ipn, https://telcomw.com/pricing

### International — PayPal / USD

- Acedia only offers PayPal checkout for a USD subscription.
- Before creating checkout, the server retrieves the configured PayPal plan and verifies that it is active, monthly, USD and matches the workspace's exact configured subscription price.
- The webhook signature must verify successfully. Browser return/approval is not proof of payment.
- The completed sale is matched to the Acedia subscription and exact USD price. Both old and current PayPal amount field formats are accepted.
- A unique provider receipt prevents the same sale from extending access twice, even if PayPal retries it with a different event ID.
- PayPal's current Malawi Receive Funds and Automatic Transfer Agreement (updated 22 September 2026) lists Malawi. It says eligible accounts must link and verify a US bank account or Visa credit card; received payments are subject to an initial 30-day hold and automatic transfer to the linked instrument. Confirm the actual account's current eligibility and withdrawal destination inside PayPal before launch.
- The same agreement currently lists 4.9% + a fixed fee for monthly commercial volume up to USD 3,000; the USD fixed fee shown is USD 0.30. Confirm the account's actual fee schedule and include fees in margin calculations. For a USD 200 payment, that example rate would be USD 10.10, leaving USD 189.90 before any other adjustments.
- PayPal-originated affiliate commissions are held for 30 days before an affiliate can request payout, reflecting the documented Malawi payment hold. TelcoMW-paid commissions are available once verified as PD. An owner can void an unpaid commission with a retained reason if a refund/reversal is confirmed.

Official terms: https://www.paypal.com/tz/legalhub/paypal/recpymt-full?locale.x=en_TZ

## Render environment variables

Set secrets in Render's environment settings. Do not commit them, put them in screenshots, or send them in chat.

Required for launch:

- `DATABASE_URL` — production PostgreSQL connection string.
- `JWT_SECRET` — at least 32 random characters.
- `CLIENT_ORIGIN` — exact public HTTPS website origin, no trailing slash.
- `PUBLIC_API_URL` — public HTTPS API origin.
- `TELCOMW_API_KEY` — private TelcoMW API key.
- `TELCOMW_API_BASE=https://oneclient.telcomw.com`.
- `TELCOMW_IPN_URL=https://YOUR-API-HOST/api/payments/telcomw/ipn` — must be publicly reachable and no longer than 100 characters.
- `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` — live PayPal REST app credentials.
- `PAYPAL_PLAN_ID` — active monthly USD 200 plan ID.
- `PAYPAL_WEBHOOK_ID` — ID of the webhook registered against `https://YOUR-API-HOST/api/payments/paypal/webhook`.
- `PAYPAL_API_BASE=https://api-m.paypal.com` — live API host, not sandbox.
- `PAYOUT_DETAILS_ENCRYPTION_KEY` — 32 random bytes encoded as base64 or 64 hex characters. Generate a base64 key with `openssl rand -base64 32`. Keep it backed up securely and stable; changing it without a controlled re-encryption migration makes existing encrypted payout destinations unreadable.
- `REQUIRE_LIVE_PAYMENTS=true` — enable only when every required provider secret and callback is configured.
- `UPLOAD_DIR=/var/data/uploads` — persistent Render disk path (or the actual mounted persistent path).

Keep `PAYPAL_API_BASE=https://api-m.sandbox.paypal.com` while testing only. The production launch gate rejects sandbox mode when `REQUIRE_LIVE_PAYMENTS=true`.

## Bank and payout operating model

1. Open/verify an Acedia business bank account suitable for the currency and settlement routes you will actually receive. Confirm the legal account name, supported currencies, incoming transfer fees, international wire fees, and whether the bank accepts PayPal's linked instrument requirements.
2. Ask TelcoMW to confirm the merchant settlement destination, settlement frequency, fees, refund procedure, and how to reconcile its merchant dashboard to the bank statement.
3. Confirm the PayPal account country, business verification, linked withdrawal instrument, automatic-transfer schedule, hold status and fees. Do not assume PayPal balance is immediately withdrawable.
4. Use the new Platform Admin → Platform Finance → Bank Reconciliation register to record provider settlement deposits only after they appear on the statement. Record provider, bank/account label, currency, gross amount, provider fee, net amount, date and statement reference. This is a manual reconciliation log, not a live bank connection and not additional revenue. Provider fees entered here flow into platform expenses so net recorded figures include them.
5. Affiliate bank/mobile-money transfers remain manual. Verify the destination with the affiliate, send the transfer through the bank/provider, and only then mark the commission paid with the real transaction reference. Payout destination details are encrypted at rest when the encryption key is configured.
6. Do not store full bank account numbers in ordinary finance notes. Use the secure affiliate payout destination field for affiliate destinations and a bank account nickname for settlement logs.

## Required end-to-end acceptance tests before public launch

- TelcoMW sandbox/test payment: create wallet request, approve on test handset/account, receive IPN, verify provider `PD`, check exact workspace activation, payment ledger row and single affiliate commission.
- TelcoMW missed IPN: use Check status and confirm one payment record and one subscription extension only.
- TelcoMW Visa: confirm hosted checkout link and 2–3 minute settlement/status retry behavior on the actual merchant account.
- PayPal sandbox: create the USD plan, approve subscription, send signed webhook, verify exact amount/currency, subscription activation, payment record and affiliate hold date.
- PayPal negative tests: wrong plan price, inactive plan, non-USD plan, wrong amount, invalid webhook signature, duplicate event ID and duplicate sale under a different event ID must never grant extra subscription time.
- Affiliate: verify a TelcoMW commission is requestable after verified PD; a PayPal commission is not requestable before its available date; verify request, owner payout, bank reference, and voiding an unpaid commission with a reason.
- Finance: compare provider dashboard totals, provider fees and actual bank deposits; record a settlement once; reject duplicate bank statement references; verify void actions retain actor/reason.
- Security: confirm ordinary school admins cannot access platform finance or affiliate management; confirm secrets never appear in API responses or logs; confirm encrypted payout details can be read only by the affiliate owner and platform owner.
- Mobile QA: run payment checkout, status refresh and affiliate payout views on Android and a narrow browser viewport.

## Current implementation boundaries

- Acedia records verified provider receipts and a manual bank settlement register. It does not directly connect to a bank API or initiate bank withdrawals.
- Acedia does not automatically refund a customer. Complete a refund in the provider dashboard first, then record it in finance and void any unpaid affiliate commission that should no longer be payable.
- Acedia has not been deployed to Render, has not run a live provider transaction, and has not connected to the production database as part of this work.
- Do not open public payment checkout until the provider credentials, exact PayPal plan, TelcoMW merchant account, receiving/withdrawal instruments, and live webhook callbacks are verified end to end.
