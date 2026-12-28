# Acedia account separation and optional school linking — 2026-12-28

- School administrator registration remains the only flow that creates a school-owned workspace and an administrator account.
- Student, teacher and parent sign-up creates a separate private personal workspace and preserves the selected role in the users table. These roles do not become school administrators.
- Student sign-up no longer requires an admission number, school identifier or school-issued activation code. Students can create an account first and link a school roster later from Settings using the one-time code issued by that school.
- Teacher and parent sign-up starts with a personal account. School membership is a separate optional action; parent-to-child school verification is only requested when the parent chooses to connect.
- Linking a student account to a school verifies the school-issued roster code and creates a separate school-scoped student identity using the same login credentials. The personal account and its learning history remain separate and unchanged; no workspace or learning-history rows are deleted.
- The Acedia guided walkthrough now uses a stable bottom-anchored panel with a consistent minimum height and no per-step position jump/entrance animation.
- The single manual subscription receiving number is 08880902836 throughout the payment flow and owner payment review UI.

No production database was changed and no deployment was performed.
