# Acedia school enrolment and onboarding update — 13 December 2026

## Source and architecture
- Continued from `Acedia-Social-Experience-Transformation-2026-12-13.zip`.
- Preserved the React/Vite client, Express API, PostgreSQL schema, school-scoped user identities, existing independent teacher workspaces, membership approvals and verified guardian links.
- Inspected `server/src/index.js`, `server/src/db.js`, `client/src/main.jsx`, and the existing access-approval and teacher-registration implementation notes before editing.

## What changed
- Added nullable `school_student_roster.activation_code_expires_at` through an additive migration. Existing rows and previously issued codes remain valid because a NULL expiry is treated as legacy/unexpired.
- New student activation codes expire after 30 days.
- Added an administrator-only endpoint to regenerate an activation code for an unclaimed, enrolled student record. Regeneration replaces the hash, invalidating the previous code; the raw code is returned only once.
- Student account creation and signed-in roster claiming now reject expired codes.
- The school admissions UI explains the hand-off: the school creates the roster record, copies the code and student identifier, and gives them securely to the student. It explicitly states that automatic SMS/email/WhatsApp delivery is not configured in this source project.
- Added copyable student-facing instructions alongside the one-time code.
- The roster table shows claim status, expiry and an Issue / regenerate code action for unclaimed records.
- The school administrator overview now includes a role-specific onboarding checklist with live class, teacher and student counts plus shortcuts to enrolment and membership approvals.
- Teacher/parent membership requests now create in-app notifications for school administrators. Student account activation also notifies school administrators.
- Student and teacher registration guidance now explains who supplies the code, how teacher requests are approved, and what happens before school access is granted.

## Important workflow
1. School administrator creates a student roster entry and assigns the class.
2. Acedia generates a one-time code, stores only its SHA-256 hash, and sets a 30-day expiry.
3. Administrator copies the code and the matching student identifier and gives them to the student securely (for example, on a printed slip or via the class teacher).
4. Student chooses Student during Get Started, enters the registered identifier and code, and creates their account.
5. Acedia links the account to the roster/class and notifies school administrators in-app.
6. If the code expires or is lost before claim, the administrator can regenerate it. The old code stops working.
7. Teacher selects the school from Get Started and requests membership. The school receives an in-app notification and must approve before a school-scoped teacher account is provisioned.
8. Parent access continues to rely on the existing verified guardian workflow; social/family connections do not grant access to academic records.

## Verification
- Backend syntax checks: passed.
- JSX transpile syntax checks: passed.
- Focused school-enrolment tests: 4 passed.
- Full existing test suite and source/role audits: recorded separately in the release report.
- ZIP integrity: verified after packaging.

## Not claimed / deployment requirements
- No live PostgreSQL database was available; the additive migration and SQL transactions were not exercised against a live instance.
- No configured SMS, email or WhatsApp delivery provider was present. Schools distribute activation codes manually in this release.
- Production Vite build and real Android browser testing were not run because frontend dependencies were not installed in the working environment.
- This phase improves onboarding and enrolment clarity. It does not claim to complete the broader safeguarding, offline-learning, backup/disaster-recovery or full data-protection programme; those require separate implementation and operational decisions.
- No GitHub push, Render deployment or production database modification was performed.
