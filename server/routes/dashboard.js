import { Router } from 'express';
import { withUserTransaction } from '../db/transaction.js';
import { asyncHandler } from '../utils/http.js';

const router = Router();

router.get('/dashboard', asyncHandler(async (request, response) => {
  const dashboard = await withUserTransaction(request.user, async (client) => {
    switch (request.user.role) {
      case 'admissions_officer': {
        const summary = await client.query(
          `SELECT status, count(*)::INTEGER AS count
           FROM school.admission_application
           GROUP BY status
           ORDER BY status`
        );
        const recent = await client.query(
          `SELECT application_id, child_name, applied_grade, offered_grade, status, inquiry_date
           FROM school.v_admission_intake
           ORDER BY inquiry_date DESC, application_id DESC
           LIMIT 8`
        );
        return { summary: summary.rows, recentApplications: recent.rows };
      }

      case 'administrator': {
        const summary = await client.query(
          `SELECT
             (SELECT count(*)::INTEGER FROM school.student WHERE status = 'active') AS active_students,
             (SELECT count(*)::INTEGER FROM school.teacher WHERE status = 'active') AS active_teachers,
             (SELECT sum(active_students)::INTEGER FROM school.v_student_enrolment) AS enrolled_students,
             (SELECT sum(available_seats)::INTEGER FROM school.v_student_enrolment) AS available_seats`
        );
        const sections = await client.query(
          'SELECT * FROM school.v_student_enrolment ORDER BY grade_no, section_name'
        );
        return { summary: summary.rows[0], sections: sections.rows };
      }

      case 'teacher': {
        const assignments = await client.query(
          `SELECT grade_no, section_name, subject_name
           FROM school.teaching_assignment
           WHERE teacher_id = $1
           ORDER BY grade_no, section_name, subject_name`,
          [request.user.teacherId]
        );
        const attendance = await client.query(
          `SELECT *
           FROM school.v_teacher_monthly_payroll
           WHERE teacher_id = $1
             AND month_start = date_trunc('month', CURRENT_DATE)::DATE`,
          [request.user.teacherId]
        );
        const results = await client.query(
          `SELECT count(*)::INTEGER AS entered_results
           FROM school.assessment_result
           WHERE entered_by = $1
             AND date_trunc('month', exam_date) = date_trunc('month', CURRENT_DATE)`,
          [request.user.teacherId]
        );
        return {
          assignments: assignments.rows,
          attendance: attendance.rows[0] ?? null,
          enteredResults: results.rows[0].entered_results
        };
      }

      case 'hr_officer': {
        const summary = await client.query(
          `SELECT count(*) FILTER (WHERE status = 'active')::INTEGER AS active_teachers,
                  count(*)::INTEGER AS total_teachers
           FROM school.teacher`
        );
        const payroll = await client.query(
          `SELECT count(*)::INTEGER AS teachers_reported,
                  COALESCE(sum(salary_deduction), 0) AS monthly_deductions,
                  COALESCE(sum(late_arrivals), 0)::INTEGER AS late_arrivals
           FROM school.v_teacher_monthly_payroll
           WHERE month_start = date_trunc('month', CURRENT_DATE)::DATE`
        );
        return { summary: summary.rows[0], payroll: payroll.rows[0] };
      }

      case 'accounts_officer': {
        const summary = await client.query(
          `SELECT count(*)::INTEGER AS total_vouchers,
                  COALESCE(sum(payable_amount), 0) AS total_billed,
                  COALESCE(sum(paid_amount), 0) AS total_collected,
                  COALESCE(sum(outstanding_amount), 0) AS outstanding_dues,
                  count(*) FILTER (WHERE status = 'overdue')::INTEGER AS overdue_vouchers
           FROM school.v_fee_voucher_status`
        );
        const statusCounts = await client.query(
          `SELECT status, count(*)::INTEGER AS count
           FROM school.v_fee_voucher_status
           GROUP BY status
           ORDER BY status`
        );
        return { summary: summary.rows[0], voucherStatuses: statusCounts.rows };
      }

      case 'management': {
        const students = await client.query(
          `SELECT
                  (SELECT count(*)::INTEGER
                   FROM school.student
                   WHERE status = 'active') AS active_students,
                  COALESCE(sum(available_seats), 0)::INTEGER AS available_seats
           FROM school.v_student_enrolment`
        );
        const admissions = await client.query(
          `SELECT count(*)::INTEGER AS applications,
                  count(*) FILTER (WHERE status = 'offered')::INTEGER AS offers,
                  count(*) FILTER (WHERE status = 'enrolled')::INTEGER AS enrolled
           FROM school.admission_application`
        );
        const finance = await client.query(
          `SELECT COALESCE(sum(paid_amount), 0) AS collected,
                  COALESCE(sum(outstanding_amount), 0) AS outstanding
           FROM school.v_fee_voucher_status`
        );
        const payroll = await client.query(
          `SELECT COALESCE(sum(salary_deduction), 0) AS deductions,
                  COALESCE(sum(late_arrivals), 0)::INTEGER AS late_arrivals
           FROM school.v_teacher_monthly_payroll
           WHERE month_start = date_trunc('month', CURRENT_DATE)::DATE`
        );
        return {
          students: students.rows[0],
          admissions: admissions.rows[0],
          finance: finance.rows[0],
          payroll: payroll.rows[0]
        };
      }

      case 'parent': {
        const children = await client.query(
          `SELECT student_id, full_name, grade_no, section_name, status
           FROM school.student
           WHERE guardian_id = $1
           ORDER BY full_name`,
          [request.user.guardianId]
        );
        const fees = await client.query(
          `SELECT count(*)::INTEGER AS vouchers,
                  COALESCE(sum(outstanding_amount), 0) AS outstanding
           FROM school.v_fee_voucher_status
           WHERE student_id IN (
             SELECT student_id FROM school.student WHERE guardian_id = $1
           ) OR application_id IN (
             SELECT application_id
             FROM school.admission_application
             WHERE guardian_id = $1
           )`,
          [request.user.guardianId]
        );
        return { children: children.rows, fees: fees.rows[0] };
      }

      default:
        return {};
    }
  });

  response.json({ dashboard });
}));

export default router;
