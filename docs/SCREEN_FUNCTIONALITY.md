# Screen Functionality

The client uses role-aware navigation for usability, while the Express API enforces every permission independently. All displayed records come from PostgreSQL; the client does not use mock application data.

## Shared screens

| Screen | Access | Actions and data |
| --- | --- | --- |
| Login | Signed-out users | Authenticates with email and password. Express compares the stored bcrypt hash, regenerates the session, and returns the role identity. |
| Dashboard | Every authenticated role | Shows role-specific counts and charts from `/api/dashboard`; administrator and management views also load enrolment by section. |
| Navigation | Every authenticated role | Shows only the links configured for the current role. Sign-out destroys the server-side session. |

## Role-specific screens

| Screen | Access | Actions and database behavior |
| --- | --- | --- |
| Admissions | Admissions Officer, Administrator, Management | Search/filter applications. Authorized staff can create guardians and inquiries, record test/interview outcomes, review/override suggested grades, and convert eligible offers to students. Application rows are sourced from `school.v_admission_intake`; mutations target guardian/application records and the conversion procedure. Management is read-only. |
| Students | Administrator, Admissions Officer, Teacher, Accounts Officer, Management | Search and view student profiles and class/guardian details. Teachers see only their assigned classes. Administrators can create/update student records and mark an active student as left; database constraints enforce guardian links and section capacity. |
| Teachers & staff | HR Officer, Administrator, Management, Teacher | Search staff records. HR and administrators can create/update records; salary is returned only to authorized staff and management, not teacher accounts. |
| Classes & teaching assignments | Administrator, Management, Teacher | Review teacher/grade/section/subject assignments. Administrators can add or remove assignments. |
| Assessment results | Teacher, Parent, Administrator, Management | Search and review results. Teachers can record and edit their own entries for assigned classes and subjects. Parents receive results only for their linked children and can filter by child. Grade 1–2 midterms/finals are unavailable in the form and are also rejected by PostgreSQL. |
| Teacher attendance | Administrator, HR Officer, Management, Teacher | Filter records by month. Administrators and HR can record or correct one record per teacher/date. Teachers see only their own attendance; management sees attendance read-only. |
| Attendance/payroll summary | Administrator, HR Officer, Management | View present, absence, leave, lateness, and calculated deductions for a selected month. The API calls the database payroll procedure; approved leave is not deducted. |
| Fees & finance | Accounts Officer, Administrator, Management, Parent | Review voucher balances, search, filter by status, and export CSV. Accounts and administrators can create admission/tuition vouchers, maintain effective-dated grade fees, adjust discounts, and record cumulative payments. Management and parents have read-only access; parents are restricted to linked children and applications. |
| Reports | Admissions Officer, Administrator, HR Officer, Accounts Officer, Management | Displays only role-authorized admission, enrolment, finance, and/or payroll reports. Payroll can be filtered by month; displayed report data can be exported as CSV. |
| My children | Parent | Shows linked students, their assessment records, and family fee vouchers. The selector filters the assessment and fee tables; admission vouchers remain associated with the converted child through its application link. |

## Database query sources

The API uses parameterized SQL and passes role/user identity from the authenticated session into transaction-local database settings. Main read paths are:

- Admissions: `school.v_admission_intake` with optional search/status filters; grouped admissions and inquiry-source counts for reports.
- Student and guardian records: `school.student` joined to `school.guardian`, scoped by guardian or teaching assignment when applicable.
- Assignments and results: `school.teaching_assignment` and `school.assessment_result` joined to current student and teacher rows; teacher reads are limited to assigned class/subject combinations.
- Attendance/payroll: `school.teacher_attendance`, `school.v_teacher_monthly_payroll`, and `school.calculate_monthly_teacher_deductions`.
- Finance: `school.v_fee_voucher_status` and `school.grade_fee_rate`; voucher generation and payment updates use stored procedures.
- Enrolment and class reports: `school.v_student_enrolment` and `school.v_class_lists`.

The database documentation describes constraints and every view/procedure in more detail.
