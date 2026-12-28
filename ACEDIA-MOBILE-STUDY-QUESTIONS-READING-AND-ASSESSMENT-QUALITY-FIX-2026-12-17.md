# Acedia mobile Study Room, question quality and assessment authoring fix

Date: 17 December 2026

## Based on the supplied phone screenshots

- Reworked page-question generation so it no longer emits generic `What is This?` prompts or copies malformed extracted text into a question.
- Question generation now requires substantive explanatory text and a safe, recognisable fact/definition/process pattern. If a page cannot support a clear question, Acedia skips question generation rather than inventing one.
- Kept questions at basic recall level and capped them at two per page.
- Reworded AI Study Partner starter prompts to be more natural and learner-friendly, and clarified how the tutor should support the learner.
- Increased mobile reading typography and the usable reading-page area while retaining the existing book-like visual style.
- Increased mobile notebook editor size, controls and writing space for easier reading and note-taking.
- Improved mobile question-card and tutor composer sizing and tap targets.
- Fixed the Quick Tour final action label and mobile button wrapping (`Open workspace`).
- Added concise teacher-facing guidance beside assignment and quiz authoring fields to encourage clear instructions, class-appropriate difficulty, one skill per question, and unambiguous answer options.

## Preserved

- Existing Study Room session, progress, note, bookmark and recall persistence flows.
- Existing assignment and quiz API/data structures and school/class permission checks.
- Existing role boundaries and database records. No destructive migration was added.

## Validation

- `node --test scripts/*.test.mjs`: 135 passed, 0 failed.
- `npm run audit`: source audit 238 checks passed; role-workflow audit 67 checks passed.
- `node --check server/src/index.js`: passed.
- `node --check client/src/study-question-quality.js`: passed.
- Frontend production build was not run because workspace dependencies (including Vite) are not installed in this environment.
- No live Render deployment, live AI response evaluation or student-device test was performed.
