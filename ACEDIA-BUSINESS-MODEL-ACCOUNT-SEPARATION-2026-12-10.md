# Acedia account and subscription separation — 10 December 2026

## Implemented in this source update

- Independent teacher registration is available from Get Started, alongside joining an existing school.
- An independent teacher receives a private Acedia workspace marked `is_independent`, plus a private learner class for course authoring.
- The workspace receives a pending `Independent Teacher Monthly` subscription record using the existing MWK 200,000 default.
- Independent teachers can view and manage only their own workspace subscription through the existing TelcoMW / PayPal checkout endpoints.
- Independent teacher Course Studio API access is blocked until that workspace subscription is active.
- School-affiliated teachers remain covered by their school's subscription and are shown a no-separate-payment message.
- Students retain personal Study Room APIs, study sessions, notes, bookmarks, progress and permitted material-reading endpoints when a school's institutional subscription is inactive.
- Teacher-published Course Room APIs remain behind the school's active institutional subscription.
- Platform subscription administration now includes independent-teacher workspaces while excluding independent student/parent personal spaces.
- Existing school accounts, uploaded documents, and database records are not intentionally deleted or rewritten.

## Existing model retained

- School subscription default: MWK 200,000 per month.
- Independent teacher subscription default: MWK 200,000 per month.
- Student and parent personal accounts do not receive a separate Acedia platform subscription.
- The independent teacher amount is a configurable default, not market validation that teachers will accept that price.

## Important limitations still requiring a separate implementation

- Independent teacher student invitation/enrolment and learner-facing course distribution are not complete in this update. The private learner class is created so the existing Course Studio can author within the isolated workspace, but a complete external learner onboarding flow still needs to be built.
- A teacher who already has a school account cannot yet switch between school and independent workspaces under one unified identity. The current account model still uses a selected school/workspace at sign-in.
- The school institutional value dashboard (school-wide analytics, usage reporting and management outcomes) has not been redesigned here; this update focuses on account boundaries, subscription enforcement and free student Study Room access.
- No live PostgreSQL migration or payment-provider transaction was run. Existing subscription tables and payment flows are reused; live configuration and callbacks must be tested in a staging environment.

## Verification

- Server syntax checks: passed.
- Regression tests: 38 passed.
- Source audit: 225 checks passed.
- Role-workflow audit: 67 checks passed.
- Client production build: not run successfully because dependencies could not be installed in this environment (`vite: not found`; npm installation timed out).
- Live database, TelcoMW, PayPal, and Render deployment: not tested.
