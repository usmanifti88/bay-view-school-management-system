BEGIN;
SET search_path TO school, public;

INSERT INTO teacher_attendance (
    teacher_id, attendance_date, time_in, time_out, status, source
) VALUES
    (2, date_trunc('month', CURRENT_DATE)::DATE + 3, TIME '08:05', TIME '15:00', 'present', 'machine'),
    (2, date_trunc('month', CURRENT_DATE)::DATE + 4, TIME '08:06', TIME '15:00', 'present', 'machine');

DO $$
DECLARE
    offered_grade SMALLINT;
    late_arrivals INTEGER;
    recorded_absences INTEGER;
    additional_absences INTEGER;
    deduction_days INTEGER;
    salary_deduction NUMERIC;
    voucher_status TEXT;
    class_count INTEGER;
    valid_demo_users INTEGER;
BEGIN
    SELECT application.offered_grade
    INTO offered_grade
    FROM admission_application AS application
    WHERE application.application_id = 1;
    IF offered_grade <> 2 THEN
        RAISE EXCEPTION 'Failed admission recommendation: expected Grade 2, got %', offered_grade;
    END IF;

    SELECT application.offered_grade
    INTO offered_grade
    FROM admission_application AS application
    WHERE application.application_id = 2;
    IF offered_grade IS NOT NULL THEN
        RAISE EXCEPTION 'Failed Grade 1 case: expected no automatic offered grade';
    END IF;

    SELECT status
    INTO voucher_status
    FROM v_fee_voucher_status
    WHERE voucher_id = 2;
    IF voucher_status <> 'partially_paid' THEN
        RAISE EXCEPTION 'Expected voucher 2 to be partially paid, got %', voucher_status;
    END IF;

    SELECT status
    INTO voucher_status
    FROM v_fee_voucher_status
    WHERE voucher_id = 3;
    IF voucher_status <> 'overdue' THEN
        RAISE EXCEPTION 'Expected voucher 3 to be overdue, got %', voucher_status;
    END IF;

    SELECT attendance.late_arrivals
    INTO late_arrivals
    FROM v_teacher_attendance_monthly AS attendance
    WHERE attendance.teacher_id = 2
      AND attendance.month_start = date_trunc('month', CURRENT_DATE)::DATE;
    IF late_arrivals <> 1 THEN
        RAISE EXCEPTION 'Expected only the arrival more than five minutes late to count, got %', late_arrivals;
    END IF;

    SELECT payroll.late_arrivals, payroll.recorded_absences, payroll.additional_absences,
           payroll.deduction_days, payroll.salary_deduction
    INTO late_arrivals, recorded_absences, additional_absences,
         deduction_days, salary_deduction
    FROM v_teacher_monthly_payroll AS payroll
    WHERE payroll.teacher_id = 1
      AND payroll.month_start = date_trunc('month', CURRENT_DATE)::DATE;

    IF late_arrivals <> 3
       OR recorded_absences <> 1
       OR additional_absences <> 1
       OR deduction_days <> 2
       OR salary_deduction <> 6000 THEN
        RAISE EXCEPTION 'Unexpected monthly payroll summary: late %, absent %, additional %, deduction days %, deduction %',
            late_arrivals, recorded_absences, additional_absences, deduction_days, salary_deduction;
    END IF;

    SELECT count(*) INTO class_count FROM v_student_enrolment;
    IF class_count <> 15 THEN
        RAISE EXCEPTION 'Expected enrolment totals for all 15 grade/section combinations';
    END IF;

    SELECT count(*) INTO valid_demo_users
    FROM app_user
    WHERE crypt('BayViewDemo2026!', password_hash) = password_hash;
    IF valid_demo_users <> 7 THEN
        RAISE EXCEPTION 'Expected bcrypt verification for all seven demo users, got %', valid_demo_users;
    END IF;
END;
$$;

