# Implementation Plan

## Stage 1 findings

- The workspace is a clean Git repository on `main`, tracking `origin/main`.
- The private GitHub repository is configured; the local working tree was clean before this planning change.
- Both reference PDFs are present under `docs/reference/`. That entire directory is ignored by Git, so neither the course documents nor other reference material there will be published.
- The Milestone 1 report documents the school scenario, interview and product comparison, eight core entities, relationship cardinalities, relational design, and 3NF rationale. Its database objects and application sections are explicitly left for later milestones.
- The official CS341 brief requires an OLTP application with CRUD, PostgreSQL, stored procedures and triggers; 6–8 entities; a normalized relational schema; page-by-page navigation and SQL explanations; UI sketches; and a final SQL script, code archive, report, and short application demonstration. It also limits teams to three members and asks for contribution documentation.
- The interview recording is not part of this repository and will not be automatically published.

## Requirements checklist

### Official CS341 requirements

- [x] Business scenario, interview findings, and comparison of at least two existing applications are documented in the Milestone 1 report.
- [x] Eight-entity ER model, relationships/cardinality, relational schema, and 3NF rationale are documented in the Milestone 1 report.
- [ ] Implement a runnable OLTP application with CRUD backed by PostgreSQL.
- [ ] Deliver DDL, constraints, stored procedures, and triggers; test them in the application.
- [ ] Document PostgreSQL connectivity and provide UI wireframes or sketches.
- [ ] Document page-by-page navigation, SQL used, query purpose, and CRUD actions.
- [ ] Provide reproducible SQL scripts, runnable application code, final report, and application demonstration materials.
- [ ] Document actual team contributions without assuming how work was divided.

### Product requirements from the project specification

- [ ] Preserve the eight core entities and the report's relationships; do not introduce Grade, Section, or Subject entities.
- [ ] Enforce valid grade/section values, section capacity, required guardian, unique nullable application link, voucher ownership exclusivity, valid marks, assignment uniqueness, and Grade 1–2 exam restrictions.
- [ ] Implement admission grade recommendations, conversion, fee-voucher generation, payments, and attendance/payroll procedures in PostgreSQL.
- [ ] Implement database views for payroll attendance/deductions, voucher balances/status, admissions, enrolment/class lists, and teacher–student assignments.
- [ ] Add only justified supporting tables for authentication, configuration, and grade-wise fee rates.
- [ ] Implement session-based authentication, password hashing, role authorization, validation, parameterized SQL, and secure parent/teacher data boundaries.
- [ ] Build working role-based application flows for Admissions, Administration/Reception, Teachers, HR, Accounts, Management, and Parents.
- [ ] Implement database-driven dashboards/reports, charts, filters, pagination, notifications, and CSV exports.
- [ ] Seed fictional data for every core entity and demo accounts for every role. No real interviewee or school data will be used as seed data.
- [ ] Complete `DATABASE_DOCUMENTATION.md`, `SCREEN_FUNCTIONALITY.md`, `APPLICATION_FLOW.md`, and `UI_DESIGN.md` against the actual implementation.
- [ ] Test logins, authorization, admissions, capacity, assignments, assessment rules, attendance, payments, balances, parent boundaries, and reports.
- [ ] Update the README and `PROJECT_PROGRESS.md` as stages are completed.

## Roles and planned screens

| Role | Planned screens and actions |
| --- | --- |
| Admissions Officer | Dashboard; inquiry/application list and detail; guardian/application forms; test and interview scheduling/outcomes; grade recommendation/override; voucher/discount hand-off; conversion; intake reports. |
| Administrator / Receptionist | Dashboard; student list/profile/create/edit; guardian maintenance; grade/section/house assignment; class lists and capacity; teacher attendance review/correction; monthly attendance verification. |
| Teacher | Dashboard; assigned classes/subjects; class roster; assessment entry/edit/history; personal attendance. |
| HR Officer | Dashboard; teacher/staff list and profile; attendance review/correction; monthly lateness/absence/pay-cut summary; payroll report. |
| Accounts Officer | Dashboard; grade-wise fee configuration; admission/tuition voucher generation; voucher list/detail; approved discounts; payment recording; dues and financial reports. |
| Principal / Management | Read-only consolidated dashboard; admissions, enrolment, class-list, fees/dues, and attendance/payroll reports. |
| Parent | Read-only child selector; linked child profile; results/assessment history; vouchers, balances, and payment status. |
| All roles | Login, session-aware navigation, role-appropriate landing page, and logout. |

