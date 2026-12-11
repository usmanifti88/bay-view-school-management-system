# Manual Application Test Plan

Use this checklist for the final user-run acceptance test. Automated tests and browser smoke checks have already covered part of this plan, but they do not replace a complete manual walkthrough of every role and workflow.

## Before testing

- [x] Run the app using the [Installation Guide](INSTALLATION_GUIDE.md).
- [x] Use a development/test database populated with fictional `database/seed.sql` data. Do not use real student/guardian data.
- [x] Confirm the API responds at `http://localhost:3000/health` with `{"status":"ok"}`.
- [x] Open `http://127.0.0.1:5173` and note any startup, browser-console, or API errors.
- [x] Record results, screenshots, and defects for the course report/demo. Do not include passwords, `.env`, or database credentials in screenshots.

All seeded demo roles use `BayViewDemo2026!`. These accounts and password are for local testing only.

## 1. Sign-in, navigation, and permissions

- [x] Sign in successfully as each role: Admissions Officer, Administrator, Teacher, HR Officer, Accounts Officer, Management, and Parent.
- [x] Sign in with an incorrect password and verify no session is created and a clear error appears.
- [x] Verify each role sees only its intended navigation and workspace actions.
- [x] Verify Management can read reports but cannot create or edit operational records.
- [ ] Verify a Teacher cannot edit another teacher's assessment or view another teacher's attendance.
- [x] Verify a Parent sees only linked children's records and cannot access staff/admin write actions.
- [x] Sign out, then try opening a protected URL or calling a protected API route; verify the user is sent to sign-in or receives an unauthorized response.
- [x] Refresh an authenticated page and verify the session remains active.

## 2. Admissions to enrolment

- [x] As Admissions Officer, create a guardian and an inquiry; verify both appear in their lists.
- [x] Record test marks below 60 and at/above 60; verify the database's suggested grade and application status.
- [ ] Save an interview date, reopen the application, and verify the same calendar date is shown.
- [ ] Separately attempt to offer an application with no test marks and with no cleared interview; both transitions must be rejected.
- [ ] For a Grade 1 application that fails, verify no offer is automatically selected and an authorized user can review/set the offer.
- [x] Generate an admission voucher with a due date later than today and verify it saves with the selected due date; a due date before the issue date should be rejected.
- [x] Try to create an offer or convert an application before required test/interview steps; verify the database/API rejects invalid transitions.
- [x] Record a cleared interview and offer, then create an admission voucher as Accounts Officer.
- [x] Try a discount without a reason; verify it is rejected. Add a reason and confirm the payable balance reflects the discount.
- [x] Record a partial payment and then the remaining balance; verify the cumulative paid amount and voucher status update on the same voucher.
- [x] Attempt to overpay; verify the database rejects it without changing the balance.
- [x] Convert the application only after test marks are recorded, it has an offered grade and cleared interview, and the admission voucher is fully paid; verify a student is created and the application becomes enrolled.
- [x] Try conversion into a full section; verify it fails and no partial student/application update remains.

## 3. Student, guardian, and class records

- [x] As Administrator, create a student with a valid guardian, grade, and section; verify the row and linked guardian display correctly.
- [x] Edit the student's profile/class and mark an active student as left; verify status and active section count update.
- [x] Try invalid grade/section values and a student linked to a different guardian than the application; verify rejection.
- [x] Verify students cannot exceed the 25-student active section capacity.
- [x] As Admissions, Accounts, Management, and Teacher, confirm the screens are read-only where specified.
- [x] As Teacher, confirm the student list is limited to the assigned class/section.

## 4. Teacher records and assignments

- [x] As HR Officer, create and edit a teacher record; verify it appears in the list.
- [x] Confirm salary is visible to authorized HR/Administrator/Management roles but not to a Teacher account.
- [x] As Administrator, add an assignment for a grade, section, subject, and teacher; verify it appears for the administrator and assigned teacher.
- [x] Remove an assignment and verify the assignment no longer appears.
- [x] Attempt a duplicate assignment and verify the database prevents it.
- [x] Confirm Management and Teachers cannot change assignments.

