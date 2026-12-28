# Acedia Study Room — Question Quality and Guided Journey Update

## Source project
Implemented on top of `Acedia-Connected-Learning-System-2026-12-13.zip`; no new project was created.

## Changes
- Replaced the previous heading/first-sentence prompt heuristic with a conservative content-grounded question builder in `client/src/study-question-quality.js`.
- Heading-only pages, short topic fragments and sparse text now produce no generated questions instead of forcing weak prompts.
- Question prompts are derived from substantive explanations and recognise definition, sequence, comparison and cause/result structures where the text supports them.
- The generator caps the page at three distinct prompts and does not invent missing details or answers.
- Selecting a question on mobile returns the reader surface into view and opens the existing full-screen question wrapper immediately, instead of leaving the learner on the Questions tab behind the overlay.
- Question answering now uses a one-question-at-a-time journey with progress, Previous, Next and Finish controls. Answers are retained while moving between steps and saved as page-recall evidence when the learner finishes.
- The journey retains the existing timer and pause/resume behaviour. Students can still continue without a forced question when a page does not contain enough explanatory content.
- Added responsive styling for the question journey and focused tests for sparse-page suppression, grounded question types and the mobile step flow.

## Verification
- `node --test scripts/study-question-quality.test.mjs`: passed (4 tests).
- `npm run test:regressions`: passed (72 tests before the final additional mobile-journey assertion; the focused suite passed all 4 after that assertion).
- TypeScript parser JSX/ES module syntax pass for `StudyExperience.jsx` and `study-question-quality.js`.
- `node --check server/src/index.js`: passed.
- Production Vite build was not run successfully: dependencies are not installed in this extracted environment and `npm install` timed out. No claim of a successful production build is made.
- No live database or browser/device test was available in this environment.

## Compatibility and data safety
No database schema, user record, learning record, uploaded document, authentication route or role permission was changed. The update is confined to Study Room client logic, styles, a pure question-builder helper, tests and this report.
