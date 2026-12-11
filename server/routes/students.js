import { Router } from 'express';
import { z } from 'zod';
import { withUserTransaction } from '../db/transaction.js';
import { requireRoles } from '../middleware/auth.js';
import { roles } from '../middleware/roles.js';
import { asyncHandler, parseBody, parsePagination } from '../utils/http.js';

const router = Router();
const idSchema = z.coerce.number().int().positive();
const dateOnlySchema = z.iso.date();
const studentSchema = z.object({
  guardianId: z.coerce.number().int().positive(),
  fullName: z.string().trim().min(1).max(200),
  dateOfBirth: dateOnlySchema,
  gender: z.string().trim().min(1).max(40),
  address: z.string().trim().min(1).max(500),
  houseColour: z.string().trim().max(80).nullable().optional(),
  enrolmentDate: dateOnlySchema,
  status: z.enum(['active', 'left', 'graduated', 'withdrawn']).default('active'),
  gradeNo: z.number().int().min(1).max(5),
  sectionName: z.enum(['A', 'B', 'C'])
});
const studentUpdateSchema = studentSchema.partial().strict().refine(
  (value) => Object.keys(value).length > 0,
  'At least one field is required'
);

function studentScope(user, values) {
  if (user.role === 'parent') {
    values.push(user.guardianId);
    return ` AND s.guardian_id = $${values.length}`;
  }
  if (user.role === 'teacher') {
    values.push(user.teacherId);
    return ` AND EXISTS (
      SELECT 1
      FROM school.teaching_assignment AS ta
      WHERE ta.teacher_id = $${values.length}
        AND ta.grade_no = s.grade_no
        AND ta.section_name = s.section_name
    )`;
  }
  return '';
}

router.get('/', requireRoles(...roles.studentRead), asyncHandler(async (request, response) => {
  const { page, pageSize, offset } = parsePagination(request.query);
  const search = typeof request.query.search === 'string' ? request.query.search.trim() : '';
  const values = [`%${search}%`];
  const scope = studentScope(request.user, values);
  values.push(pageSize, offset);

  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT s.student_id, s.application_id, s.full_name, s.date_of_birth, s.gender, s.address,
            s.house_colour, s.enrolment_date, s.status, s.grade_no, s.section_name,
            g.guardian_id, g.full_name AS guardian_name, g.phone AS guardian_phone
     FROM school.student AS s
     JOIN school.guardian AS g ON g.guardian_id = s.guardian_id
     WHERE s.full_name ILIKE $1${scope}
     ORDER BY s.grade_no, s.section_name, s.full_name
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  ));

  response.json({ items: result.rows, page, pageSize });
}));

router.get('/:studentId', requireRoles(...roles.studentRead), asyncHandler(async (request, response) => {
  const studentId = idSchema.parse(request.params.studentId);
  const values = [studentId];
  const scope = studentScope(request.user, values);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT s.student_id, s.guardian_id, s.application_id, s.full_name,
            s.date_of_birth, s.gender, s.address, s.house_colour, s.enrolment_date,
            s.status, s.grade_no, s.section_name,
            g.full_name AS guardian_name, g.phone AS guardian_phone, g.email AS guardian_email
     FROM school.student AS s
     JOIN school.guardian AS g ON g.guardian_id = s.guardian_id
     WHERE s.student_id = $1${scope}`,
    values
  ));

  if (!result.rowCount) {
    response.status(404).json({ error: 'student_not_found' });
    return;
  }
  response.json({ student: result.rows[0] });
}));

router.post('/', requireRoles(...roles.administrators), asyncHandler(async (request, response) => {
  const student = parseBody(studentSchema, request.body);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `INSERT INTO school.student (
       guardian_id, full_name, date_of_birth, gender, address,
       house_colour, enrolment_date, status, grade_no, section_name
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [
      student.guardianId,
      student.fullName,
      student.dateOfBirth,
      student.gender,
      student.address,
      student.houseColour ?? null,
      student.enrolmentDate,
      student.status,
      student.gradeNo,
      student.sectionName
    ]
  ));
  response.status(201).json({ student: result.rows[0] });
}));

router.patch('/:studentId', requireRoles(...roles.administrators), asyncHandler(async (request, response) => {
  const studentId = idSchema.parse(request.params.studentId);
  const student = parseBody(studentUpdateSchema, request.body);
  const columns = {
    guardianId: 'guardian_id',
    fullName: 'full_name',
    dateOfBirth: 'date_of_birth',
    gender: 'gender',
    address: 'address',
    houseColour: 'house_colour',
    enrolmentDate: 'enrolment_date',
    status: 'status',
    gradeNo: 'grade_no',
    sectionName: 'section_name'
  };
  const entries = Object.entries(student);
  const parameters = entries.map(([, value]) => value);
  parameters.push(studentId);
  const assignments = entries.map(([key], index) => `${columns[key]} = $${index + 1}`).join(', ');

  const result = await withUserTransaction(request.user, (client) => client.query(
    `UPDATE school.student
     SET ${assignments}
     WHERE student_id = $${parameters.length}
     RETURNING *`,
    parameters
  ));
  if (!result.rowCount) {
    response.status(404).json({ error: 'student_not_found' });
    return;
  }
  response.json({ student: result.rows[0] });
}));

router.post('/:studentId/leave', requireRoles(...roles.administrators), asyncHandler(async (request, response) => {
  const studentId = idSchema.parse(request.params.studentId);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `UPDATE school.student
     SET status = 'left'
     WHERE student_id = $1
     RETURNING student_id, full_name, status`,
    [studentId]
  ));
  if (!result.rowCount) {
    response.status(404).json({ error: 'student_not_found' });
    return;
  }
  response.json({ student: result.rows[0] });
}));

export default router;
