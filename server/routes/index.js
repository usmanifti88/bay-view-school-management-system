import { Router } from 'express';
import academicsRouter from './academics.js';
import admissionsRouter from './admissions.js';
import attendanceRouter from './attendance.js';
import dashboardRouter from './dashboard.js';
import financeRouter from './finance.js';
import reportsRouter from './reports.js';
import staffRouter from './staff.js';
import studentsRouter from './students.js';

const router = Router();

router.use(dashboardRouter);
router.use('/admissions', admissionsRouter);
router.use('/students', studentsRouter);
router.use('/', staffRouter);
router.use('/', academicsRouter);
router.use('/attendance', attendanceRouter);
router.use('/finance', financeRouter);
router.use('/reports', reportsRouter);

export default router;
