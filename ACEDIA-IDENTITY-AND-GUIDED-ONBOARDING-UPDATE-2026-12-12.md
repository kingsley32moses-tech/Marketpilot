# Acedia Identity & Guided Onboarding Update — 12 December 2026

## Purpose
This update combines the two requested improvements: a clearer student/parent identity process based on school-held identifiers, and guided onboarding that explains each step and what happens next.

## Student identity
- Student account creation now requires both the school's admission/registration number (or school-registered phone number) and the one-time activation code.
- The backend validates that the identifier and activation-code hash point to the same unclaimed, enrolled school roster record before creating the account.
- Email remains the login identity; school identifiers are used to securely claim the school record.
- The one-time code remains necessary so knowing a student's admission number alone cannot claim the record.

## Parent and teacher accounts
- Parent and teacher accounts are created as personal Acedia accounts first.
- If a school is selected, the registration transaction creates a separate pending school-membership request alongside the personal account.
- Parent requests require the child's admission number or school-registered phone and a matching enrolled student record that has already been claimed by the student.
- If the student record is not yet claimed, the parent account is still created; the response explains that the school must help activate the student record before a parent-access request can be submitted.
- Teacher requests do not grant school permissions until the school administrator approves them.

## Preserving personal workspaces
- Approval of an existing parent/teacher request now creates a separate school-scoped user record using the same email and password hash instead of moving the personal account out of its independent workspace.
- The existing login flow requires a school profile code when the same credentials match more than one workspace. This preserves the separate workspace model using the current tenant structure.
- Parent guardian links attach to the school-scoped parent record, not the personal account.

## Guided onboarding
- Student fields explain where to find the admission number and activation code and why both are required.
- Parent/teacher registration copy explains that personal account creation happens first and school approval is a separate process.
- The final review step explains what happens after submission for each role.
- Added responsive helper text and a concise next-step guidance panel, preserving the existing navy/blue and white design.

## Verification and limitations
- Backend JavaScript syntax checked with `node --check`.
- Frontend JSX syntax checked with the TypeScript JSX parser.
- Database integration and real Render account workflows still require staging/live environment testing.
- Existing email-based login remains unchanged. When an approved user has both a personal workspace and school workspace, they must enter the relevant school profile code at sign-in to select the intended workspace.
