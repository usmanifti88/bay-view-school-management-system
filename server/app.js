import cors from 'cors';
import express from 'express';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import helmet from 'helmet';
import { config } from './config/env.js';
import { pool } from './db/pool.js';
import { requireAuth } from './middleware/auth.js';
import { sendError, asyncHandler } from './utils/http.js';
import authRouter from './routes/auth.js';
import apiRouter from './routes/index.js';

const PgSessionStore = connectPgSimple(session);
export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', config.isProduction ? 1 : false);
app.use(helmet());
app.use(cors({
  origin: config.clientOrigin,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type']
}));
app.use(express.json({ limit: '1mb' }));
app.use(session({
  name: 'bayview.sid',
  store: new PgSessionStore({
    pool,
    schemaName: 'school',
    tableName: 'session',
    createTableIfMissing: false
  }),
  secret: config.sessionSecret,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    sameSite: 'strict',
    secure: config.isProduction,
    maxAge: 8 * 60 * 60 * 1000
  }
}));

app.get('/health', asyncHandler(async (_request, response) => {
  await pool.query('SELECT 1');
  response.json({ status: 'ok' });
}));
app.use('/api/auth', authRouter);
app.use('/api', requireAuth, apiRouter);
app.use(sendError);

if (process.env.NODE_ENV !== 'test') {
  const server = app.listen(config.port, () => {
    console.log(`School management API listening on port ${config.port}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
