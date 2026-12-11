import { Router } from 'express';
import { z } from 'zod';
import { withUserTransaction } from '../db/transaction.js';
import { requireRoles } from '../middleware/auth.js';
import { roles } from '../middleware/roles.js';
import { asyncHandler, parseBody } from '../utils/http.js';

const router = Router();
const idSchema = z.coerce.number().int().positive();
const dateOnlySchema = z.iso.date();
const teacherSchema = z.object({
  fullName: z.string().trim().min(1).max(200),
  phone: z.string().trim().min(1).max(40),
  email: z.string().trim().email().max(254).nullable().optional(),
  designation: z.string().trim().min(1).max(120),
  joinDate: dateOnlySchema,
  baseSalary: z.number().min(0),
  status: z.enum(['active', 'on_leave', 'left']).default('active')
});
const assignmentSchema = z.object({
  gradeNo: z.number().int().min(1).max(5),
  sectionName: z.enum(['A', 'B', 'C']),
  subjectName: z.string().trim().min(1).max(120),
  teacherId: z.coerce.number().int().positive()
});

router.get('/teachers', requireRoles(...roles.teacherRecords, 'teacher'), asyncHandler(async (request, response) => {
  const search = typeof request.query.search === 'string' ? request.query.search.trim() : '';
  const values = [`%${search}%`];
  const scope = request.user.role === 'teacher'
    ? (values.push(request.user.teacherId), ` AND teacher_id = $${values.length}`)
    : '';
  const salaryColumn = request.user.role === 'teacher' ? '' : ', base_salary';
  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT teacher_id, full_name, phone, email, designation, join_date, status${salaryColumn}
     FROM school.teacher
     WHERE full_name ILIKE $1${scope}
     ORDER BY full_name
     LIMIT 100`,
    values
  ));
  response.json({ items: result.rows });
}));

router.post('/teachers', requireRoles('hr_officer', 'administrator'), asyncHandler(async (request, response) => {
  const teacher = parseBody(teacherSchema, request.body);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `INSERT INTO school.teacher (
       full_name, phone, email, designation, join_date, base_salary, status
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      teacher.fullName,
      teacher.phone,
      teacher.email?.toLowerCase() ?? null,
      teacher.designation,
      teacher.joinDate,
      teacher.baseSalary,
      teacher.status
    ]
  ));
  response.status(201).json({ teacher: result.rows[0] });
}));

router.patch('/teachers/:teacherId', requireRoles('hr_officer', 'administrator'), asyncHandler(async (request, response) => {
  const teacherId = idSchema.parse(request.params.teacherId);
  const update = parseBody(teacherSchema.partial().strict().refine(
    (value) => Object.keys(value).length > 0,
    'At least one field is required'
  ), request.body);
  const columns = {
    fullName: 'full_name',
    phone: 'phone',
    email: 'email',
    designation: 'designation',
    joinDate: 'join_date',
    baseSalary: 'base_salary',
    status: 'status'
  };
  const entries = Object.entries(update);
  const values = entries.map(([key, value]) => key === 'email' ? value?.toLowerCase() ?? null : value);
  values.push(teacherId);
  const setClause = entries.map(([key], index) => `${columns[key]} = $${index + 1}`).join(', ');
  const result = await withUserTransaction(request.user, (client) => client.query(
    `UPDATE school.teacher
     SET ${setClause}
     WHERE teacher_id = $${values.length}
     RETURNING *`,
    values
  ));
  if (!result.rowCount) {
    response.status(404).json({ error: 'teacher_not_found' });
    return;
  }
  response.json({ teacher: result.rows[0] });
}));

router.get('/assignments', requireRoles('teacher', 'administrator', 'management'), asyncHandler(async (request, response) => {
  const values = [];
  let scope = '';
  if (request.user.role === 'teacher') {
    values.push(request.user.teacherId);
    scope = `WHERE ta.teacher_id = $${values.length}`;
  }

  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT ta.grade_no, ta.section_name, ta.subject_name, ta.teacher_id,
            t.full_name AS teacher_name
     FROM school.teaching_assignment AS ta
     JOIN school.teacher AS t ON t.teacher_id = ta.teacher_id
     ${scope}
     ORDER BY ta.grade_no, ta.section_name, ta.subject_name`,
    values
  ));
  response.json({ items: result.rows });
}));

router.post('/assignments', requireRoles('administrator'), asyncHandler(async (request, response) => {
  const assignment = parseBody(assignmentSchema, request.body);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `INSERT INTO school.teaching_assignment (grade_no, section_name, subject_name, teacher_id)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [
      assignment.gradeNo,
      assignment.sectionName,
      assignment.subjectName,
      assignment.teacherId
    ]
  ));
  response.status(201).json({ assignment: result.rows[0] });
}));

router.delete('/assignments', requireRoles('administrator'), asyncHandler(async (request, response) => {
  const key = parseBody(assignmentSchema.omit({ teacherId: true }), request.body);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `DELETE FROM school.teaching_assignment
     WHERE grade_no = $1 AND section_name = $2 AND subject_name = $3
     RETURNING grade_no`,
    [key.gradeNo, key.sectionName, key.subjectName]
  ));
  if (!result.rowCount) {
    response.status(404).json({ error: 'assignment_not_found' });
    return;
  }
  response.status(204).end();
}));

export default router;
