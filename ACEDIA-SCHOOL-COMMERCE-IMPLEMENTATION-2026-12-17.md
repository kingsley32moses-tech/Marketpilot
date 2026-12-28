# Acedia School Commerce — implementation report

Date: 17 December 2026

## Source baseline

Built on the latest supplied Acedia source package: `Acedia-Mobile-Study-Questions-Reading-and-Assessment-Quality-Fix-2026-12-17.zip`.

This is an additive extension of the existing application. It reuses `learning_courses`, `learning_course_lessons`, `live_meetings`, `users` and `schools`. It does not replace the existing course authoring system, meetings, subscription payments, student fees or affiliate system.

## Implemented in this release

- New School Commerce and Course Marketplace workspace pages, with responsive mobile styling.
- School storefront enable/pause control.
- Course listings linked to existing published Course Room courses; school and teacher ownership checks are enforced server-side.
- Public-to-authenticated-user marketplace discovery for published public listings.
- Server-priced purchase requests; browser-supplied amount and currency are ignored.
- Free course enrolment and paid orders held awaiting manual bank-transfer reconciliation.
- Buyer payment-reference submission and administrator-only verification. A paid course enrolment is granted only after verification.
- Enrolment-gated course-content API for purchased marketplace courses.
- School-scoped orders, enrolments, ledger entries and audit records.
- School bank-transfer instruction setup. It deliberately does not collect online banking passwords, PINs or API secrets.
- Existing live meetings can be assigned an admission price, currency, visibility and capacity. Free or paid registrations are recorded. Paid access is blocked until a school administrator verifies the transfer and issues admission.
- Public live-session registration can be used by learners from another school. The existing meeting join route now permits an external learner only when a public session admission is recorded.
- Platform-owner commission setting (0–30%, default 0%) and an aggregate commerce monitoring endpoint/panel. School-level finance details are not exposed in the owner provider-status list.
- Additive startup schema plus a standalone SQL migration file.
- Automated static regression coverage for the new commerce controls.

## Important limitations — not production-complete yet

The following were not represented as working integrations in this release:

1. School-owned PayPal Business checkout and PayPal webhook verification.
2. Direct school-owned TelcoMW, Airtel Money or TNM Mpamba checkout/IPN verification. Existing TelcoMW and PayPal credentials are for Acedia platform subscriptions and must not be reused as if they belonged to each school.
3. Card gateway onboarding and automated settlement.
4. Automated bank API connection, payouts, refunds, dispute handling and provider reconciliation.
5. A complete net-earnings/payout workflow and teacher revenue-sharing allocations.
6. Email/SMS reminders and purchase notification automation.
7. Session recording and independently verified screen-sharing infrastructure.
8. Full purchased-course integration into the existing Course Room and My Progress tracking. A secure purchased-content viewer is included in School Commerce, but the lessons do not yet feed the existing Course Room progress model.
9. Full public live-session purchasing UI for every external account type and an end-to-end external-learner Jitsi acceptance test.
10. Automated course capacity enforcement beyond the currently stored listing field; maximum enrolments is stored but the purchase path still needs the final transactional cap enforcement.

Manual bank transfer is an interim real payment workflow: the school publishes its own receiving instructions, the learner submits the transfer reference, and the school administrator verifies the deposit against its actual bank/mobile-money statement before access is granted. It is not an automated gateway.

## Database and deployment

- `server/src/db.js` adds idempotent `CREATE TABLE IF NOT EXISTS` commerce tables to the existing startup initializer.
- `server/migrations/20261217_school_commerce.sql` contains the additive migration for controlled database rollout.
- No destructive table drops or data resets are included.
- Apply the migration to a staging PostgreSQL database first, then deploy the matching server/client build. Production database migration and Render deployment were not performed in this environment.

## School setup — interim manual transfer route

1. Sign in as the school administrator and open **School Commerce**.
2. Enable the storefront in the Overview tab.
3. Open **Payment setup** and enter the bank/provider display name, account label and learner-facing payment instructions. Do not enter online banking login credentials or PINs.
4. Publish an existing published Course Room course under **Sell courses**. Set price and currency. A zero price creates free enrolment.
5. Learners from any school can find a public listing in **Course Marketplace** and request enrolment.
6. For paid orders, learners follow the school instructions and submit the transfer reference. The school administrator must reconcile the actual incoming payment and then use **Verify transfer**. Only then is the course enrolment activated.

## Paid live session setup

1. Schedule the meeting in the existing **Live Sessions** workspace.
2. Open **School Commerce → Live teaching** and set the admission price, currency and visibility for that scheduled meeting.
3. A public session appears in the Live lessons discovery view. A learner registers; free admission is issued immediately. Paid admission waits for a transfer reference and school verification.
4. The existing meeting join API checks admission before returning classroom credentials. External public-session learners are admitted only when the matching admission is present.
5. Production video requires a secured Jitsi deployment and valid `JITSI_DOMAIN`, `JITSI_APP_ID`, `JITSI_APP_SECRET` and `JITSI_APP_AUDIENCE` configuration. Do not use `meet.jit.si` as a production classroom host.

## Platform owner commission

Open the separate `/platform-admin` owner workspace. The **School commerce activity** panel shows aggregate order/provider/session counts and sanitized provider statuses. **Platform commission** sets the percentage applied to newly verified school commerce course/live sales. It defaults to 0%. The commission is recorded separately from gross sale entries; changing the rate does not rewrite older entries.

## Environment variables

No new merchant secrets are required for the manual transfer path. Existing platform subscription variables such as `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_PLAN_ID`, `PAYPAL_WEBHOOK_ID`, `TELCOMW_API_KEY` and `TELCOMW_IPN_URL` continue to serve Acedia's platform subscription checkout only. They do not activate school-specific commerce checkout.

For production live video, configure the secured Jitsi variables listed above. Keep all secrets in Render environment settings, never in source code or chat.

## Validation record

- `npm run test:regressions`: 140 tests passed, 0 failed (includes 8 new school-commerce tests).
- `npm run audit`: source audit passed (238 checks); role-workflow audit passed (67 checks).
- `node --check server/src/index.js`: passed.
- `node --check server/src/db.js`: passed.
- TypeScript JSX syntax parse for `client/src/main.jsx` and `client/src/SchoolCommerce.jsx`: passed.
- Production Vite build: not run successfully because project dependencies are not installed in this environment (`vite` unavailable). No `npm install` completion was available for this build.
- PostgreSQL migration execution, live provider tests, Render deployment, real payment reconciliation and live Jitsi tests: not performed. No staging database or merchant/Jitsi credentials were supplied.

## Release status

This is a tested code-level commerce foundation and manual-verification workflow, not a certified complete production school-commerce platform. Keep paid public checkout limited to the manual-transfer process until provider integrations, Course Room UI handoff, capacity enforcement, refund/payout operations and the remaining end-to-end tests are completed.
