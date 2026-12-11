import { pool } from './pool.js';

export async function withUserTransaction(user, operation) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query(
      `SELECT set_config('school.current_role', $1, TRUE),
              set_config('school.current_user_id', $2, TRUE)`,
      [user.role, String(user.userId)]
    );

    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.error('PostgreSQL transaction rollback failed:', rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
}
