# Application Flows

## Local startup

1. Create a new PostgreSQL database and apply `database/schema.sql`, `database/seed.sql`, and `database/tests.sql`.
2. Create the local application database login and grant it access to the `school` schema.
3. Copy `.env.example` to `server/.env`. Set `DATABASE_URL` to the local database login and replace `SESSION_SECRET` with a random value of at least 32 characters.
4. Install dependencies with `npm ci --prefix server` and `npm ci --prefix client`.
5. Start the API with `npm start` from `server/`, then start Vite with `npm run dev` from `client/`.
6. Open `http://127.0.0.1:5173`. Vite forwards `/api` requests to Express on port 3000.

Detailed SQL setup and the local demo accounts are in the repository README and database documentation.

## Authentication and authorization

1. A user submits email and password to `POST /api/auth/login`.
2. The API validates the request, checks the bcrypt hash, regenerates the session ID, and stores the authenticated user ID, role, and linked teacher/guardian identity in PostgreSQL-backed session storage.
3. The React auth context loads the session from `GET /api/auth/me`; the router shows a role-appropriate workspace.
4. Each protected API route checks the session and its allowed roles. Parent and teacher queries add database filters based on the session-linked guardian/teacher ID; client-side navigation is not trusted as an authorization control.
5. Logout destroys the server-side session and clears the session cookie.

## Admissions to enrolment

1. Admissions staff create a guardian and register an inquiry with the child's details and applied grade.
2. Staff record test marks, interview date/outcome, and application progress. PostgreSQL recommends an offered grade from the test score; Grade 1 failures remain unoffered for manual review. An offer requires recorded test marks, a grade recommendation or authorized selection, and a cleared interview.
3. Accounts staff create the admission voucher using the effective grade fee rate. Discounts require a reason.
4. Staff record payments against the same voucher. The paid total accumulates; individual installment rows are intentionally not stored.
5. After the interview is cleared, an offered grade is set, and the admission voucher is fully paid, authorized admissions staff convert the application. The database procedure creates the student and sets the application to enrolled in one transaction. The active-section capacity constraint still applies.

## Student, staff, and academic records

- Administrators maintain student profiles, class placement, guardian links, and status. Capacity is enforced by PostgreSQL during writes.
- HR and administrators maintain teacher records. Salary details are omitted from teacher-role responses.
- Administrators assign teachers to a grade, section, and subject. Teachers see their assigned classes and can enter/edit results only for those combinations.
- Assessment results are validated for nonnegative marks, total marks, grade/exam type, and assigned teacher. Grade 1–2 midterms and finals are rejected by a database trigger.

## Attendance and payroll

1. HR/administrators record a teacher's daily status, time-in/out, source, and optional correction notes. A teacher/date pair identifies one updatable record.
2. Lateness is calculated from the configurable 08:00 start and five-minute grace period; only arrivals more than five minutes late count.
3. The selected month summary counts absences and approved leave separately. Payroll deductions equal `base_salary / 30` per recorded absence plus one additional deduction day for each full group of three late arrivals. Leave is excluded and deductions cannot reduce estimated salary below zero.

## Fees, reports, and family access

- Tuition vouchers use the effective fee rate for the student's grade and a selected billing month. Voucher status/outstanding balance is derived from amount, discount, cumulative paid amount, and due date.
- Accounts staff can export filtered vouchers. Management has read-only aggregate reports; HR payroll, admissions, and finance reports are limited by role.
- Parent queries are constrained to the authenticated guardian's linked students and applications. The family portal displays the linked students' assessments and vouchers without exposing staff write actions.

## Error behavior

The UI shows API and database errors in an error state or toast instead of treating failed writes as successful. The database remains authoritative for duplicate records, invalid workflow transitions, grade rules, fee balances, and capacity.
