# Acedia Connections and School Membership Update — 12 December 2026

## Scope
This update adds an Acedia-native people connection workflow and a school-managed student roster that does not require the school to create a login for every student.

## Connections
- Added a school-scoped `user_connections` table with friend/family request types and pending/accepted/declined/cancelled states.
- Added authenticated APIs to list connections, send requests, accept/decline requests, and remove/cancel a connection.
- Added canonical low/high user IDs and a unique school-scoped pair index so reverse-direction duplicate requests cannot create two relationships.
- Discover now shows minimal profile identity (name, role and avatar only) and lets users open a small profile view before connecting.
- Added Discover, My connections, Requests and Family views.
- Family requests are limited to student-parent pairs. Accepting a family connection does not grant Parent Portal, guardian, academic or school-record access; verified guardian links remain separate.
- Existing student/teacher visibility rules for class scope and verified parent links are preserved.

## School-managed student roster
- Added `school_student_roster` for school records created before the student has an Acedia login.
- Admins can add a student using full name and either an admission number or phone number, optionally assigning a class.
- No email address, password or direct contact is required to create the roster record.
- The school receives a one-time activation code to pass securely to the student. Only a SHA-256 hash is stored.
- A signed-in student account belonging to the same school can claim the record. The claim endpoint is rate-limited, locks the record, prevents reuse and updates class placement.
- The existing immediate account-creation admission flow remains available as an optional path.

## Privacy boundaries
- Discovery is limited to the authenticated user's school and the existing role/class visibility rules.
- Search results and profile previews do not expose email addresses, phone numbers, class records or academic results.
- Friend/family connections do not change school membership or guardian permissions.
- The school roster's phone/admission identifier is visible only to authorised school administrators.

## Verification
- Backend JavaScript syntax checks: passed.
- Database initializer JavaScript syntax check: passed.
- JSX parser check using the installed TypeScript parser: passed.
- Source audit: 227+ checks (see generated run output; static only).
- Role workflow audit: 67 checks (static only).
- Regression suite: 62 tests passed.
- Frontend production build was not run: dependency installation timed out in this environment.
- No live PostgreSQL/Render integration test was possible here.
