import assert from 'node:assert/strict';
import { test } from 'node:test';
import request from 'supertest';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

test('session authentication and role-specific record scoping', {
  skip: !testDatabaseUrl
}, async () => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL = testDatabaseUrl;
  process.env.SESSION_SECRET = 'integration-test-session-secret-32-chars';
  process.env.CLIENT_ORIGIN = 'http://localhost:5173';

  const [{ app }, { pool }] = await Promise.all([
    import('../app.js'),
    import('../db/pool.js')
  ]);
  let applicationId;

  try {
    await request(app).get('/api/students').expect(401);
    await request(app).get('/health').expect(200);

    const parent = request.agent(app);
    await parent
      .post('/api/auth/login')
      .send({ email: 'parent@example.test', password: 'wrong-password' })
      .expect(401);
    await parent
      .post('/api/auth/login')
      .send({ email: 'parent@example.test', password: 'BayViewDemo2026!' })
      .expect(200);

    const children = await parent.get('/api/students').expect(200);
    assert.ok(children.body.items.length > 0);
    assert.ok(children.body.items.every((student) => student.guardian_id === '1'));
    await parent.get('/api/students/3').expect(404);
    await parent.post('/api/students').send({}).expect(403);

    const parentFees = await parent.get('/api/finance/fees').expect(200);
    assert.ok(parentFees.body.items.every((voucher) => (
      voucher.student_id === null
      || ['1', '2'].includes(voucher.student_id)
    )));
    await parent.post('/api/auth/logout').expect(204);
    await parent.get('/api/students').expect(401);

    const admissions = request.agent(app);
    await admissions
      .post('/api/auth/login')
      .send({ email: 'admissions@example.test', password: 'BayViewDemo2026!' })
      .expect(200);
    const applicantName = `API Test Applicant ${Date.now()}`;
    const createdApplication = await admissions
      .post('/api/admissions/applications')
      .send({
        guardianId: 3,
        childName: applicantName,
        dateOfBirth: '2018-01-01',
        inquirySource: 'phone',
        inquiryDate: '2026-12-12',
        appliedGrade: 3
      })
      .expect(201);
    applicationId = createdApplication.body.application.application_id;
    assert.equal(createdApplication.body.application.inquiry_date, '2026-12-12');

    await admissions
      .patch(`/api/admissions/applications/${applicationId}`)
      .send({ status: 'offered' })
      .expect(400);

    await admissions
      .patch(`/api/admissions/applications/${applicationId}`)
      .send({
        interviewDate: '2026-12-12',
        interviewResult: 'cleared',
        status: 'interviewed'
      })
      .expect(200);
    await admissions
      .patch(`/api/admissions/applications/${applicationId}`)
      .send({ status: 'offered' })
      .expect(400);
    await admissions
      .patch(`/api/admissions/applications/${applicationId}`)
      .send({
        interviewDate: null,
        interviewResult: null,
        status: 'form_submitted'
      })
      .expect(200);

    const testedApplication = await admissions
      .patch(`/api/admissions/applications/${applicationId}`)
      .send({
        testDate: '2026-12-12',
        testMarks: 80,
        status: 'tested'
      })
      .expect(200);
    assert.equal(testedApplication.body.application.test_date, '2026-12-12');

    await admissions
      .patch(`/api/admissions/applications/${applicationId}`)
      .send({ status: 'offered' })
      .expect(400);

    const offeredApplication = await admissions
      .patch(`/api/admissions/applications/${applicationId}`)
      .send({
        interviewDate: '2026-12-12',
        interviewResult: 'cleared',
        status: 'offered'
      })
      .expect(200);
    assert.equal(offeredApplication.body.application.interview_date, '2026-12-12');

    const accounts = request.agent(app);
    await accounts
      .post('/api/auth/login')
      .send({ email: 'accounts@example.test', password: 'BayViewDemo2026!' })
      .expect(200);
    const createdVoucher = await accounts
      .post('/api/finance/fees/admission-vouchers')
      .send({
        applicationId,
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
        deliveryMode: 'soft'
      });
    assert.equal(createdVoucher.status, 201, JSON.stringify(createdVoucher.body));
    await accounts
      .post(`/api/finance/fees/${createdVoucher.body.voucherId}/payments`)
      .send({
        amount: 1000,
        paidDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      })
      .expect(400);
    await accounts
      .post(`/api/finance/fees/${createdVoucher.body.voucherId}/payments`)
      .send({
        amount: 14000,
        paidDate: new Date().toISOString().slice(0, 10)
      })
      .expect(200);
    await accounts.post('/api/auth/logout').expect(204);

    const converted = await admissions
      .post(`/api/admissions/applications/${applicationId}/convert`)
      .send({
        gender: 'unspecified',
        address: 'API test address',
        sectionName: 'C',
        enrolmentDate: new Date().toISOString().slice(0, 10)
      })
      .expect(201);
    assert.ok(converted.body.studentId);
    await admissions.post('/api/auth/logout').expect(204);

    const teacher = request.agent(app);
    const teacherSession = await teacher
      .post('/api/auth/login')
      .send({ email: 'teacher@example.test', password: 'BayViewDemo2026!' })
      .expect(200);
    const teacherAttendance = await teacher
      .get('/api/attendance?month=2026-12')
      .expect(200);
    assert.ok(teacherAttendance.body.items.every(
      (row) => String(row.teacher_id) === String(teacherSession.body.user.teacherId)
    ));
    await teacher.get('/api/attendance/payroll?month=2026-12').expect(403);
    const unrelatedResults = await teacher
      .get('/api/assessments?studentId=3')
      .expect(200);
    assert.equal(unrelatedResults.body.items.length, 0);

    await teacher
      .post('/api/assessments')
      .send({
        studentId: 4,
        subjectName: 'Mathematics',
        examType: 'mid',
        examDate: '2026-12-20',
        marksObtained: 10,
        totalMarks: 20
      })
      .expect(400);
    await teacher.post('/api/auth/logout').expect(204);

    for (const [email, path, createStatus] of [
      ['admin@example.test', '/api/students', 400],
      ['hr@example.test', '/api/teachers', 403],
      ['management@example.test', '/api/reports/finance', 403]
    ]) {
      const user = request.agent(app);
      await user
        .post('/api/auth/login')
        .send({ email, password: 'BayViewDemo2026!' })
        .expect(200);
      await user.get(path).expect(200);
      if (email === 'management@example.test') {
        const managementDashboard = await user.get('/api/dashboard').expect(200);
        const activeStudents = await user
          .get('/api/students?pageSize=100')
          .expect(200);
        assert.equal(
          Number(managementDashboard.body.dashboard.students.active_students),
          activeStudents.body.items.filter((student) => student.status === 'active').length
        );
      }
      await user.post('/api/students').send({}).expect(createStatus);
      if (email === 'admin@example.test') {
        const invalidStudent = {
          guardianId: 1,
          fullName: 'Invalid Student Test',
          dateOfBirth: '2018-01-01',
          gender: 'unspecified',
          address: 'API test address',
          enrolmentDate: new Date().toISOString().slice(0, 10),
          status: 'active',
          gradeNo: 6,
          sectionName: 'A'
        };
        await user.post('/api/students').send(invalidStudent).expect(400);
        await user.post('/api/students').send({
          ...invalidStudent,
          gradeNo: 3,
          sectionName: 'D'
        }).expect(400);
      }
      await user.post('/api/auth/logout').expect(204);
    }
  } finally {
    if (applicationId) {
      await pool.query('DELETE FROM school.student WHERE application_id = $1', [applicationId]);
      await pool.query('DELETE FROM school.fee_voucher WHERE application_id = $1', [applicationId]);
      await pool.query('DELETE FROM school.admission_application WHERE application_id = $1', [applicationId]);
    }
    await pool.end();
  }
});
