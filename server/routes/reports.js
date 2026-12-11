import { Router } from 'express';
import { z } from 'zod';
import { withUserTransaction } from '../db/transaction.js';
import { requireRoles } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();

router.get('/admissions', requireRoles('admissions_officer', 'administrator', 'management'), asyncHandler(async (request, response) => {
  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT status, applied_grade,
            count(*)::INTEGER AS application_count,
            count(*) FILTER (WHERE test_marks >= 60)::INTEGER AS successful_tests,
            count(*) FILTER (WHERE test_marks < 60)::INTEGER AS unsuccessful_tests
     FROM school.admission_application
     GROUP BY status, applied_grade
     ORDER BY applied_grade, status`
  ));
  const bySource = await withUserTransaction(request.user, (client) => client.query(
    `SELECT inquiry_source, count(*)::INTEGER AS inquiry_count
     FROM school.admission_application
     GROUP BY inquiry_source
     ORDER BY inquiry_source`
  ));
  response.json({ byStatusAndGrade: result.rows, byInquirySource: bySource.rows });
}));

router.get('/enrolment', requireRoles('administrator', 'management', 'admissions_officer'), asyncHandler(async (request, response) => {
  const result = await withUserTransaction(request.user, (client) => client.query(
    'SELECT * FROM school.v_student_enrolment ORDER BY grade_no, section_name'
  ));
  response.json({ items: result.rows });
}));

router.get('/classes', requireRoles('administrator', 'management', 'teacher'), asyncHandler(async (request, response) => {
  const values = [];
  let scope = '';
  if (request.user.role === 'teacher') {
    values.push(request.user.teacherId);
    scope = `AND EXISTS (
      SELECT 1 FROM school.teaching_assignment AS assignment
      WHERE assignment.teacher_id = $1
        AND assignment.grade_no = classes.grade_no
        AND assignment.section_name = classes.section_name
    )`;
  }
  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT *
     FROM school.v_class_lists AS classes
     WHERE TRUE ${scope}
     ORDER BY grade_no, section_name, student_name`,
    values
  ));
  response.json({ items: result.rows });
}));

router.get('/finance', requireRoles('accounts_officer', 'administrator', 'management'), asyncHandler(async (request, response) => {
  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT
       count(*)::INTEGER AS total_vouchers,
       COALESCE(sum(amount), 0) AS total_billed,
       COALESCE(sum(discount_amount), 0) AS total_discounts,
       COALESCE(sum(paid_amount), 0) AS total_collected,
       COALESCE(sum(outstanding_amount), 0) AS outstanding_dues,
       count(*) FILTER (WHERE status = 'overdue')::INTEGER AS overdue_vouchers
     FROM school.v_fee_voucher_status`
  ));
  const byGrade = await withUserTransaction(request.user, (client) => client.query(
    `SELECT COALESCE(student.grade_no, application.offered_grade, application.applied_grade) AS grade_no,
            COALESCE(sum(voucher.outstanding_amount), 0) AS outstanding_dues
     FROM school.v_fee_voucher_status AS voucher
     LEFT JOIN school.student AS student ON student.student_id = voucher.student_id
     LEFT JOIN school.admission_application AS application
       ON application.application_id = voucher.application_id
     GROUP BY COALESCE(student.grade_no, application.offered_grade, application.applied_grade)
     ORDER BY grade_no`
  ));
  response.json({ summary: result.rows[0], outstandingByGrade: byGrade.rows });
}));

router.get('/payroll', requireRoles('hr_officer', 'administrator', 'management'), asyncHandler(async (request, response) => {
  const month = z.string().regex(/^\d{4}-\d{2}$/).parse(request.query.month);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT *
     FROM school.v_teacher_monthly_payroll
     WHERE month_start = $1::date
     ORDER BY teacher_name`,
    [`${month}-01`]
  ));
  response.json({ month, items: result.rows });
}));

export default router;
