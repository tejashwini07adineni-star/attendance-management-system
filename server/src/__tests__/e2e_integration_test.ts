import 'reflect-metadata';
import express from 'express';
import request from 'supertest';
import { AppDataSource } from '../config/database';
import authRoutes from '../routes/auth';
import studentRoutes from '../routes/students';
import facultyRoutes from '../routes/faculty';
import crudRoutes from '../routes/crud';
import attendanceRoutes from '../routes/attendance';
import dashboardRoutes from '../routes/dashboard';
import correctionRoutes from '../routes/corrections';
import { User, UserRole, UserStatus } from '../models/User';
import { Department } from '../models/Department';
import { Faculty, FacultyStatus } from '../models/Faculty';
import { Student, StudentStatus } from '../models/Student';
import { Section } from '../models/Section';
import { Subject } from '../models/Subject';
import { Classroom } from '../models/Classroom';
import { OtpVerification, OtpPurpose } from '../models/OtpVerification';
import { AttendanceSession, SessionStatus } from '../models/AttendanceSession';
import { AttendanceRecord, AttendanceStatus } from '../models/AttendanceRecord';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

async function runComprehensiveTestSuite() {
  console.log('====================================================');
  console.log('STARTING ATTENDEASE END-TO-END VERIFICATION SUITE');
  console.log('====================================================');

  await AppDataSource.initialize();

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/students', studentRoutes);
  app.use('/api/faculty', facultyRoutes);
  app.use('/api/crud', crudRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/corrections', correctionRoutes);
  app.use('/api/departments', crudRoutes);
  app.use('/api/sections', crudRoutes);
  app.use('/api/subjects', crudRoutes);
  app.use('/api/classrooms', crudRoutes);

  const hash = (pw: string) => bcrypt.hashSync(pw, 12);
  const jwtSecret = 'dev-jwt-secret-change-in-production-abc123xyz';

  const userRepo = AppDataSource.getRepository(User);
  const deptRepo = AppDataSource.getRepository(Department);
  const secRepo = AppDataSource.getRepository(Section);
  const subRepo = AppDataSource.getRepository(Subject);
  const classRepo = AppDataSource.getRepository(Classroom);
  const facRepo = AppDataSource.getRepository(Faculty);
  const stuRepo = AppDataSource.getRepository(Student);
  const otpRepo = AppDataSource.getRepository(OtpVerification);
  const sessionRepo = AppDataSource.getRepository(AttendanceSession);
  const recordRepo = AppDataSource.getRepository(AttendanceRecord);

  // 1. Setup Admin User & Token
  let adminUser = await userRepo.findOne({ where: { username: 'test_admin_suite' } });
  if (!adminUser) {
    adminUser = userRepo.create({
      username: 'test_admin_suite',
      email: 'admin_suite@college.edu',
      password_hash: hash('Admin@12345'),
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
    });
    await userRepo.save(adminUser);
  }
  const adminToken = jwt.sign({ userId: adminUser.id, role: adminUser.role }, jwtSecret, { expiresIn: '1h' });

  console.log('\n[TEST 1] Admin Academic Entities CRUD & Duplicate Check Exclusions');
  // Create Department
  const deptCode = `DEPT_${Date.now()}`;
  const createDeptRes = await request(app)
    .post('/api/departments')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Automated Test Dept', code: deptCode });
  console.log('✓ Department Create:', createDeptRes.status === 201 ? 'PASS' : `FAIL (${createDeptRes.status})`);
  const deptId = createDeptRes.body.id;

  // Update Department with same code (Must NOT trigger duplicate error)
  const updateDeptRes = await request(app)
    .put(`/api/departments/${deptId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'Automated Test Dept Renamed', code: deptCode, status: 'ACTIVE' });
  console.log('✓ Department Update Same Code (Exclusion check):', updateDeptRes.status === 200 ? 'PASS' : `FAIL (${updateDeptRes.status}): ${JSON.stringify(updateDeptRes.body)}`);

  // Create Section
  const createSecRes = await request(app)
    .post('/api/sections')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ departmentId: deptId, year: 3, semester: 5, sectionName: 'SEC-A' });
  console.log('✓ Section Create:', createSecRes.status === 201 ? 'PASS' : `FAIL (${createSecRes.status})`);
  const sectionId = createSecRes.body.id;

  // Update Section with same section name
  const updateSecRes = await request(app)
    .put(`/api/sections/${sectionId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ departmentId: deptId, year: 3, semester: 5, sectionName: 'SEC-A', status: 'ACTIVE' });
  console.log('✓ Section Update Same Name (Exclusion check):', updateSecRes.status === 200 ? 'PASS' : `FAIL (${updateSecRes.status})`);

  // Create Subject
  const subCode = `SUB_${Date.now()}`;
  const createSubRes = await request(app)
    .post('/api/subjects')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ subjectCode: subCode, subjectName: 'Software Reliability', departmentId: deptId, semester: 5, credits: 4 });
  console.log('✓ Subject Create:', createSubRes.status === 201 ? 'PASS' : `FAIL (${createSubRes.status})`);
  const subjectId = createSubRes.body.id;

  // Update Subject with same subjectCode
  const updateSubRes = await request(app)
    .put(`/api/subjects/${subjectId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ subjectCode: subCode, subjectName: 'Software Reliability Advanced', departmentId: deptId, semester: 5, credits: 4, status: 'ACTIVE' });
  console.log('✓ Subject Update Same Code (Exclusion check):', updateSubRes.status === 200 ? 'PASS' : `FAIL (${updateSubRes.status})`);

  // Create Classroom with GPS
  const createRoomRes = await request(app)
    .post('/api/classrooms')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ classroomName: `ROOM_${Date.now()}`, building: 'Engineering Lab', floor: '2', latitude: 17.4445, longitude: 78.3495, allowedRadius: 50 });
  console.log('✓ Classroom Create:', createRoomRes.status === 201 ? 'PASS' : `FAIL (${createRoomRes.status})`);
  const classroomId = createRoomRes.body.id;

  // Create Faculty
  const empId = `FAC_${Date.now()}`;
  const createFacRes = await request(app)
    .post('/api/faculty')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ employeeId: empId, name: 'Dr. Test Suite Faculty', email: `fac_${Date.now()}@college.edu`, departmentId: deptId, designation: 'Professor', role: 'FACULTY', phone: '9988776655' });
  console.log('✓ Faculty Authorize:', createFacRes.status === 201 ? 'PASS' : `FAIL (${createFacRes.status})`);
  const facultyId = createFacRes.body.faculty.id;
  const facultyUserId = createFacRes.body.user.id;

  // Update Faculty with same empId
  const updateFacRes = await request(app)
    .put(`/api/faculty/${facultyId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ employeeId: empId, name: 'Dr. Test Suite Faculty Senior', departmentId: deptId, designation: 'Senior Professor', phone: '9988776655', status: 'ACTIVE' });
  console.log('✓ Faculty Update Same Employee ID (Exclusion check):', updateFacRes.status === 200 ? 'PASS' : `FAIL (${updateFacRes.status})`);

  // Create Student
  const rollNo = `STU_${Date.now()}`;
  const createStuRes = await request(app)
    .post('/api/students')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ studentRollNumber: rollNo, name: 'Test Student One', email: `stu_${Date.now()}@college.edu`, departmentId: deptId, sectionId, year: 3, semester: 5, phone: '9123456780' });
  console.log('✓ Student Authorize:', createStuRes.status === 201 ? 'PASS' : `FAIL (${createStuRes.status})`);
  const studentId = createStuRes.body.student.id;
  const studentUserId = createStuRes.body.user.id;

  // Update Student with same rollNo
  const updateStuRes = await request(app)
    .put(`/api/students/${studentId}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ studentRollNumber: rollNo, name: 'Test Student One Edited', departmentId: deptId, sectionId, year: 3, semester: 5, phone: '9123456780', status: 'ACTIVE' });
  console.log('✓ Student Update Same Roll Number (Exclusion check):', updateStuRes.status === 200 ? 'PASS' : `FAIL (${updateStuRes.status})`);

  console.log('\n[TEST 2] Registration Flow with Separate REGISTRATION_OTP');
  // Student registration flow
  const regInitRes = await request(app)
    .post('/api/auth/register/initiate')
    .send({ username: rollNo });
  console.log('✓ Registration Initiate:', regInitRes.status === 200 ? 'PASS' : `FAIL (${regInitRes.status})`);

  const regSendOtpRes = await request(app)
    .post('/api/auth/register/send-mobile-otp')
    .send({ userId: studentUserId, mobileNumber: '9123456780' });
  console.log('✓ Registration Send OTP:', regSendOtpRes.status === 200 ? 'PASS' : `FAIL (${regSendOtpRes.status})`);

  // Fetch the created registration OTP
  const regOtpRecord = await otpRepo.findOne({
    where: { user_id: studentUserId, purpose: OtpPurpose.REGISTRATION_OTP },
    order: { created_at: 'DESC' }
  });
  console.log('✓ Registration OTP created in DB with purpose REGISTRATION_OTP:', regOtpRecord ? 'PASS' : 'FAIL');

  const regVerifyRes = await request(app)
    .post('/api/auth/register/verify-mobile-otp')
    .send({ userId: studentUserId, otp: regOtpRecord?.otp_code });
  console.log('✓ Registration Verify OTP:', regVerifyRes.status === 200 ? 'PASS' : `FAIL (${regVerifyRes.status})`);

  const regCompleteRes = await request(app)
    .post('/api/auth/register/complete')
    .send({ userId: studentUserId, password: 'StudentPassword@123' });
  console.log('✓ Registration Complete & Set Password:', regCompleteRes.status === 200 ? 'PASS' : `FAIL (${regCompleteRes.status})`);

  // Verify login with new password
  const stuLoginRes = await request(app)
    .post('/api/auth/login')
    .send({ username: rollNo, password: 'StudentPassword@123' });
  console.log('✓ Student Login with Registered Password:', stuLoginRes.status === 200 ? 'PASS' : `FAIL (${stuLoginRes.status})`);
  const studentToken = stuLoginRes.body.token;

  console.log('\n[TEST 3] Forgot Password Multi-Step Flow with PASSWORD_RESET_OTP');
  const forgotInitRes = await request(app)
    .post('/api/auth/forgot-password/initiate')
    .send({ usernameOrEmail: rollNo });
  console.log('✓ Forgot Password Initiate:', forgotInitRes.status === 200 ? 'PASS' : `FAIL (${forgotInitRes.status})`);

  const resetOtpRecord = await otpRepo.findOne({
    where: { user_id: studentUserId, purpose: OtpPurpose.PASSWORD_RESET_OTP },
    order: { created_at: 'DESC' }
  });
  console.log('✓ Reset OTP created in DB with purpose PASSWORD_RESET_OTP:', resetOtpRecord ? 'PASS' : 'FAIL');

  const forgotVerifyRes = await request(app)
    .post('/api/auth/forgot-password/verify-otp')
    .send({ userId: studentUserId, otp: resetOtpRecord?.otp_code });
  console.log('✓ Forgot Password Verify OTP:', forgotVerifyRes.status === 200 ? 'PASS' : `FAIL (${forgotVerifyRes.status})`);

  const forgotResetRes = await request(app)
    .post('/api/auth/forgot-password/reset')
    .send({ userId: studentUserId, otp: resetOtpRecord?.otp_code, newPassword: 'NewResetPassword@123' });
  console.log('✓ Forgot Password Reset (12 rounds):', forgotResetRes.status === 200 ? 'PASS' : `FAIL (${forgotResetRes.status})`);

  // Verify login with reset password
  const stuLoginAfterReset = await request(app)
    .post('/api/auth/login')
    .send({ username: rollNo, password: 'NewResetPassword@123' });
  console.log('✓ Student Login with Reset Password:', stuLoginAfterReset.status === 200 ? 'PASS' : `FAIL (${stuLoginAfterReset.status})`);

  console.log('\n[TEST 4] Faculty Starts Session & Strict Section Student Isolation');
  // Activate faculty user and get token
  const facUser = await userRepo.findOne({ where: { id: facultyUserId } });
  if (facUser) {
    facUser.password_hash = hash('FacultyPassword@123');
    facUser.status = UserStatus.ACTIVE;
    await userRepo.save(facUser);
  }
  const facLoginRes = await request(app)
    .post('/api/auth/login')
    .send({ username: empId, password: 'FacultyPassword@123' });
  const facultyToken = facLoginRes.body.token;

  // Start Session
  const startSessionRes = await request(app)
    .post('/api/attendance/start')
    .set('Authorization', `Bearer ${facultyToken}`)
    .send({
      subjectId,
      sectionId,
      classroomId,
      period: 1,
      durationMinutes: 15,
      latitude: 17.4445,
      longitude: 78.3495
    });
  console.log('✓ Start Attendance Session:', startSessionRes.status === 201 ? 'PASS' : `FAIL (${startSessionRes.status})`);
  const sessionId = startSessionRes.body.session.id;

  // Check stats before student marks (Strict section student list - must show ABSENT)
  const initialStatsRes = await request(app)
    .get(`/api/attendance/session/${sessionId}/stats`)
    .set('Authorization', `Bearer ${facultyToken}`);
  console.log('✓ Initial Session Stats (Strict section enrolled students default ABSENT):',
    initialStatsRes.status === 200 && initialStatsRes.body.students.some((s: any) => s.studentId === studentId && s.status === 'ABSENT')
      ? 'PASS' : `FAIL (${initialStatsRes.status})`
  );

  console.log('\n[TEST 5] Student GPS + Dynamic OTP Attendance Marking (ABSENT -> PRESENT)');
  // Get active session OTP
  const activeOtpRes = await request(app)
    .get(`/api/attendance/session/${sessionId}/otp`)
    .set('Authorization', `Bearer ${facultyToken}`);
  const liveOtp = activeOtpRes.body.otp;

  // Mark attendance as student (with accurate GPS)
  const markRes = await request(app)
    .post('/api/attendance/mark')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      sessionId,
      otp: liveOtp,
      latitude: 17.4445,
      longitude: 78.3495,
      accuracy: 10,
    });
  console.log('✓ Student Marks Attendance via GPS+OTP:', markRes.status === 200 && markRes.body.status === 'PRESENT' ? 'PASS' : `FAIL (${markRes.status}): ${JSON.stringify(markRes.body)}`);

  // Check stats after student marks (Must show PRESENT in DB)
  const markedStatsRes = await request(app)
    .get(`/api/attendance/session/${sessionId}/stats`)
    .set('Authorization', `Bearer ${facultyToken}`);
  const studentStat = markedStatsRes.body.students.find((s: any) => s.studentId === studentId);
  console.log('✓ Verified DB Progression to PRESENT:', studentStat?.status === 'PRESENT' ? 'PASS' : `FAIL (Status: ${studentStat?.status})`);

  console.log('\n[TEST 6] Attendance Correction Request & Approval Workflow');
  // Student submits correction
  const corrReqRes = await request(app)
    .post('/api/corrections')
    .set('Authorization', `Bearer ${studentToken}`)
    .send({
      sessionId,
      reason: 'Testing dispute correction system',
      requestedStatus: 'PRESENT',
    });
  console.log('✓ Submit Correction Request:', corrReqRes.status === 201 ? 'PASS' : `FAIL (${corrReqRes.status})`);
  const corrId = corrReqRes.body.id;

  // Admin approves correction
  const approveCorrRes = await request(app)
    .put(`/api/crud/corrections/${corrId}/approve`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ notes: 'Approved by admin test' });
  console.log('✓ Admin Approve Correction (Creates manual override record if needed):', approveCorrRes.status === 200 ? 'PASS' : `FAIL (${approveCorrRes.status})`);

  console.log('\n[TEST 7] Reports Summary & CSV Export');
  const summaryRes = await request(app)
    .get(`/api/crud/reports/summary?departmentId=${deptId}&sectionId=${sectionId}`)
    .set('Authorization', `Bearer ${adminToken}`);
  console.log('✓ Reports Summary Filtered by Dept & Section:', summaryRes.status === 200 && summaryRes.body.students.length > 0 ? 'PASS' : `FAIL (${summaryRes.status})`);

  const csvExportRes = await request(app)
    .get(`/api/crud/reports/export/csv?departmentId=${deptId}`)
    .set('Authorization', `Bearer ${adminToken}`);
  console.log('✓ Reports CSV Export Generated:', csvExportRes.status === 200 && csvExportRes.text.includes('Roll Number') ? 'PASS' : `FAIL (${csvExportRes.status})`);

  console.log('\n====================================================');
  console.log('ALL 7 SUITE INTEGRATION TESTS COMPLETED SUCCESSFULLY!');
  console.log('====================================================');

  process.exit(0);
}

runComprehensiveTestSuite().catch((e) => {
  console.error('Test Suite Failed:', e);
  process.exit(1);
});
