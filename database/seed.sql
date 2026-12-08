CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;
SET search_path TO school, public;

INSERT INTO guardian (
    guardian_id, full_name, relationship_type, phone, email, address, organization, education
) VALUES
    (1, 'Amina Rahman', 'mother', '+92-300-555-0101', 'amina.parent@example.test',
     '12 Seaview Road, Karachi', 'Harbour Books', 'Bachelor degree'),
    (2, 'Omar Siddiqui', 'father', '+92-300-555-0102', 'omar.parent@example.test',
     '44 Garden Street, Karachi', 'Crescent Traders', 'Master degree'),
    (3, 'Sara Khan', 'mother', '+92-300-555-0103', 'sara.parent@example.test',
     '8 Park Lane, Karachi', 'Independent consultant', 'Bachelor degree');

INSERT INTO admission_application (
    application_id, guardian_id, child_name, date_of_birth, inquiry_source,
    inquiry_date, applied_grade, test_date, test_marks, interview_date,
    interview_result, status
) VALUES
    (1, 1, 'Maya Rahman', DATE '2018-03-12', 'phone', DATE '2026-10-01',
     3, DATE '2026-10-10', 55, DATE '2026-10-15', 'cleared', 'enrolled'),
    (2, 2, 'Adam Siddiqui', DATE '2020-05-04', 'walk_in', DATE '2026-10-03',
     1, DATE '2026-10-12', 48, NULL, NULL, 'tested'),
    (3, 3, 'Lina Khan', DATE '2019-08-21', 'facebook', DATE '2026-10-05',
     2, DATE '2026-10-14', 75, DATE '2026-10-20', 'not_cleared', 'rejected'),
    (4, 2, 'Zain Siddiqui', DATE '2017-11-19', 'phone', DATE '2026-12-01',
     4, NULL, NULL, NULL, NULL, 'inquiry');

INSERT INTO teacher (
    teacher_id, full_name, phone, email, designation, join_date, base_salary, status
) VALUES
    (1, 'Nadia Ali', '+92-300-555-0201', 'nadia.teacher@example.test',
     'Primary Teacher', DATE '2022-08-01', 90000.00, 'active'),
    (2, 'Bilal Ahmed', '+92-300-555-0202', 'bilal.teacher@example.test',
     'English Teacher', DATE '2023-02-15', 84000.00, 'active');

INSERT INTO app_user (
    user_id, email, password_hash, role, teacher_id, guardian_id
) VALUES
    (1, 'admissions@example.test', crypt('BayViewDemo2026!', gen_salt('bf', 12)),
     'admissions_officer', NULL, NULL),
    (2, 'admin@example.test', crypt('BayViewDemo2026!', gen_salt('bf', 12)),
     'administrator', NULL, NULL),
    (3, 'teacher@example.test', crypt('BayViewDemo2026!', gen_salt('bf', 12)),
     'teacher', 1, NULL),
    (4, 'hr@example.test', crypt('BayViewDemo2026!', gen_salt('bf', 12)),
     'hr_officer', NULL, NULL),
    (5, 'accounts@example.test', crypt('BayViewDemo2026!', gen_salt('bf', 12)),
     'accounts_officer', NULL, NULL),
    (6, 'management@example.test', crypt('BayViewDemo2026!', gen_salt('bf', 12)),
     'management', NULL, NULL),
    (7, 'parent@example.test', crypt('BayViewDemo2026!', gen_salt('bf', 12)),
     'parent', NULL, 1);

INSERT INTO student (
    student_id, guardian_id, application_id, full_name, date_of_birth,
    gender, address, house_colour, enrolment_date, status, grade_no, section_name
) VALUES
    (1, 1, 1, 'Maya Rahman', DATE '2018-03-12', 'female',
     '12 Seaview Road, Karachi', 'Blue', DATE '2026-11-01', 'active', 2, 'A'),
    (2, 1, NULL, 'Rafi Rahman', DATE '2016-01-30', 'male',
     '12 Seaview Road, Karachi', 'Blue', DATE '2024-08-20', 'active', 4, 'B'),
    (3, 2, NULL, 'Noor Siddiqui', DATE '2017-07-14', 'female',
     '44 Garden Street, Karachi', 'Green', DATE '2025-08-18', 'active', 3, 'B'),
    (4, 3, NULL, 'Hadi Khan', DATE '2020-02-06', 'male',
     '8 Park Lane, Karachi', NULL, DATE '2026-08-17', 'active', 1, 'A');

