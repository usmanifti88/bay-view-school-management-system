# Database Documentation

## Setup and verification

The database scripts target PostgreSQL 18 and create objects in the `school` schema. Run them against a new, empty database:

```powershell
createdb bay_view_school
psql -v ON_ERROR_STOP=1 -d bay_view_school -f database/schema.sql
psql -v ON_ERROR_STOP=1 -d bay_view_school -f database/seed.sql
psql -v ON_ERROR_STOP=1 -d bay_view_school -f database/tests.sql
```

`seed.sql` installs PostgreSQL's `pgcrypto` extension for bcrypt hashes on the development demo users. `tests.sql` expects the seed data and rolls its test writes back.

The executable DDL is maintained in [`database/schema.sql`](../database/schema.sql), fictional sample data in [`database/seed.sql`](../database/seed.sql), and database assertions in [`database/tests.sql`](../database/tests.sql).

For an existing database, apply the migrations in order as a database administrator:

1. [`database/migrations/001_reject_future_payment_dates.sql`](../database/migrations/001_reject_future_payment_dates.sql) rejects future-dated payments.
2. [`database/migrations/002_require_admission_test_before_offer.sql`](../database/migrations/002_require_admission_test_before_offer.sql) requires test marks, an offered grade, and a cleared interview before an application can be offered or enrolled.
3. [`database/migrations/003_select_tuition_rate_by_billing_month.sql`](../database/migrations/003_select_tuition_rate_by_billing_month.sql) selects the fee rate effective during the voucher's billing month.

A fresh database created from the current `schema.sql` already includes both rules.

## Relational schema

The eight core relations retain the Milestone 1 model. Identifiers use identity columns; unquoted PostgreSQL names are lowercase `snake_case`.

| Relation | Attributes and key constraints |
| --- | --- |
| `guardian` | `guardian_id` PK; full name, relationship type, phone, address required; email, organization, education optional. |
| `admission_application` | `application_id` PK; `guardian_id` FK; child name, birth date, inquiry source/date and applied grade; optional test date/marks, offered grade, interview date/result; checked workflow status. An offer/enrolment requires recorded test marks, a suggested/selected grade, and a cleared interview. Test marks are 0–100; offered/applied grades are 1–5. |
| `student` | `student_id` PK; required `guardian_id` FK; nullable unique `application_id` FK; name, birth date, gender, address, enrolment date, status, grade and section; optional house colour. Grade is 1–5, section A/B/C. |
| `teacher` | `teacher_id` PK; name, phone, designation, join date, nonnegative base salary and status; email optional. |
| `teacher_attendance` | Composite PK (`teacher_id`, `attendance_date`); teacher FK; optional times; checked present/absent/on-leave status, machine/manual source and optional remarks. Present records require `time_in`. |
| `teaching_assignment` | Composite PK (`grade_no`, `section_name`, `subject_name`); one teacher FK per class and subject. |
| `assessment_result` | `result_id` PK; student and entering-teacher FKs; subject, monthly/mid/final type, exam date, marks and total; marks are between zero and total; student/subject/type/date is unique. |
| `fee_voucher` | `voucher_id` PK; exactly one student or application FK; admission or tuition type; optional billing month; amount, discount/reason, issue/due dates, soft/hard delivery, cumulative paid amount/date and recording user. |

### Supporting relations

These are technical/configuration support, not additional school-domain entities:

- `app_user` stores email, bcrypt password hash, active state and role. A teacher account links to one teacher; a parent account links to one guardian. Other roles have neither link.
- `session` uses the PostgreSQL-backed session-store column layout expected by `connect-pg-simple`.
- `grade_fee_rate` holds effective-dated admission/tuition rates per grade. A trigger prevents overlapping effective periods for the same grade and fee type.
- `school_config` stores the singleton official start time, grace period, and salary divisor. Initial values are 08:00, five minutes, and 30.

No separate Grade, Section, or Subject relation is introduced.

## Keys, constraints, and normalization

- Every student has exactly one guardian; guardian relationships are one-to-many. The optional student/application relationship is one-to-zero-or-one through a nullable unique FK. A trigger ensures the student's guardian matches the linked application.
- Section capacity is 25 **active** students. A trigger takes a transaction-scoped advisory lock for the target grade/section before counting, preventing concurrent inserts from exceeding capacity.
- Assessment results cannot use midterm/final exam types for current Grades 1–2. A trigger also verifies the entering teacher is assigned to the student's current grade, section, and subject.
- A voucher must belong to exactly one student or application. Type-specific checks require admission vouchers to reference an application, tuition vouchers to reference a student and first-of-month billing date, and discounts to have a reason. Paid amount cannot exceed amount less discount.
- Student and teacher status, source/result categories, grades, sections, dates, and marks have database checks as described in the DDL.
- The relations follow the report's 3NF rationale: guardian, application, and teacher details are not repeated in student, attendance, or assignment rows; age, test outcome, attendance lateness/payroll, fee status, and outstanding balance are derived rather than stored.
- Assessment results retain a surrogate PK plus the report's natural uniqueness constraint. `Teacher_Attendance` and `Teaching_Assignment` retain their composite keys.

