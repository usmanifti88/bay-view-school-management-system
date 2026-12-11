import { Router } from 'express';
import { z } from 'zod';
import { withUserTransaction } from '../db/transaction.js';
import { requireRoles } from '../middleware/auth.js';
import { roles } from '../middleware/roles.js';
import { asyncHandler, parseBody, parsePagination } from '../utils/http.js';

const router = Router();
const idSchema = z.coerce.number().int().positive();
const voucherPageSchema = z.enum(['paid', 'partially_paid', 'unpaid', 'overdue']);
const dateOnlySchema = z.iso.date();
const paymentSchema = z.object({
  amount: z.number().positive(),
  paidDate: dateOnlySchema.optional()
});

router.get('/applications/offered', requireRoles(...roles.financeWrite), asyncHandler(async (request, response) => {
  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT application_id, child_name, offered_grade, status
     FROM school.admission_application
     WHERE status = 'offered' AND offered_grade IS NOT NULL
     ORDER BY child_name`
  ));
  response.json({ items: result.rows });
}));

router.get('/fees', requireRoles(...roles.financeRead), asyncHandler(async (request, response) => {
  const { page, pageSize, offset } = parsePagination(request.query);
  const values = [];
  const filters = [];
  if (request.user.role === 'parent') {
    values.push(request.user.guardianId);
    filters.push(`(
      student_id IN (SELECT student_id FROM school.student WHERE guardian_id = $${values.length})
      OR application_id IN (
        SELECT application_id FROM school.admission_application WHERE guardian_id = $${values.length}
      )
    )`);
  }
  if (request.query.status) {
    values.push(voucherPageSchema.parse(request.query.status));
    filters.push(`status = $${values.length}`);
  }
  if (request.query.studentId && request.user.role !== 'parent') {
    values.push(idSchema.parse(request.query.studentId));
    filters.push(`student_id = $${values.length}`);
  }
  values.push(pageSize, offset);

  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT *
     FROM school.v_fee_voucher_status
     ${filters.length ? `WHERE ${filters.join(' AND ')}` : ''}
     ORDER BY due_date DESC, voucher_id DESC
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  ));
  response.json({ items: result.rows, page, pageSize });
}));

router.get('/rates', requireRoles('accounts_officer', 'administrator', 'management'), asyncHandler(async (request, response) => {
  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT grade_no, fee_type, amount, effective_from, effective_to
     FROM school.grade_fee_rate
     ORDER BY grade_no, fee_type, effective_from DESC`
  ));
  response.json({ items: result.rows });
}));

