import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { pool } from '../db/pool.js';
import { asyncHandler, parseBody } from '../utils/http.js';

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'too_many_login_attempts' }
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(200)
});

function regenerateSession(session) {
  return new Promise((resolve, reject) => {
    session.regenerate((error) => (error ? reject(error) : resolve()));
  });
}

function saveSession(session) {
  return new Promise((resolve, reject) => {
    session.save((error) => (error ? reject(error) : resolve()));
  });
}

router.post('/login', loginLimiter, asyncHandler(async (request, response) => {
  const { email, password } = parseBody(loginSchema, request.body);
  const result = await pool.query(
    `SELECT user_id, email, password_hash, role, teacher_id, guardian_id
     FROM school.app_user
     WHERE email = $1 AND is_active = TRUE`,
    [email]
  );
  const account = result.rows[0];

  if (!account || !(await bcrypt.compare(password, account.password_hash))) {
    response.status(401).json({ error: 'invalid_credentials' });
    return;
  }

  await regenerateSession(request.session);
  request.session.user = {
    userId: account.user_id,
    email: account.email,
    role: account.role,
    teacherId: account.teacher_id,
    guardianId: account.guardian_id
  };
  await saveSession(request.session);
  response.json({ user: request.session.user });
}));

router.post('/logout', asyncHandler(async (request, response) => {
  if (!request.session) {
    response.status(204).end();
    return;
  }

  await new Promise((resolve, reject) => {
    request.session.destroy((error) => (error ? reject(error) : resolve()));
  });
  response.clearCookie('bayview.sid');
  response.status(204).end();
}));

router.get('/me', (request, response) => {
  response.json({ user: request.session?.user ?? null });
});

export default router;
