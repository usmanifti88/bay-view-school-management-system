import pg from 'pg';
import { config } from '../config/env.js';

const { Pool, types } = pg;

types.setTypeParser(types.builtins.DATE, (value) => value);

export const pool = new Pool({
  connectionString: config.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  application_name: 'bay-view-school-api'
});

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error);
});
