# Project Progress

## Completed stages

- **Stage 1 – Inspection and planning:** Reviewed the current workspace and Git state, and locally extracted both reference PDFs for requirements analysis.
- Confirmed `main` is connected to the private GitHub repository. The two original PDFs remain local and are ignored by Git.
- The Milestone 1 report contains the business scenario, research, eight-entity model, relationships, relational schema, and 3NF discussion.
- **Stage 2 – PostgreSQL:** Implemented the eight core tables, justified support tables, constraints, triggers, stored procedures, views, fictional seed data, and SQL behavior tests.
- Confirmed policy choices: cumulative voucher payment totals, payroll deductions at salary/30 for recorded absences plus each three late arrivals, 08:00 start with a five-minute grace period, and manual review when a Grade 1 applicant fails.

## Current stage

- **Stage 3 – Backend:** Next.
- No application modules are implemented yet.

## Remaining work

1. Build the Express API, PostgreSQL access, session authentication, role authorization, validation, and automated endpoint tests.
2. Build the React/Vite application, role-specific screens, API integration, charts, and CSV exports.
3. Run end-to-end workflow and access-control tests; resolve failures.
4. Complete screen/query, workflow, and UI documentation against the actual application.
5. Prepare the required runnable code archive, final report, and application demonstration materials. The interview recording remains a separate course deliverable and will not be published by this project.

## Implemented modules

- PostgreSQL schema and support tables.
- Admissions, student, teacher, attendance, assignment, assessment, fee, and demo-user seed records.
- Database constraints, recommendation/capacity/assessment/fee-rate triggers, reporting views, and transactional procedures.

## Known issues and decisions

- Payment totals are cumulative on each voucher by design; individual installment history is not represented in the source model.
- Application conversion currently requires a cleared interview and a fully paid admission voucher.
- The API and frontend are not implemented; parent/teacher request scoping and role checks are not yet exercised end to end.
- The current demo password is development-only and must not be used in production.

## Testing status

- Workspace, Git tracking, and reference-file ignore rules verified.
- PostgreSQL 18 schema creation and fictional seed loading verified in an isolated local validation cluster.
- `database/tests.sql` passes checks for grade recommendations, Grade 1 manual review, marks/assignment restrictions, late-arrival threshold, payroll deduction, fee states and cumulative payment, application conversion, bcrypt demo hashes, class totals, and section capacity.
- API, frontend, and end-to-end tests have not started.
