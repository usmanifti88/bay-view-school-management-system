import { Router } from 'express';
import { z } from 'zod';
import { withUserTransaction } from '../db/transaction.js';
import { requireRoles } from '../middleware/auth.js';
import { asyncHandler, parseBody } from '../utils/http.js';

const router = Router();
const idSchema = z.coerce.number().int().positive();
const dateOnlySchema = z.iso.date();
const attendanceSchema = z.object({
  teacherId: z.coerce.number().int().positive(),
  attendanceDate: dateOnlySchema,
  timeIn: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable(),
  timeOut: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).nullable(),
  status: z.enum(['present', 'absent', 'on_leave']),
  source: z.enum(['machine', 'manual']),
  remarks: z.string().trim().max(500).nullable().optional()
}).refine((value) => value.status !== 'present' || value.timeIn !== null, {
  path: ['timeIn'],
  message: 'A present attendance record requires a time-in value'
});

router.get('/', requireRoles('administrator', 'hr_officer', 'management', 'teacher'), asyncHandler(async (request, response) => {
  const values = [];
  const filters = [];
  if (request.user.role === 'teacher') {
    values.push(request.user.teacherId);
    filters.push(`attendance.teacher_id = $${values.length}`);
  } else if (request.query.teacherId) {
    values.push(idSchema.parse(request.query.teacherId));
    filters.push(`attendance.teacher_id = $${values.length}`);
  }
  if (request.query.month) {
    const month = z.string().regex(/^\d{4}-\d{2}$/).parse(request.query.month);
    values.push(`${month}-01`);
    filters.push(`attendance_date >= $${values.length}::date`);
    values.push(`${month}-01`);
    filters.push(`attendance_date < ($${values.length}::date + INTERVAL '1 month')`);
  }

  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT attendance.teacher_id, teacher.full_name AS teacher_name,
            attendance.attendance_date, attendance.time_in, attendance.time_out,
            attendance.status, attendance.source, attendance.remarks
     FROM school.teacher_attendance AS attendance
     JOIN school.teacher AS teacher ON teacher.teacher_id = attendance.teacher_id
     ${filters.length ? `WHERE ${filters.join(' AND ')}` : ''}
     ORDER BY attendance.attendance_date DESC, teacher.full_name`,
    values
  ));
  response.json({ items: result.rows });
}));

router.get('/payroll', requireRoles('administrator', 'hr_officer', 'management'), asyncHandler(async (request, response) => {
  const month = z.string().regex(/^\d{4}-\d{2}$/).parse(request.query.month);
  const result = await withUserTransaction(request.user, (client) => client.query(
    'CALL school.calculate_monthly_teacher_deductions($1::date, NULL)',
    [`${month}-01`]
  ));
  response.json({ month, items: result.rows[0]?.p_summary ?? [] });
}));

router.put('/', requireRoles('administrator', 'hr_officer'), asyncHandler(async (request, response) => {
  const record = parseBody(attendanceSchema, request.body);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `INSERT INTO school.teacher_attendance (
       teacher_id, attendance_date, time_in, time_out, status, source, remarks
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (teacher_id, attendance_date)
     DO UPDATE SET
       time_in = EXCLUDED.time_in,
       time_out = EXCLUDED.time_out,
       status = EXCLUDED.status,
       source = EXCLUDED.source,
       remarks = EXCLUDED.remarks
     RETURNING *`,
    [
      record.teacherId,
      record.attendanceDate,
      record.timeIn,
      record.timeOut,
      record.status,
      record.source,
      record.remarks ?? null
    ]
  ));
  response.json({ attendance: result.rows[0] });
}));

export default router;