## Proposed architecture

- **Client:** React with Vite, Tailwind CSS, React Router, Axios, Recharts, and Lucide React.
- **Server:** Node.js and Express REST API, PostgreSQL access through `pg`, parameterized SQL, request validation, and centralized error handling.
- **Authentication:** Server-side sessions with PostgreSQL-backed session storage; hashed passwords; authorization enforced in the API, not only in the client. Parent and teacher queries will be constrained to their linked guardian/teacher identity.
- **Database:** PostgreSQL scripts in `database/`. Preserve the eight report entities and avoid separate grade, section, or subject tables. Use supporting user/session, grade-fee configuration, and school-policy configuration only where required by the specified workflows.
- **Transactions:** Use database transactions for admission conversion, voucher creation, and payment updates. Enforce invariants in database constraints/triggers as well as API authorization.
- **Project layout:** `client/`, `server/`, `database/`, and `docs/`, with project-level setup and progress documentation.
- **Verification:** PostgreSQL integration tests for database rules; API authorization/workflow tests; client build and focused UI/integration tests. Test against a real local PostgreSQL instance rather than mock arrays.

## Database implementation plan

1. Create the eight core relations from the report: `Guardian`, `Admission_Application`, `Student`, `Teacher`, `Teacher_Attendance`, `Teaching_Assignment`, `Assessment_Result`, and `Fee_Voucher`.
2. Encode key and check constraints, foreign keys, uniqueness, marks bounds, grade/section domain, exclusive voucher ownership, and unique nullable student application links.
3. Enforce active section capacity transaction-safely; enforce assessment grade/exam rules; set the default offered grade from the test score without preventing authorized overrides.
4. Add justified support for user accounts/roles and sessions, grade/fee rates, and configurable attendance policy. Keep these separate from the eight course entities and document why they are needed.
5. Implement PostgreSQL procedures/functions for accepted-application conversion, admission/tuition voucher generation, payment recording, and monthly teacher deductions.
6. Implement database views for teacher attendance/payroll deductions, fee status/outstanding balances, admissions pipeline, enrolment/class lists, and teacher–student assignments.
7. Seed clearly fictional data covering every core entity, edge cases, and all demo roles. Never put real passwords in source; seed demo passwords must be documented as development-only and stored as hashes.
8. Test constraints and transactional behavior, including concurrent attempts to exceed section capacity, before integrating the API.

## Open policy questions before schema implementation

1. **Partial payments:** The report has one `Fee_Voucher` row with a `paid_amount`, while the application requirements ask for partial payments and payment recording. Proposed interpretation: keep one voucher row and store the cumulative amount paid there; each new payment increments that amount. This supports partial then later settlement but does not retain per-installment history. Confirm this interpretation or specify a different requirement.
2. **Payroll formula:** The report says three late arrivals create one additional absence and one day's pay cut, but does not give a daily salary divisor or say how manually recorded `Absent` days affect deductions. Proposed default: one deduction day for each recorded absent day plus `floor(monthly_lates / 3)`, valued at `base_salary / 30`; approved leave is not deducted. Confirm or provide the school's formula.
3. **Official teacher start time:** It is unspecified. Proposed default is a configurable school setting initialized to `08:00`, with lateness only when arrival is more than five minutes after that time. Provide the required start time or approve the default.
4. **Grade 1 admission failure:** The fallback rule cannot offer a grade below Grade 1. Proposed behavior: leave the offered grade unset and require an authorized admissions decision (reject or override) before conversion. Confirm or specify the outcome.

