# Acedia access approval and login update

## Policy changes
- Students no longer self-apply to a school using a name or editable profile details. A school first creates an enrolled roster record and issues a one-time activation code. The student uses that code to create an account directly in the correct school and claim the roster record.
- Teachers and staff can submit school membership applications. A school administrator must approve the application before the account is created or an existing account is moved into the school workspace.
- Parents must provide the child's school admission number or registered phone number. The identifier must match an enrolled, already-claimed student roster record. The school administrator reviews the parent application; approval creates a verified guardian link to that exact student account.
- Parent and friend connections remain distinct. A social connection does not grant academic or school-record access.
- Login now checks the supplied password against matching email accounts. If one password matches multiple school workspaces, the user is asked for the school profile code; this avoids falsely rejecting a valid credential pair while preserving workspace selection.

## Database change
The database initializer adds `membership_requests.child_roster_id` as an additive foreign-key column after the school student roster table exists. No existing student, parent, teacher, school or academic records are deleted.

## Deployment notes
The migration is part of the existing database initialization. Deploy the server and client together. Test student activation with a fresh roster code, teacher approval, parent approval and duplicate-email login in a staging environment before production rollout.

## Verification limits
Backend syntax checks, JSX parsing, existing regression tests and static source/role audits were run. Live PostgreSQL, email delivery, real account sign-in and Render deployment were not available in this environment and must be verified in staging.
