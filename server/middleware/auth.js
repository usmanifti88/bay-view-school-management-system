import { pool } from '../db/pool.js';
import { asyncHandler } from '../utils/http.js';

export const requireAuth = asyncHandler(async (request, response, next) => {
  if (!request.session?.user) {
    response.status(401).json({ error: 'authentication_required' });
    return;
  }

  const result = await pool.query(
    `SELECT user_id, email, role, teacher_id, guardian_id
     FROM school.app_user
     WHERE user_id = $1 AND is_active = TRUE`,
    [request.session.user.userId]
  );
  const account = result.rows[0];
  if (!account) {
    await new Promise((resolve, reject) => {
      request.session.destroy((error) => (error ? reject(error) : resolve()));
    });
    response.clearCookie('bayview.sid');
    response.status(401).json({ error: 'authentication_required' });
    return;
  }

  request.user = {
    userId: account.user_id,
    email: account.email,
    role: account.role,
    teacherId: account.teacher_id,
    guardianId: account.guardian_id
  };
  request.session.user = request.user;
  next();
});

export function requireRoles(...roles) {
  return function roleGuard(request, response, next) {
    if (!request.user || !roles.includes(request.user.role)) {
      response.status(403).json({ error: 'forbidden' });
      return;
    }
    next();
  };
}
