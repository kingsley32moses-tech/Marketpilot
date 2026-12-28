# Acedia guided payment and inactive access update — 21 December 2026

## Included changes

- New school registrations receive a 14-day free trial. Still-running, non-independent school trials that were created under the former seven-day policy are extended to 14 days from their original start; expired trials are not restarted. Independent teacher trials remain seven days.
- The subscription page now uses a guided payment journey: start payment, receive a generated Acedia reference and payment instructions, send funds to the single receiving number `08880902836`, then submit payer details and wait for manual verification.
- The customer confirmation form asks for sender full name, sender phone number, sending method, exact amount and (for bank-to-wallet) bank name. Transaction ID is optional.
- The platform-owner payment queue displays the payer details. Owner verification can proceed without a transaction ID after the actual receiving wallet has been checked. The owner may record the transaction ID if available.
- `/auth/me` now exposes a server-derived subscription-access flag. Unactivated/expired school features are greyed out in the navigation and dashboard shortcuts. Students retain permitted personal Study Room and My Library access; school administrators and independent teachers can reach their subscription page.
- School roster and enrolment instruction panels use a lighter, more compact mobile-friendly Acedia surface.

## Verification

- Backend syntax check: passed.
- Static source and role-workflow audit: passed (67 role-workflow checks).
- JSX parse/transpile check using the installed TypeScript compiler: passed.
- Existing regression suite plus new payment/access tests: 149 passed.
- Frontend production build: not completed. Dependency installation timed out in this environment, so do not deploy until `npm install` and `npm run build` complete successfully in the deployment environment.
- No live database or hosted website was changed. The additive schema changes run through Acedia's existing database initialisation/migration process on server startup.

## Payment safety

The customer-entered transaction ID is not treated as proof of payment. Acedia leaves the request pending until the platform owner checks the receiving wallet and manually approves it. Never collect mobile-money PINs, OTPs, passwords or bank login credentials.

## School-member payment access refinement — 21 December 2026

- Any authenticated member of a regular school workspace (school administrator, teacher, student or parent) can open the subscription page, start a school payment reference and submit the payment confirmation on behalf of the school. This does not create individual student/teacher/parent billing.
- Independent-teacher workspaces remain restricted to their owner/teacher account.
- Payment initiation and reporting endpoints are exempted from the inactive-subscription feature gate so an expired workspace can still arrange renewal.
- Only the platform owner can verify the actual receiving-wallet payment and activate the subscription. School members cannot approve their own payment.
- Student and parent subscription views show the school's plan and payment-request status, but do not expose another payer's sender phone/name or school finance history.
- The Subscription destination is available in student and parent navigation; inactive members are routed there rather than being told to contact an administrator just to initiate payment.

## Latest verification

- `node --check server/src/index.js`: passed.
- `npm run test:regressions`: 149 tests passed.
- Frontend production build was not run because project dependencies are not installed in this working environment. Run `npm install` and `npm run build` before deployment.
- No hosted website or production database was changed in this session.
