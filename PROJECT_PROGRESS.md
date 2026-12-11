# Project Progress

## Completed stages

- **Stage 1 – Inspection and planning:** Reviewed the current workspace and Git state, and locally extracted both reference PDFs for requirements analysis.
- Confirmed `main` is connected to the private GitHub repository. The two original PDFs remain local and are ignored by Git.
- The Milestone 1 report contains the business scenario, research, eight-entity model, relationships, relational schema, and 3NF discussion.
- **Stage 2 – PostgreSQL:** Implemented the eight core tables, justified support tables, constraints, triggers, stored procedures, views, fictional seed data, and SQL behavior tests.
- Confirmed policy choices: cumulative voucher payment totals, payroll deductions at salary/30 for recorded absences plus each three late arrivals, 08:00 start with a five-minute grace period, and manual review when a Grade 1 applicant fails.

## Current stage

- **Stage 3 – Backend:** Complete. Express endpoints use session authentication, role checks, validation, parameterized SQL, transaction-local database identity, and parent/teacher scoping.
- **Stage 4 – Frontend:** Complete. The React application includes role-aware navigation, all planned workspaces, database-backed forms/tables, charts, filters, exports, and responsive layouts.

## Remaining work

1. Run the final end-to-end workflow and access-control checks against the course deployment environment.
2. Complete the report's page-by-page exact SQL/query-purpose appendix, using `SCREEN_FUNCTIONALITY.md`, server route SQL, and database documentation.
3. Prepare the required runnable code archive, final report, contribution record, and application demonstration materials.
4. Keep the interview recording and original course reference PDFs separate; they are not published with this application.

## Implemented modules

- PostgreSQL schema and support tables.
- Admissions, student, teacher, attendance, assignment, assessment, fee, and demo-user seed records.
- Database constraints, recommendation/capacity/assessment/fee-rate triggers, reporting views, and transactional procedures.
- Express API with PostgreSQL sessions, bcrypt authentication, role authorization, Zod request validation, and scoped parent/teacher queries.
- React/Vite client with dashboards, admissions, student/staff records, assignments, assessments, attendance/payroll, finance, reports, and family portal.
- Screen, application-flow, UI-design, database, and setup documentation.
- A manual acceptance checklist in `docs/TEST_PLAN.md`.

## Known issues and decisions

- Payment totals are cumulative on each voucher by design; individual installment history is not represented in the source model.
- Application conversion currently requires a cleared interview and a fully paid admission voucher.
- Demo accounts and their shared password are development-only and must not be used in production.
- The final course archive, report, contribution record, and demonstration materials remain to be prepared.

## Testing status

- Workspace, Git tracking, and reference-file ignore rules verified.
- PostgreSQL 18 schema creation and fictional seed loading verified in an isolated local validation cluster.
- `database/tests.sql` passes checks for grade recommendations, Grade 1 manual review, marks/assignment restrictions, late-arrival threshold, payroll deduction, fee states, cumulative payment and future-payment rejection, application conversion, bcrypt demo hashes, class totals, and section capacity.
- Server integration tests pass for authentication, role-specific access, parent/teacher scoping, admission-to-enrolment workflow, future payment-date rejection, fee payment, and permissions.
- Client production build succeeds. Admin, HR, accounts, and parent pages were smoke-tested against the isolated PostgreSQL-backed API; no API failures were observed. Parent layout was checked at a 390 px viewport with no horizontal overflow.
- The above are automated/focused checks, not a complete manual acceptance pass. Use `docs/TEST_PLAN.md` for the remaining role-by-role UI and workflow verification; user-run testing and final report verification are still pending.
