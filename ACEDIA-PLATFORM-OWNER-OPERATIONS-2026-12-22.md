# Acedia Platform Owner Operations — 22 December 2026

## What changed

The existing platform-owner console now includes a dedicated People, Schools & Payments control centre.

### Account directory
- Lists all account records in the `users` table.
- Separates school administrators, teachers, students and parents.
- Shows account name, email, role, school association, school code, account ID and registration date.
- Supports text search, role filtering and school filtering.
- Does not return password hashes or authentication secrets.

### School directory
- Lists every row in `schools`, including workspaces that do not yet have a `school_subscriptions` row.
- Shows workspace type, contact email, school code, country, registration date, account counts by role, subscription status, plan, amount, dates and trial end where available.
- Provides a shortcut to the accounts associated with a school.

### Payment approval queue
- Shows outstanding manual mobile-money payment references.
- Only requests with submitted payment details can be verified from the dashboard.
- The owner must confirm that the actual receiving wallet shows the payment.
- Verification rejects incomplete payer details and reported amounts that do not match the requested subscription amount.
- Successful verification records the payment and activates the workspace for one month in a database transaction.
- A reference that has only been issued, but whose payment has not been reported, cannot be verified or activated.

### Manual access grant
- A separate owner-only action can grant a school workspace access for 1–365 days.
- Requires a reason and records it in the subscription notes with the owner identity.
- It is explicitly distinguished from payment verification and must not be used to represent an unverified payment as received.

## Security and scope
- All new API routes use the existing `platformAuth` middleware.
- The directory excludes password hashes and other authentication secrets.
- School and user records are read-only from the new directory; this update does not add user deletion or role-editing controls.
- The new UI is part of the existing `/platform-admin` owner console.
- This is a source update. It does not modify the live Render service or production database until deployed.

## Verification performed
- Backend `node --check` passed.
- Frontend JSX syntax transpilation passed using the installed TypeScript compiler.
- Four new targeted platform-owner directory tests passed.
- The older manual-payment test file still has five failing assertions against existing source behaviour/text; those failures are not represented as passing. The focused owner-entry and platform-finance checks passed.
- A full Vite production build was not run because Vite dependencies are not installed in this environment.