DO $$
BEGIN
    BEGIN
        INSERT INTO assessment_result (
            student_id, subject_name, exam_type, exam_date,
            marks_obtained, total_marks, entered_by
        ) VALUES (4, 'Mathematics', 'mid', CURRENT_DATE, 10, 20, 1);
        RAISE EXCEPTION 'Expected Grade 1 midterm to be rejected';
    EXCEPTION
        WHEN check_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO assessment_result (
            student_id, subject_name, exam_type, exam_date,
            marks_obtained, total_marks, entered_by
        ) VALUES (1, 'Mathematics', 'monthly', CURRENT_DATE, 51, 50, 1);
        RAISE EXCEPTION 'Expected marks above total to be rejected';
    EXCEPTION
        WHEN check_violation THEN NULL;
    END;

    BEGIN
        INSERT INTO assessment_result (
            student_id, subject_name, exam_type, exam_date,
            marks_obtained, total_marks, entered_by
        ) VALUES (1, 'Mathematics', 'monthly', CURRENT_DATE, 10, 20, 2);
        RAISE EXCEPTION 'Expected an unassigned teacher to be rejected';
    EXCEPTION
        WHEN insufficient_privilege THEN NULL;
    END;
END;
$$;

INSERT INTO admission_application (
    guardian_id, child_name, date_of_birth, inquiry_source, inquiry_date,
    applied_grade, test_date, test_marks, status
) VALUES (
    2, 'Fictional Test Applicant', CURRENT_DATE - INTERVAL '8 years',
    'phone', CURRENT_DATE - 30, 4, CURRENT_DATE - 20, 52, 'tested'
);

DO $$
DECLARE
    recommended_grade SMALLINT;
BEGIN
    SELECT offered_grade
    INTO recommended_grade
    FROM admission_application
    WHERE child_name = 'Fictional Test Applicant';
    IF recommended_grade <> 3 THEN
        RAISE EXCEPTION 'Expected a Grade 3 recommendation, got %', recommended_grade;
    END IF;
END;
$$;

SELECT set_config('school.current_role', 'teacher', TRUE);

DO $$
BEGIN
    BEGIN
        UPDATE admission_application
        SET offered_grade = 1
        WHERE application_id = 2;
        RAISE EXCEPTION 'Expected an unauthorized offered-grade override to be rejected';
    EXCEPTION
        WHEN insufficient_privilege THEN NULL;
    END;
END;
$$;

SELECT set_config('school.current_role', 'admissions_officer', TRUE);

UPDATE admission_application
SET offered_grade = 1
WHERE application_id = 2;

INSERT INTO admission_application (
    guardian_id, child_name, date_of_birth, inquiry_source,
    inquiry_date, applied_grade, test_date, test_marks, interview_date,
    interview_result, status
) VALUES (
    2, 'Fictional Conversion Applicant', CURRENT_DATE - INTERVAL '8 years',
    'walk_in', CURRENT_DATE - 30, 3, CURRENT_DATE - 20, 80,
    CURRENT_DATE - 10, 'cleared', 'offered'
);

SELECT set_config('school.current_role', 'accounts_officer', TRUE);
SELECT set_config('school.current_user_id', '5', TRUE);

DO $$
DECLARE
    test_billing_month DATE := (date_trunc('month', CURRENT_DATE) + INTERVAL '1 month')::DATE;
    test_student_id BIGINT;
    test_voucher_id BIGINT;
    test_amount NUMERIC(12, 2);
BEGIN
    UPDATE grade_fee_rate
    SET effective_to = test_billing_month - 1
    WHERE grade_no = 1
      AND fee_type = 'tuition'
      AND effective_from < test_billing_month
      AND effective_to IS NULL;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Expected an open-ended Grade 1 tuition rate for the test';
    END IF;

    INSERT INTO grade_fee_rate (grade_no, fee_type, amount, effective_from)
    VALUES (1, 'tuition', 23000, test_billing_month);

    SELECT student_id
    INTO test_student_id
    FROM student
    WHERE grade_no = 1
      AND status = 'active'
    ORDER BY student_id
    LIMIT 1;

    CALL generate_tuition_voucher(
        test_student_id,
        test_billing_month,
        test_billing_month + 10,
        'soft',
        0,
        NULL,
        test_voucher_id
    );

    SELECT amount
    INTO test_amount
    FROM fee_voucher
    WHERE voucher_id = test_voucher_id;

    IF test_amount <> 23000 THEN
        RAISE EXCEPTION 'Expected the rate effective in % to be 23000, got %',
            test_billing_month, test_amount;
    END IF;
