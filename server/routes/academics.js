import { Router } from 'express';
import { z } from 'zod';
import { withUserTransaction } from '../db/transaction.js';
import { requireRoles } from '../middleware/auth.js';
import { asyncHandler, parseBody, parsePagination } from '../utils/http.js';

const router = Router();
const idSchema = z.coerce.number().int().positive();
const dateOnlySchema = z.iso.date();
const assessmentBaseSchema = z.object({
  studentId: z.coerce.number().int().positive(),
  subjectName: z.string().trim().min(1).max(120),
  examType: z.enum(['monthly', 'mid', 'final']),
  examDate: dateOnlySchema,
  marksObtained: z.number().min(0),
  totalMarks: z.number().positive()
});
const assessmentSchema = assessmentBaseSchema.refine((value) => value.marksObtained <= value.totalMarks, {
  path: ['marksObtained'],
  message: 'Marks cannot exceed total marks'
});

function assessmentScope(user, values) {
  if (user.role === 'parent') {
    values.push(user.guardianId);
    return ` AND s.guardian_id = $${values.length}`;
  }
  if (user.role === 'teacher') {
    values.push(user.teacherId);
    return ` AND EXISTS (
      SELECT 1 FROM school.teaching_assignment AS ta
      WHERE ta.teacher_id = $${values.length}
        AND ta.grade_no = s.grade_no
        AND ta.section_name = s.section_name
        AND ta.subject_name = r.subject_name
    )`;
  }
  return '';
}

router.get('/assessments', requireRoles(
  'teacher', 'parent', 'administrator', 'management'
), asyncHandler(async (request, response) => {
  const { page, pageSize, offset } = parsePagination(request.query);
  const values = [];
  const filters = [];
  if (request.query.studentId) {
    values.push(idSchema.parse(request.query.studentId));
    filters.push(`r.student_id = $${values.length}`);
  }
  if (request.query.examType) {
    values.push(z.enum(['monthly', 'mid', 'final']).parse(request.query.examType));
    filters.push(`r.exam_type = $${values.length}`);
  }
  const scope = assessmentScope(request.user, values);
  values.push(pageSize, offset);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT r.result_id, r.student_id, s.full_name AS student_name,
            s.grade_no, s.section_name, r.subject_name, r.exam_type, r.exam_date,
            r.marks_obtained, r.total_marks, r.entered_by,
            teacher.full_name AS entered_by_name
     FROM school.assessment_result AS r
     JOIN school.student AS s ON s.student_id = r.student_id
     JOIN school.teacher AS teacher ON teacher.teacher_id = r.entered_by
     WHERE TRUE ${filters.length ? `AND ${filters.join(' AND ')}` : ''}${scope}
     ORDER BY r.exam_date DESC, s.full_name
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  ));
  response.json({ items: result.rows, page, pageSize });
}));

router.post('/assessments', requireRoles('teacher'), asyncHandler(async (request, response) => {
  const assessment = parseBody(assessmentSchema, request.body);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `INSERT INTO school.assessment_result (
       student_id, subject_name, exam_type, exam_date,
       marks_obtained, total_marks, entered_by
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      assessment.studentId,
      assessment.subjectName,
      assessment.examType,
      assessment.examDate,
      assessment.marksObtained,
      assessment.totalMarks,
      request.user.teacherId
    ]
  ));
  response.status(201).json({ assessment: result.rows[0] });
}));

router.patch('/assessments/:resultId', requireRoles('teacher'), asyncHandler(async (request, response) => {
  const resultId = idSchema.parse(request.params.resultId);
  const update = parseBody(assessmentBaseSchema.omit({ studentId: true }).partial().strict().refine(
    (value) => Object.keys(value).length > 0,
    'At least one field is required'
  ), request.body);
  const columns = {
    subjectName: 'subject_name',
    examType: 'exam_type',
    examDate: 'exam_date',
    marksObtained: 'marks_obtained',
    totalMarks: 'total_marks'
  };
  const entries = Object.entries(update);
  const values = entries.map(([, value]) => value);
  values.push(resultId, request.user.teacherId);
  const setClause = entries.map(([key], index) => `${columns[key]} = $${index + 1}`).join(', ');
  const result = await withUserTransaction(request.user, (client) => client.query(
    `UPDATE school.assessment_result
     SET ${setClause}
     WHERE result_id = $${values.length - 1}
       AND entered_by = $${values.length}
     RETURNING *`,
    values
  ));
  if (!result.rowCount) {
    response.status(404).json({ error: 'assessment_not_found' });
    return;
  }
  response.json({ assessment: result.rows[0] });
}));

export default router;