## 5. Assessment results

- [ ] As Teacher, enter a valid monthly result for a student in an assigned class and subject; verify it appears in the results table.
- [ ] Edit a result entered by the current teacher and verify the update.
- [ ] Attempt marks greater than total marks and verify rejection.
- [ ] Verify Grade 1 and Grade 2 only allow monthly assessments; attempt midterm/final through the API or database and verify rejection.
- [ ] Attempt to enter a result for a student/subject not assigned to the teacher and verify rejection.
- [ ] As Parent, verify only linked children's results appear and the child filter works.

## 6. Attendance and payroll

- [ ] As HR Officer, record a present day with time-in, an absence, and approved leave; verify each status appears in the selected month.
- [ ] Record 08:05 and 08:06 arrival times; verify 08:05 is not late and 08:06 is late for the default 08:00 start/five-minute grace.
- [ ] Create enough late arrivals to cross groups of three and verify `floor(lates / 3)` additional deduction days.
- [ ] Verify a recorded absence costs `base_salary / 30`, approved leave has no deduction, and monthly deductions are capped at base salary.
- [ ] Correct an existing teacher/date record and verify it updates instead of creating a duplicate.
- [ ] As Teacher, verify only personal attendance is visible. As Management, verify reports are read-only.
- [ ] Export payroll for a selected month and verify the CSV keeps its first-of-month date, such as `2026-12-01`.

## 7. Fees and finance

- [ ] As Accounts Officer, end an open-ended rate on the day before a new rate begins, add the adjacent period, and verify both rates appear without overlap.
- [ ] Create a voucher for a future billing month before its rate becomes current; verify the rate effective in that billing month is used.
- [x] Try an overlapping rate for the same grade and fee type; verify rejection.
- [x] Generate a tuition voucher for an active student and month; verify the correct grade rate, due date, and payable total.
- [x] Try generating a voucher with a discount but no reason; verify rejection.
- [x] Record partial and full payments, then inspect the voucher status and outstanding amount.
- [x] Try recording a payment with tomorrow's date; verify it is rejected and the balance does not change.
- [x] Try a payment exceeding the remaining balance and a discount that would put paid amount above payable amount; verify both are rejected.
- [x] Search and filter vouchers by student/status, then export CSV and confirm the downloaded rows match the active filter.
- [x] As Parent, verify only linked students' and applications' vouchers are visible, with no create/payment/edit controls.

## 8. Reports, dashboards, and responsive layout

- [ ] Review each available role dashboard and compare its counts with the corresponding database rows/reports, including Management's active-student count.
- [x] As authorized users, open admissions, enrolment, finance, and payroll reports; verify unauthorized roles do not see restricted reports.
- [x] Change the payroll month and verify the report updates.
- [ ] Export reports as CSV and verify finance summary, outstanding dues by grade, and date columns are included and remain calendar dates.
- [x] Test the main screens at desktop width and a narrow mobile width; verify the navigation drawer, forms, and tables remain usable without page-level horizontal overflow.
- [x] Check browser console and API responses while navigating; verify no uncaught errors or failed requests.

## Automated coverage already run

- `database/tests.sql`: grade recommendations and Grade 1 review, authorization on offer override, mark and teacher-assignment restrictions, lateness threshold and payroll calculation, cumulative fee payments/overpayment, admission voucher generation and conversion, demo password hashes, section totals, and 25-student capacity.
- `server/test/integration.test.js`: sign-in/session/logout, invalid credentials, parent record and fee scope, admission-to-voucher/payment/conversion flow, teacher assessment scope and Grade 1/2 assessment restrictions, and role permissions.
- Client production build and browser smoke checks: role dashboards and selected administrator, HR, accounts, teacher, and parent screens. Parent layout was checked at 390 px.

The automated integration test uses a dedicated test database. Do not point it at a database containing real or important records.
