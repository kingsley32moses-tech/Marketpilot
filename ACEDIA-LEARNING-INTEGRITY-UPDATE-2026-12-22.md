# Acedia Learning Integrity update — 22 December 2026

## Purpose
Strengthen the existing Study Room and Academic Workspace with evidence that helps teachers understand engagement and identify unusual patterns for fair review. This is not an automated cheating detector and does not issue misconduct findings.

## Added signals
- Study tab visibility changes while a resource journey is active (`tab_hidden`, `tab_visible`).
- A paste action into a timed/recall answer field (`paste_attempt`). Pasting may be legitimate and is not treated as proof of misconduct.
- Resource page changes recorded as informational events (`page_turn`). A different page reached in under eight seconds after the previous page creates a `rapid_page_turn` review signal. This is only a prompt for teacher review; quick navigation can be legitimate.
- Student event submissions are limited to 30 per journey per minute.

## Teacher experience
- Study monitoring lists tab-switch and paste counts, plus review-signal counts.
- A journey evidence review shows the timestamp, page and explanation for each signal.
- Existing class-scope access controls are applied to event review: administrators see their school; teachers see only assigned classes.
- Existing recall answers and shared notes remain available alongside integrity signals.

## Data and privacy
- Events are stored with school, student, material and journey foreign keys, and are removed when their parent records are removed.
- The system does not capture screen contents, keystrokes, clipboard contents, camera, microphone or other apps.
- The system does not attempt to infer AI use or inspect external applications.
- Schools should explain the monitoring to students and parents and apply age-appropriate policies.

## Important interpretation
A tab switch, paste action, short dwell time or quick page turn is not proof of cheating. Teachers should inspect the actual answer, ask a neutral follow-up question, compare independent work over time and give the student an opportunity to explain. Do not automatically punish, lower grades or label students based on these signals.

## Deployment
The new table is created by the existing `initDb()` startup schema routine. No existing study journey, recall, note or academic record is rewritten. Run the regression tests and a production frontend build before deploying. This source change does not itself deploy to Render or alter the live database.
