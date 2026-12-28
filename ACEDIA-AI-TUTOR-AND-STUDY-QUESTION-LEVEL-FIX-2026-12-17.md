# Acedia AI tutor and study-question level fix — 17 December 2026

## Changes
- AI tutor now retrieves the signed-in student's same-school class label and uses it only as a starting point for instructional level.
- Tutor instructions require simple language, short explanations, immediate definitions for unfamiliar terms, small worked steps, one manageable check-for-understanding question at a time, and supportive remediation after an incorrect or uncertain answer.
- Tutor is instructed not to assume prerequisite knowledge, jump to advanced/trick questions, or ask questions unsupported by the current page or prior explanation.
- Page recall prompts now require substantive explanatory text and produce at most two beginner-friendly recall prompts.
- Recall prompts prefer direct definition, sequence, or stated-reason questions. Headings, short fragments and sparse pages produce no questions.
- Added regression tests for low-level question wording, sparse-page suppression, class-level tutor context and adaptive tutor instructions.

## Validation
- Focused study-question and tutor tests: 7 passed.
- Server JavaScript syntax check: passed.
- Source audit: 238 checks passed.
- Role-workflow audit: 67 checks passed.
- These are source-level checks. A production build, live AI response evaluation and live database test still need to be run in the deployment environment.