router.post('/rates', requireRoles(...roles.financeWrite), asyncHandler(async (request, response) => {
  const rate = parseBody(z.object({
    gradeNo: z.number().int().min(1).max(5),
    feeType: z.enum(['admission', 'tuition']),
    amount: z.number().min(0),
    effectiveFrom: dateOnlySchema,
    effectiveTo: dateOnlySchema.nullable().optional()
  }), request.body);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `INSERT INTO school.grade_fee_rate (grade_no, fee_type, amount, effective_from, effective_to)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [
      rate.gradeNo,
      rate.feeType,
      rate.amount,
      rate.effectiveFrom,
      rate.effectiveTo ?? null
    ]
  ));
  response.status(201).json({ rate: result.rows[0] });
}));

router.patch('/rates/:gradeNo/:feeType/:effectiveFrom', requireRoles(...roles.financeWrite), asyncHandler(async (request, response) => {
  const gradeNo = z.coerce.number().int().min(1).max(5).parse(request.params.gradeNo);
  const feeType = z.enum(['admission', 'tuition']).parse(request.params.feeType);
  const effectiveFrom = dateOnlySchema.parse(request.params.effectiveFrom);
  const update = parseBody(z.object({
    amount: z.number().min(0),
    effectiveTo: dateOnlySchema.nullable()
  }).strict(), request.body);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `UPDATE school.grade_fee_rate
     SET amount = $1, effective_to = $2
     WHERE grade_no = $3 AND fee_type = $4 AND effective_from = $5
     RETURNING *`,
    [update.amount, update.effectiveTo, gradeNo, feeType, effectiveFrom]
  ));
  if (!result.rowCount) {
    response.status(404).json({ error: 'fee_rate_not_found' });
    return;
  }
  response.json({ rate: result.rows[0] });
}));

router.get('/fees/:voucherId', requireRoles(...roles.financeRead), asyncHandler(async (request, response) => {
  const voucherId = idSchema.parse(request.params.voucherId);
  const values = [voucherId];
  let scope = '';
  if (request.user.role === 'parent') {
    values.push(request.user.guardianId);
    scope = ` AND (
      student_id IN (SELECT student_id FROM school.student WHERE guardian_id = $2)
      OR application_id IN (
        SELECT application_id FROM school.admission_application WHERE guardian_id = $2
      )
    )`;
  }
  const result = await withUserTransaction(request.user, (client) => client.query(
    `SELECT *
     FROM school.v_fee_voucher_status
     WHERE voucher_id = $1${scope}`,
    values
  ));
  if (!result.rowCount) {
    response.status(404).json({ error: 'voucher_not_found' });
    return;
  }
  response.json({ voucher: result.rows[0] });
}));

router.post('/fees/admission-vouchers', requireRoles(...roles.financeWrite), asyncHandler(async (request, response) => {
  const body = parseBody(z.object({
    applicationId: z.coerce.number().int().positive(),
    dueDate: dateOnlySchema,
    deliveryMode: z.enum(['soft', 'hard']),
    discountAmount: z.number().min(0).default(0),
    discountReason: z.string().trim().max(500).nullable().optional()
  }), request.body);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `CALL school.generate_admission_voucher($1, $2, $3, $4, $5, NULL)`,
    [
      body.applicationId,
      body.dueDate,
      body.deliveryMode,
      body.discountAmount,
      body.discountReason ?? null
    ]
  ));
  response.status(201).json({ voucherId: result.rows[0]?.p_voucher_id });
}));

router.post('/fees/tuition-vouchers', requireRoles(...roles.financeWrite), asyncHandler(async (request, response) => {
  const body = parseBody(z.object({
    studentId: z.coerce.number().int().positive(),
    billingMonth: z.string().regex(/^\d{4}-\d{2}$/),
    dueDate: dateOnlySchema,
    deliveryMode: z.enum(['soft', 'hard']),
    discountAmount: z.number().min(0).default(0),
    discountReason: z.string().trim().max(500).nullable().optional()
  }), request.body);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `CALL school.generate_tuition_voucher($1, $2::date, $3, $4, $5, $6, NULL)`,
    [
      body.studentId,
      `${body.billingMonth}-01`,
      body.dueDate,
      body.deliveryMode,
      body.discountAmount,
      body.discountReason ?? null
    ]
  ));
  response.status(201).json({ voucherId: result.rows[0]?.p_voucher_id });
}));

router.post('/fees/:voucherId/payments', requireRoles(...roles.financeWrite), asyncHandler(async (request, response) => {
  const voucherId = idSchema.parse(request.params.voucherId);
  const body = parseBody(paymentSchema, request.body);
  const result = await withUserTransaction(request.user, async (client) => {
    const todayResult = await client.query('SELECT CURRENT_DATE::text AS today');
    const paidDate = body.paidDate ?? todayResult.rows[0].today;
    if (paidDate > todayResult.rows[0].today) {
      const error = new Error('Payment date cannot be in the future');
      error.code = '23514';
      throw error;
    }
    await client.query(
      'CALL school.record_fee_payment($1, $2, $3, $4)',
      [voucherId, body.amount, paidDate, request.user.userId]
    );
    return client.query(
      'SELECT * FROM school.v_fee_voucher_status WHERE voucher_id = $1',
      [voucherId]
    );
  });
  response.json({ voucher: result.rows[0] });
}));

router.patch('/fees/:voucherId/discount', requireRoles(...roles.financeWrite), asyncHandler(async (request, response) => {
  const voucherId = idSchema.parse(request.params.voucherId);
  const body = parseBody(z.object({
    discountAmount: z.number().min(0),
    discountReason: z.string().trim().min(1).max(500).nullable()
  }), request.body);
  const result = await withUserTransaction(request.user, (client) => client.query(
    `UPDATE school.fee_voucher
     SET discount_amount = $1, discount_reason = $2
     WHERE voucher_id = $3
       AND paid_amount <= amount - $1
     RETURNING voucher_id`,
    [body.discountAmount, body.discountReason, voucherId]
  ));
  if (!result.rowCount) {
    response.status(404).json({ error: 'voucher_not_found_or_discount_exceeds_balance' });
    return;
  }
  response.json({ voucherId });
}));

export default router;
