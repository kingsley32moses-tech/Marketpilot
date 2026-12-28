# Acedia Study Notebook Upgrade — 13 December 2026

## Scope

This update upgrades the student note-taking experience inside the existing Study Room. It is additive and preserves the existing page-based `resource_study_notes` and `resource_study_bookmarks` workflows.

## Student experience

- Adds a personal Study Notebook alongside the existing quick page-note box.
- Supports independent notes and notes linked to a learning material and page reference.
- Organises entries as general notes, topic notes, chapter summaries, formula/key-point notes, questions to ask, and reflections.
- Supports subject, topic, comma-separated tags, favourites, notebook search, and category/favourite filtering.
- Provides a lightweight editor with bold, italic, headings, bullets, numbered lists and checklist insertion.
- Preserves quick page notes and their existing optional teacher-sharing behaviour.
- Notebook entries can be explicitly shared with a teacher; private entries are excluded from teacher review queries.
- Mobile Study Room labels the Notes destination as Notebook and retains the single-column mobile panel.

## Backend and privacy

- Adds `student_study_notebook_entries` with school and student ownership, optional material/page references, category, subject, topic, tags, favourite state, explicit teacher-sharing flag and timestamps.
- Adds student-only list/create/update/delete APIs. Every read and mutation is scoped to the authenticated student's school and account.
- Validates categories, bounded text lengths, page references and access to linked learning materials.
- Teacher review can retrieve notebook entries only when the student explicitly enabled `shared_with_teacher`, and only through the existing authorised study-journey review route for a teacher's assigned class.
- Parent access is not added. Private notes remain private.
- Existing page notes, bookmarks, uploaded learning materials, and student records are not rewritten or deleted.

## Migration safety

The database initializer creates the new table and indexes using additive `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` statements. It adds the optional page reference with `ADD COLUMN IF NOT EXISTS`. No existing table is dropped and no existing note rows are migrated destructively.

## Verification

- Backend syntax checks: passed.
- JSX parser checks for StudyExperience, main workspace and AcademicWorkspace: passed.
- Full existing and new Node test suite: 77 tests passed.
- Source audit: 238 static checks passed.
- Role-workflow audit: 67 static checks passed.
- Database migration was reviewed statically; no live PostgreSQL instance was available for execution.
- Production Vite build and live Android browser testing were not performed in this environment because project dependencies are not installed in the supplied source directory.