INSERT INTO teacher_attendance (
    teacher_id, attendance_date, time_in, time_out, status, source, remarks
) VALUES
    (1, date_trunc('month', CURRENT_DATE)::DATE + 1, TIME '08:06', TIME '15:00', 'present', 'machine', NULL),
    (1, date_trunc('month', CURRENT_DATE)::DATE + 2, TIME '08:07', TIME '15:02', 'present', 'machine', NULL),
    (1, date_trunc('month', CURRENT_DATE)::DATE + 3, TIME '08:09', TIME '15:01', 'present', 'machine', NULL),
    (1, date_trunc('month', CURRENT_DATE)::DATE + 4, NULL, NULL, 'absent', 'manual', 'Approved attendance correction'),
    (2, date_trunc('month', CURRENT_DATE)::DATE + 1, TIME '08:00', TIME '15:00', 'present', 'machine', NULL),
    (2, date_trunc('month', CURRENT_DATE)::DATE + 2, NULL, NULL, 'on_leave', 'manual', 'Approved leave');

INSERT INTO teaching_assignment (grade_no, section_name, subject_name, teacher_id) VALUES
    (2, 'A', 'Mathematics', 1),
    (2, 'A', 'Science', 2),
    (3, 'B', 'English', 2),
    (4, 'B', 'Mathematics', 1);

INSERT INTO assessment_result (
    result_id, student_id, subject_name, exam_type, exam_date,
    marks_obtained, total_marks, entered_by
) VALUES
    (1, 1, 'Mathematics', 'monthly', DATE '2026-11-15', 42, 50, 1),
    (2, 3, 'English', 'mid', DATE '2026-11-16', 76, 100, 2);

INSERT INTO grade_fee_rate (grade_no, fee_type, amount, effective_from) VALUES
    (1, 'admission', 10000.00, DATE '2026-01-01'),
    (1, 'tuition', 20000.00, DATE '2026-01-01'),
    (2, 'admission', 12000.00, DATE '2026-01-01'),
    (2, 'tuition', 22000.00, DATE '2026-01-01'),
    (3, 'admission', 14000.00, DATE '2026-01-01'),
    (3, 'tuition', 24000.00, DATE '2026-01-01'),
    (4, 'admission', 16000.00, DATE '2026-01-01'),
    (4, 'tuition', 26000.00, DATE '2026-01-01'),
    (5, 'admission', 18000.00, DATE '2026-01-01'),
    (5, 'tuition', 28000.00, DATE '2026-01-01');

INSERT INTO fee_voucher (
    voucher_id, application_id, fee_type, amount, issue_date, due_date,
    delivery_mode, paid_date, paid_amount, recorded_by
) VALUES
    (1, 1, 'admission', 12000.00, DATE '2026-10-20', DATE '2026-10-31',
     'soft', DATE '2026-10-25', 12000.00, 5);

INSERT INTO fee_voucher (
    voucher_id, student_id, fee_type, billing_month, amount, discount_amount,
    discount_reason, issue_date, due_date, delivery_mode, paid_date, paid_amount, recorded_by
) VALUES
    (2, 1, 'tuition', date_trunc('month', CURRENT_DATE)::DATE, 22000.00, 2000.00,
     'Approved sibling discount', CURRENT_DATE, CURRENT_DATE + 10,
     'soft', CURRENT_DATE, 5000.00, 5),
    (3, 2, 'tuition', (date_trunc('month', CURRENT_DATE) - INTERVAL '1 month')::DATE, 26000.00, 0,
     NULL, (date_trunc('month', CURRENT_DATE) - INTERVAL '1 month')::DATE,
     (date_trunc('month', CURRENT_DATE) - INTERVAL '1 month')::DATE + 10,
     'hard', NULL, 0, NULL),
    (4, 3, 'tuition', date_trunc('month', CURRENT_DATE)::DATE, 24000.00, 0,
     NULL, CURRENT_DATE, CURRENT_DATE + 10,
     'soft', CURRENT_DATE, 24000.00, 5);

SELECT setval(pg_get_serial_sequence('school.guardian', 'guardian_id'),
              (SELECT max(guardian_id) FROM school.guardian), TRUE);
SELECT setval(pg_get_serial_sequence('school.admission_application', 'application_id'),
              (SELECT max(application_id) FROM school.admission_application), TRUE);
SELECT setval(pg_get_serial_sequence('school.teacher', 'teacher_id'),
              (SELECT max(teacher_id) FROM school.teacher), TRUE);
SELECT setval(pg_get_serial_sequence('school.app_user', 'user_id'),
              (SELECT max(user_id) FROM school.app_user), TRUE);
SELECT setval(pg_get_serial_sequence('school.student', 'student_id'),
              (SELECT max(student_id) FROM school.student), TRUE);
SELECT setval(pg_get_serial_sequence('school.assessment_result', 'result_id'),
              (SELECT max(result_id) FROM school.assessment_result), TRUE);
SELECT setval(pg_get_serial_sequence('school.fee_voucher', 'voucher_id'),
              (SELECT max(voucher_id) FROM school.fee_voucher), TRUE);
