# Acedia Connected Learning System — implementation report

Date: 13 December 2026
Source: `Acedia-Teacher-Registration-Connections-UI-Fix-2026-12-12.zip`

## Source inspection

The release candidate is an existing React 18 / Vite client, Express 4 API and PostgreSQL `pg` persistence layer. Database creation and compatibility upgrades are handled by additive, idempotent statements in `server/src/db.js`. Authentication and role checks are centralized in the existing Express middleware. The project already contained substantial learning functionality, including:

- A Study Room reader with server-backed reading progress, notes, bookmarks, resource-linked study journeys, recall answers and focus sessions.
- A distinct Course Room for teacher-published courses and ordered lessons.
- Study tasks, student evidence submissions, teacher review and grade-scale configuration.
- Evidence-based academic mastery from marked assignments, quizzes and published examination results.
- Teacher intervention cases and verified guardian links / Parent Portal overview.
- Existing school-scoped material visibility, moderation, uploads, thumbnails and saved resources.

The implementation reuses those systems rather than replacing them.

## Changes made

### Study Materials and teacher distribution
- Added optional `topic`, `academic_year` and `purpose` metadata to materials. Existing rows receive safe defaults; original uploaded files are not modified.
- Added `material_assignments` to distinguish teacher-assigned resources from optional recommendations.
- Teachers and administrators can distribute a resource to an authorised class or an individual student from the existing material cards.
- Assigned/recommended status is visible in the material card. Resource purpose and academic year are also displayed.
- Student-facing material queries include assigned resources. A private resource becomes accessible only to the assigned student and, where the guardian link is verified, that student's parent.
- Added a distribution list API and deletion of an assignment link without deleting the underlying material.
- Student and verified-parent notifications are generated when teachers distribute resources.

### Learning follow-up
- Teacher intervention cases can optionally link a support resource.
- Linking a resource assigns it to the student, makes it available in Study Room and notifies the student.
- A verified parent receives a general learning-support notification. Parent-facing records do not expose intervention notes or personal study notes.
- Existing intervention ownership and class permissions remain in place.

### My Progress and class monitoring
- Added server-side resource-open events for students.
- My Progress now distinguishes materials opened, materials with saved reading progress, completed resource study sessions and cumulative last-page positions.
- The UI explicitly states that opening or reading a resource is not proof of understanding. Existing assessment-backed mastery calculations remain unchanged.
- Added an authorised class-level overview for teachers and administrators: student counts, task status totals, resource distributions, reading activity, completed study sessions, explicitly opened support cases and marked assignment summaries.
- Individual student profile selection remains available for authorised staff. Class summaries do not expose private student notes.

### Parent workspace
- The verified-child overview now includes teacher-assigned and recommended resources.
- Parents can open resources distributed to their verified children, but cannot access the child's personal notes or intervention notes.
- Existing guardian verification checks remain required.

### Preserved boundaries
- Study Room remains the independent study and revision space.
- Course Room remains the teacher-structured course and lesson space.
- The existing navy/white styling is retained; no forest-green theme was introduced.
- No existing user, student, assessment, course or material records were deleted or rewritten.

## Files changed

- `server/src/db.js`
- `server/src/index.js`
- `client/src/main.jsx`
- `client/src/LearningProgress.jsx`
- `client/src/TeacherPlanning.jsx`
- `client/src/style.css`
- `client/src/learning-progress.css`
- `package.json`
- `scripts/connected-learning.test.mjs` (new)

## Validation performed

- Backend JavaScript syntax checks: passed.
- JSX syntax parsing using the environment's installed TypeScript parser: passed for `main.jsx`, `LearningProgress.jsx`, `TeacherPlanning.jsx` and `StudyExperience.jsx`.
- Connected Learning focused source-contract tests: 7 passed.
- Full regression suite: 69 passed, 0 failed.
- Source audit: 238 checks passed.
- Role-workflow audit: 67 checks passed.
- ZIP integrity will be verified on the final archive.

## Not verified

- The Vite production build was attempted but could not run: the environment returned `vite: Permission denied`. The archive did not include installed dependencies; an npm install attempt was interrupted by the execution environment before dependencies became available.
- No PostgreSQL connection or production database credentials were available, so the additive migrations and SQL workflows were not executed against a live database.
- No authenticated student, teacher, administrator or parent browser sessions were available for end-to-end role testing.
- No physical Android or desktop browser test, upload persistence drill, or deployment test was performed.

The checks above are static/source tests, not proof of live production behaviour. No GitHub push, Render deployment, production database mutation or secret change was performed.

## Rollback

The prior release-candidate ZIP remains the code rollback point. The new database work is additive: it adds nullable/defaulted material metadata, new learning activity/distribution tables and one nullable intervention-resource reference. Reverting the code does not require deleting existing records or original files. The new tables/columns can remain unused safely until a separately approved database cleanup is considered.
