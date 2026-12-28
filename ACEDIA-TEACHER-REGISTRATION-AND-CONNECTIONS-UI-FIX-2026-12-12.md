# Acedia teacher registration and Connections readability fix

## Changes
- Independent teacher/parent account creation is committed before attempting an optional school membership request. A failed school lookup, duplicate pending request, or parent/student-record mismatch can no longer roll back a successfully created personal account.
- School membership requests are submitted after the personal account exists. Duplicate pending requests are handled without aborting account creation.
- Parent accounts still require a matching enrolled, activated student record before a parent-school request is created. If that record cannot be matched, the parent receives a personal account and a clear next step, without access to student records.
- Teacher accounts remain usable in their personal workspace while school membership is pending.
- The Acedia Connections content panel now uses a light surface with readable navy headings and muted slate supporting text. The dark tab navigation is retained.

## Verification
- `node --check server/src/index.js` passed.
- ZIP integrity checked after packaging.
- Live PostgreSQL registration, production frontend build, and mobile browser verification still require staging deployment; they are not claimed as completed.
