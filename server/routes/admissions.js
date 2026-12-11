import { Router } from 'express';
import { z } from 'zod';
import { withUserTransaction } from '../db/transaction.js';
import { requireRoles } from '../middleware/auth.js';
import { roles } from '../middleware/roles.js';
import { asyncHandler, parseBody, parsePagination } from '../utils/http.js';

const router = Router();
const idSchema = z.coerce.number().int().positive();
const dateOnlySchema = z.iso.date();
const guardianSchema = z.object({
  fullName: z.string().trim().min(1).max(200),
  relationshipType: z.enum(['father', 'mother', 'other guardian']),
  phone: z.string().trim().min(1).max(40),
  email: z.string().trim().email().max(254).nullable().optional(),
  address: z.string().trim().min(1).max(500),
  organization: z.string().trim().max(200).nullable().optional(),
  education: z.string().trim().max(200).nullable().optional()
});
const applicationSchema = z.object({
  guardianId: z.coerce.number().int().positive(),
  childName: z.string().trim().min(1).max(200),
  dateOfBirth: dateOnlySchema,
  inquirySource: z.enum(['phone', 'walk_in', 'facebook']),
  inquiryDate: dateOnlySchema.optional(),
  appliedGrade: z.number().int().min(1).max(5)
});
const applicationUpdateSchema = z.object({
  testDate: dateOnlySchema.nullable().optional(),
  testMarks: z.number().min(0).max(100).nullable().optional(),
  offeredGrade: z.number().int().min(1).max(5).nullable().optional(),
  interviewDate: dateOnlySchema.nullable().optional(),
  interviewResult: z.enum(['cleared', 'not_cleared']).nullable().optional(),
  status: z.enum([
    'inquiry', 'form_submitted', 'tested', 'interviewed',
    'offered', 'rejected'
  ]).optional()
}).strict().refine((value) => Object.keys(value).length > 0, 'At least one field is required');

router.get('/guardians', requireRoles(...roles.admissions), asyncHandler(async (request, response) => {
  const search = typeof request.query.search === 'string' ? request.query.search.trim() : '';
  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT guardian_id, full_name, relationship_type, phone, email,
            address, organization, education
     FROM school.guardian
     WHERE full_name ILIKE $1 OR phone ILIKE $1 OR COALESCE(email, '') ILIKE $1
     ORDER BY full_name
     LIMIT 100`,
    [`%${search}%`]
  ));
  response.json({ items: result.rows });
}));

router.post('/guardians', requireRoles(...roles.admissions), asyncHandler(async (request, response) => {
  const guardian = parseBody(guardianSchema, request.body);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `INSERT INTO school.guardian (
       full_name, relationship_type, phone, email, address, organization, education
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      guardian.fullName,
      guardian.relationshipType,
      guardian.phone,
      guardian.email?.toLowerCase() ?? null,
      guardian.address,
      guardian.organization ?? null,
      guardian.education ?? null
    ]
  ));
  response.status(201).json({ guardian: result.rows[0] });
}));

router.patch('/guardians/:guardianId', requireRoles(...roles.admissions), asyncHandler(async (request, response) => {
  const guardianId = idSchema.parse(request.params.guardianId);
  const update = parseBody(guardianSchema.partial().strict().refine(
    (value) => Object.keys(value).length > 0,
    'At least one field is required'
  ), request.body);
  const columns = {
    fullName: 'full_name',
    relationshipType: 'relationship_type',
    phone: 'phone',
    email: 'email',
    address: 'address',
    organization: 'organization',
    education: 'education'
  };
  const entries = Object.entries(update);
  const values = entries.map(([key, value]) => (
    key === 'email' ? value?.toLowerCase() ?? null : value
  ));
  values.push(guardianId);
  const setClause = entries.map(([key], index) => `${columns[key]} = $${index + 1}`).join(', ');
  const result = await withUserTransaction(request.user, (client) => client.query(
    `UPDATE school.guardian
     SET ${setClause}
     WHERE guardian_id = $${values.length}
     RETURNING *`,
    values
  ));
  if (!result.rowCount) {
    response.status(404).json({ error: 'guardian_not_found' });
    return;
  }
  response.json({ guardian: result.rows[0] });
}));

router.get('/applications', requireRoles(
  ...roles.admissions,
  'management'
), asyncHandler(async (request, response) => {
  const { page, pageSize, offset } = parsePagination(request.query);
  const values = [];
  const filters = [];
  if (request.query.status) {
    values.push(z.enum([
      'inquiry', 'form_submitted', 'tested', 'interviewed',
      'offered', 'enrolled', 'rejected'
    ]).parse(request.query.status));
    filters.push(`status = $${values.length}`);
  }
  if (request.query.grade) {
    values.push(z.coerce.number().int().min(1).max(5).parse(request.query.grade));
    filters.push(`applied_grade = $${values.length}`);
  }
  const search = typeof request.query.search === 'string'
    ? request.query.search.trim()
    : '';
  values.push(`%${search}%`);
  filters.push(`(child_name ILIKE $${values.length} OR guardian_name ILIKE $${values.length})`);
  values.push(pageSize, offset);

  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT *
     FROM school.v_admission_intake
     WHERE ${filters.join(' AND ')}
     ORDER BY inquiry_date DESC, application_id DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  ));
  response.json({ items: result.rows, page, pageSize });
}));