END;
$$;

DO $$
BEGIN
    BEGIN
        CALL record_fee_payment(2, 1, CURRENT_DATE + 1, 5);
        RAISE EXCEPTION 'Expected a future-dated payment to be rejected';
    EXCEPTION
        WHEN check_violation THEN NULL;
    END;
END;
$$;

CALL record_fee_payment(2, 15000, CURRENT_DATE, 5);

DO $$
DECLARE
    conversion_application_id BIGINT;
    admission_voucher_id BIGINT;
BEGIN
    SELECT application_id
    INTO conversion_application_id
    FROM admission_application
    WHERE child_name = 'Fictional Conversion Applicant';

    admission_voucher_id := NULL;
    CALL generate_admission_voucher(
        conversion_application_id,
        CURRENT_DATE + 30,
        'soft',
        0,
        NULL,
        admission_voucher_id
    );
    CALL record_fee_payment(admission_voucher_id, 14000, CURRENT_DATE, 5);
END;
$$;

DO $$
DECLARE
    voucher_status TEXT;
BEGIN
    SELECT status
    INTO voucher_status
    FROM v_fee_voucher_status
    WHERE voucher_id = 2;
    IF voucher_status <> 'paid' THEN
        RAISE EXCEPTION 'Expected cumulative partial payments to settle voucher 2, got %', voucher_status;
    END IF;

    BEGIN
        CALL record_fee_payment(2, 1, CURRENT_DATE, 5);
        RAISE EXCEPTION 'Expected an overpayment to be rejected';
    EXCEPTION
        WHEN check_violation THEN NULL;
    END;
END;
$$;

SELECT set_config('school.current_role', 'admissions_officer', TRUE);

DO $$
DECLARE
    new_student_id BIGINT;
    conversion_application_id BIGINT;
    application_status TEXT;
BEGIN
    SELECT application_id
    INTO conversion_application_id
    FROM admission_application
    WHERE child_name = 'Fictional Conversion Applicant';

    CALL convert_application_to_student(
        conversion_application_id,
        'female',
        '44 Garden Street, Karachi',
        'A',
        CURRENT_DATE,
        'Blue',
        new_student_id
    );

    IF new_student_id IS NULL THEN
        RAISE EXCEPTION 'Application conversion did not return a student id';
    END IF;

    SELECT status
    INTO application_status
    FROM admission_application
    WHERE application_id = conversion_application_id;
    IF application_status <> 'enrolled' THEN
        RAISE EXCEPTION 'Application conversion did not update application status';
    END IF;
END;
$$;

INSERT INTO student (
    guardian_id, full_name, date_of_birth, gender, address, enrolment_date,
    status, grade_no, section_name
)
SELECT
    3,
    'Capacity Test Student ' || entry,
    CURRENT_DATE - INTERVAL '8 years',
    'unspecified',
    'Test address',
    CURRENT_DATE,
    'active',
    2,
    'A'
FROM generate_series(1, 24) AS entries(entry);

DO $$
BEGIN
    BEGIN
        INSERT INTO student (
            guardian_id, full_name, date_of_birth, gender, address, enrolment_date,
            status, grade_no, section_name
        ) VALUES (
            3, 'Capacity Overflow Test', CURRENT_DATE - INTERVAL '8 years',
            'unspecified', 'Test address', CURRENT_DATE, 'active', 2, 'A'
        );
        RAISE EXCEPTION 'Expected section capacity enforcement to reject the 26th active student';
    EXCEPTION
        WHEN check_violation THEN NULL;
    END;
END;
$$;

ROLLBACK;
