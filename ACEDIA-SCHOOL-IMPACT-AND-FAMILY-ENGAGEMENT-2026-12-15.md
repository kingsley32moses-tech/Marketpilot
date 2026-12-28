# Acedia School Impact and Family Engagement Update — 15 December 2026

## Purpose
Make Acedia's institutional value more visible by turning existing school records into useful, reviewable signals for administrators and teachers, while giving parents a concise weekly view of recorded learning activity.

## Implemented

### 1. School Impact & Action report
- Extended the existing authenticated `/api/reports` response with an `impact` section.
- Attendance summary covers the last 30 days and reports the attendance rate from recorded present/late versus present/absent/late entries. Excused records are excluded from the denominator.
- Study participation counts distinct students and recorded sessions over the last 7 days, combining manual study sessions and completed focus sessions.
- Student support summary reports open, overdue-for-review and resolved intervention cases.
- Follow-up suggestions identify students with at least three recorded absences in the last 30 days, or no recorded study activity for 14 days. New accounts younger than 14 days are excluded from the no-study signal.
- Follow-up signals are explicitly described as prompts for human review, not diagnoses or proof of poor performance.
- Teacher report data remains restricted to assigned classes; intervention details remain scoped to the teacher's own authorised cases.
- The report provides a direct link from each follow-up row to that student's existing progress profile.

### 2. School/teacher Overview academic pulse
- Added a compact summary for attendance, active learners, open support cases and assessment average.
- Added a direct action to open the detailed impact report.

### 3. Parent weekly learning snapshot
- Parent Portal now summarises the selected child's recorded study sessions, study time, assignments submitted and teacher-approved study tasks over the last 7 days.
- Shows subjects found in recorded study activity.
- Explains that recorded activity is not itself proof of mastery and encourages parent/teacher discussion.
- Uses aggregate queries inside the already verified parent-child detail response, avoiding under-counting from the detail tables’ display limits; no new data access route or permissions were added.

## Data and safety
- No new database tables or migrations.
- No changes to authentication, school membership, guardian verification, subscription logic or existing records.
- No automatic messages, punitive flags or automated student labels are created.
- All figures are calculated from existing school-scoped records.

## Verification
- Regression suite: 100 tests passed, including the new school-impact and parent-summary checks.
- Source audit: 238 checks passed.
- Role-workflow audit: 67 checks passed.
- `node --check` passed for server source and database initializer.
- TypeScript JSX parser passed for `client/src/main.jsx` and `client/src/TeacherPlanning.jsx`.
- CSS brace balance verified.
- No live PostgreSQL integration, browser QA, Vite production build or Render deployment was performed in this environment.