router.post('/applications', requireRoles(...roles.admissions), asyncHandler(async (request, response) => {
  const application = parseBody(applicationSchema, request.body);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `INSERT INTO school.admission_application (
       guardian_id, child_name, date_of_birth, inquiry_source, inquiry_date, applied_grade
     )
     VALUES ($1, $2, $3, $4, COALESCE($5, CURRENT_DATE), $6)
     RETURNING *`,
    [
      application.guardianId,
      application.childName,
      application.dateOfBirth,
      application.inquirySource,
      application.inquiryDate ?? null,
      application.appliedGrade
    ]
  ));
  response.status(201).json({ application: result.rows[0] });
}));

router.patch('/applications/:applicationId', requireRoles(...roles.admissions), asyncHandler(async (request, response) => {
  const applicationId = idSchema.parse(request.params.applicationId);
  const update = parseBody(applicationUpdateSchema, request.body);
  const columns = {
    testDate: 'test_date',
    testMarks: 'test_marks',
    offeredGrade: 'offered_grade',
    interviewDate: 'interview_date',
    interviewResult: 'interview_result',
    status: 'status'
  };
  const entries = Object.entries(update);
  const values = entries.map(([, value]) => value);
  values.push(applicationId);
  const assignments = entries.map(([key], index) => `${columns[key]} = $${index + 1}`).join(', ');

  const result = await withUserTransaction(request.user, async (client) => {
    const currentResult = await client.query(
      `SELECT applied_grade, test_marks, offered_grade, interview_result, status
       FROM school.admission_application
       WHERE application_id = $1
       FOR UPDATE`,
      [applicationId]
    );
    if (!currentResult.rowCount) return currentResult;

    const current = currentResult.rows[0];
    const nextTestMarks = Object.hasOwn(update, 'testMarks')
      ? update.testMarks
      : current.test_marks;
    const nextInterviewResult = Object.hasOwn(update, 'interviewResult')
      ? update.interviewResult
      : current.interview_result;
    const nextStatus = update.status ?? current.status;
    let nextOfferedGrade = Object.hasOwn(update, 'offeredGrade')
      ? update.offeredGrade
      : current.offered_grade;
    const testMarksChanged = Object.hasOwn(update, 'testMarks')
      && update.testMarks !== (current.test_marks == null ? null : Number(current.test_marks));
    const offeredGradeChanged = Object.hasOwn(update, 'offeredGrade')
      && update.offeredGrade !== (current.offered_grade == null ? null : Number(current.offered_grade));

    if (testMarksChanged && !offeredGradeChanged) {
      if (nextTestMarks == null) {
        nextOfferedGrade = null;
      } else if (Number(nextTestMarks) >= 60) {
        nextOfferedGrade = Number(current.applied_grade);
      } else if (Number(current.applied_grade) > 1) {
        nextOfferedGrade = Number(current.applied_grade) - 1;
      } else {
        nextOfferedGrade = null;
      }
    }

    if (['offered', 'enrolled'].includes(nextStatus)
        && (nextTestMarks == null || nextOfferedGrade == null || nextInterviewResult !== 'cleared')) {
      const error = new Error(
        'An application can be offered only after test marks are recorded, a grade is recommended, and the interview is cleared'
      );
      error.code = '23514';
      throw error;
    }

    return client.query(
      `UPDATE school.admission_application
       SET ${assignments}
       WHERE application_id = $${values.length}
       RETURNING *`,
      values
    );
  });
  if (!result.rowCount) {
    response.status(404).json({ error: 'application_not_found' });
    return;
  }
  response.json({ application: result.rows[0] });
}));

router.post('/applications/:applicationId/convert', requireRoles(...roles.admissions), asyncHandler(async (request, response) => {
  const applicationId = idSchema.parse(request.params.applicationId);
  const body = parseBody(z.object({
    gender: z.string().trim().min(1).max(40),
    address: z.string().trim().min(1).max(500),
    sectionName: z.enum(['A', 'B', 'C']),
    enrolmentDate: dateOnlySchema.optional(),
    houseColour: z.string().trim().max(80).nullable().optional()
  }), request.body);

  const result = await withUserTransaction(request.user, (client) => client.query(
    `CALL school.convert_application_to_student($1, $2, $3, $4, COALESCE($5::date, CURRENT_DATE), $6, NULL)`,
    [
      applicationId,
      body.gender,
      body.address,
      body.sectionName,
      body.enrolmentDate ?? null,
      body.houseColour ?? null
    ]
  ));
  response.status(201).json({ studentId: result.rows[0]?.p_student_id });
}));

export default router;
