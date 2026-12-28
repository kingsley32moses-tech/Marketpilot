# Acedia Functional QA and Fixes — 14 December 2026

## Source used
Worked from the latest Acedia project ZIP available in the project files:
`Acedia-Conversation-Design-Refinement-2026-12-13(1).zip`.
The archive passed `unzip -t` before editing.

## Confirmed fixes in this pass

### AI Study Partner
- Replaced the single-question/single-answer card with a conversational transcript.
- Added suggested prompts for simple explanations, examples, step-by-step breakdowns and understanding checks.
- Added a compact composer with Enter-to-send and Shift+Enter for a new line.
- Added a thinking state, visible request errors and retry.
- Preserves recent turns within the current Study Room session and sends up to ten bounded prior turns to the tutor API.
- API validates and bounds history, rejects unsupported roles, treats document text as untrusted reference material, caps answer tokens and returns a controlled error if the upstream AI service is unavailable or returns no answer.
- Tutor controls explain when the current page has no readable text.

### Direct-message scrolling
- Fixed an actual scroll-position defect: the Messages page had an unconditional effect that moved the thread to the bottom whenever the message count changed. This overrode the polling logic's attempt to preserve a user's position while reading older messages.
- Auto-scroll is now conditional: initial conversation open and new messages while already near the bottom scroll to the latest message; polling while the user is reading older content does not pull them away.

## Verification performed
- Regression suite: **87/87 passed**.
- Static source audit: **238 checks passed**.
- Role-workflow audit: **67 checks passed**.
- Node syntax checks: `server/src/index.js`, `server/src/db.js`, and `client/src/study-question-quality.js` passed.
- JSX/TSX parser check: **12 files parsed, 0 syntax errors**.
- ZIP integrity: checked after packaging.

## Verification limits
- Vite production build was attempted but could not run because the supplied environment has no installed Vite executable (`vite: not found`). This is an environment/dependency limitation and is not evidence of a Render production failure.
- No live Render URL, PostgreSQL connection, account credentials, or server logs were available in this pass. Therefore real multi-account messaging, database workflows, and the upstream OpenAI call have not been exercised against production.
- The AI Tutor still requires `OPENAI_API_KEY` to be configured in the Render service. The source returns a clear 503 response if it is absent.
- No deployment, GitHub push, production database change, or migration was performed.

## Preservation
- Existing React/Vite and Express/PostgreSQL architecture retained.
- No database schema migration introduced in this QA pass.
- Existing school records, student records, uploaded materials, notes, messages, and permissions were not intentionally altered.