## Triggers

- `student_active_section_capacity`: rejects a 26th active student in a grade/section; non-active students do not consume seats.
- `admission_application_grade_suggestion`: when test marks are recorded, defaults the offered grade to the applied grade for a pass (60+) or the immediately lower grade for a fail. A failed Grade 1 test leaves the offer unset for authorized review. An admissions officer or administrator can override/clear an offer.
- `student_application_guardian`: prevents a linked student from being assigned a different guardian than the application.
- `assessment_assignment_and_grade`: rejects Grade 1–2 midterms/finals and results entered by a teacher not assigned to that class/subject.
- `grade_fee_rate_no_overlap`: prevents overlapping effective fee periods for the same grade/type.

## Stored procedures

The application starts a transaction for a request and sets transaction-local `school.current_role` and, where needed, `school.current_user_id` only after authenticating the session. The API must still perform role authorization and parent/teacher scoping; the client is not an authorization boundary.

| Procedure | Purpose and authorization |
| --- | --- |
| `convert_application_to_student` | Admissions officer/administrator only. Requires recorded test marks, an offered grade, a cleared interview, and fully paid admission voucher; atomically creates the student and changes application status to enrolled. The section-capacity trigger applies. |
| `generate_admission_voucher` | Accounts officer/administrator only. Uses the current configured admission fee for the offered grade and accepts a discount only with its reason. |
| `generate_tuition_voucher` | Accounts officer/administrator only. Uses the active student's grade rate effective in the selected billing month (including future billing months) and requires a first-of-month billing period. |
| `record_fee_payment` | Accounts officer/administrator only. Locks the voucher, validates the authenticated recording user, rejects future-dated payments, and adds a positive payment without exceeding the balance. |
| `calculate_monthly_teacher_deductions` | HR officer, administrator, or management. Returns the monthly payroll view as JSON. |

The report models one payment record on the voucher. To support partial and later payments without changing that model, `paid_amount` is the cumulative amount; `paid_date` and `recorded_by` identify the latest update. Individual installment history is not retained.

Admission conversion requires the admission voucher to be fully paid before enrolment, matching the documented admission flow.

## Views

- `v_teacher_attendance_monthly`: recorded present/absent/leave days and late arrivals by calendar month. Lateness is strictly more than five minutes after the configured start time.
- `v_teacher_monthly_payroll`: recorded absences plus `floor(late_arrivals / 3)` additional absence days; deduction is daily salary (`base_salary / 30`) per day, capped at base salary so estimated net salary cannot be negative.
- `v_fee_voucher_status`: billed, discounted, paid, and outstanding amounts with `paid`, `partially_paid`, `unpaid`, or `overdue` status. An overdue unpaid balance takes precedence over partial status.
- `v_admission_intake`: application pipeline, test result, guardian, and offered-grade information.
- `v_student_enrolment`: active student totals and available seats for all 15 grade/section combinations without adding a section table.
- `v_class_lists`: active student and guardian details by class.
- `v_teacher_student_assignments`: assignment-to-active-student mapping through grade and section.

## SQL examples

```sql
SELECT *
FROM school.v_class_lists
WHERE grade_no = 3 AND section_name = 'B'
ORDER BY student_name;

SELECT teacher_name, late_arrivals, additional_absences, salary_deduction
FROM school.v_teacher_monthly_payroll
WHERE month_start = date_trunc('month', CURRENT_DATE)::date;

BEGIN;
SELECT set_config('school.current_role', 'accounts_officer', TRUE);
SELECT set_config('school.current_user_id', '5', TRUE);
CALL school.record_fee_payment(2, 1000, CURRENT_DATE, 5);
COMMIT;
```

The role/user settings are transaction-local and are intended to be set by trusted backend code after session authentication, never from request-supplied role values.

## Seed data and credentials

`seed.sql` contains fictional records across all eight core relations, siblings, multiple application outcomes, fee states/discounts, teacher attendance, assignments, assessment results, and one account for each role. Every demo account uses the development-only password `BayViewDemo2026!`; the database stores a bcrypt hash. These accounts must not be used in a production deployment.
