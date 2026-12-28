# Acedia Study Room / Course Room separation

## Purpose
The student Course Room previously mixed two experiences: teacher-published courses and automatic guided reading pathways generated from ordinary library documents. The latter duplicated the independent document-reading experience already provided by Study Room.

## Changes
- Course Room now lists and opens only teacher-published courses from `/api/courses`.
- Removed the student Course Room's PDF/DOCX/text document extraction pathway and its guided source-reading player.
- Kept the teacher-published course curriculum, lesson types, learning objectives, ordered lesson navigation, reflection, completion and course progress display.
- Added a clear Course Room identity and a Study Room guidance panel explaining where independent reading, notes, revision and the 2X method belong.
- Removed the unused `materials` prop from the student Course Room route.
- Legacy `?course=document-*` URLs are cleaned from the address bar instead of reopening a duplicate document reader.
- Teacher Course Studio document import and the shared library resources remain unchanged. No document files, student records, database tables or progress records were deleted.

## Boundaries
- Study Room remains the independent reading/revision workspace.
- Course Room remains the teacher-structured learning workspace.
- Both can refer to the same underlying library resources, but their student interfaces and workflows remain distinct.

## Validation
Regression tests and source/role audits are run after this change. A production browser build and live Render/database verification require dependency installation and deployment access; neither is claimed here.
