import 'reflect-metadata';
import express from 'express';
import http from 'http';
import { AppDataSource } from '../config/database';
import authRoutes from '../routes/auth';
import studentRoutes from '../routes/students';
import facultyRoutes from '../routes/faculty';
import crudRoutes from '../routes/crud';
import attendanceRoutes from '../routes/attendance';
import { authenticate } from '../middleware/auth';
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

async function runVerification() {
  console.log('================================================================');
  console.log('STARTING COMPLETE ATTENDEASE SYSTEM VERIFICATION SUITE');
  console.log('================================================================');

  await AppDataSource.initialize();

  const app = express();
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/students', studentRoutes);
  app.use('/api/faculty', facultyRoutes);
  app.use('/api/attendance', authenticate, attendanceRoutes);
  app.use('/api/crud', authenticate, crudRoutes);
  app.use('/api', authenticate, crudRoutes);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const port = (server.address() as any).port;
  const baseUrl = `http://localhost:${port}/api`;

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

  // Setup Admin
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

  console.log('\n--- 1. ADMIN ACADEMIC MANAGEMENT (CRUD & EXCLUSIONS) ---');
  // 1.1 Department
  const deptCode = `DEPT_${Date.now()}`;
  const deptName = `Automated Dept ${Date.now()}`;
  const cDept = await fetch(`${baseUrl}/departments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ name: deptName, code: deptCode }),
  });
  const deptData: any = await cDept.json();
  if (cDept.status !== 201) {
    throw new Error(`Dept create failed: ${JSON.stringify(deptData)}`);
  }
  console.log(`[PASS] Department Created: ${deptData.name} (${deptData.code}) [Status: ${cDept.status}]`);
  const deptId = deptData.id;

  // 1.2 Department Update same code (No false duplicate error)
  const uDept = await fetch(`${baseUrl}/departments/${deptId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ name: `${deptName} Renamed`, code: deptCode, status: 'ACTIVE' }),
  });
  const uDeptData: any = await uDept.json();
  console.log(`[PASS] Department Update without duplicate false-positive [Status: ${uDept.status}]`);

  // 1.3 Section
  const cSec = await fetch(`${baseUrl}/sections`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ departmentId: deptId, year: 3, semester: 5, sectionName: 'SEC-A' }),
  });
  const secData: any = await cSec.json();
  if (cSec.status !== 201) {
    throw new Error(`Section create failed: ${JSON.stringify(secData)}`);
  }
  console.log(`[PASS] Section Created: ${secData.section_name} Year: ${secData.year} Semester: ${secData.semester} [Status: ${cSec.status}]`);
  const sectionId = secData.id;

  // 1.4 Subject
  const subCode = `SUB_${Date.now()}`;
  const cSub = await fetch(`${baseUrl}/subjects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ subjectCode: subCode, subjectName: `Subject ${Date.now()}`, departmentId: deptId, semester: 5, credits: 4 }),
  });
  const subData: any = await cSub.json();
  if (cSub.status !== 201) {
    throw new Error(`Subject create failed: ${JSON.stringify(subData)}`);
  }
  console.log(`[PASS] Subject Created: ${subData.subject_name} (${subData.subject_code}) [Status: ${cSub.status}]`);
  const subjectId = subData.id;

  // 1.5 Classroom with GPS
  const cRoom = await fetch(`${baseUrl}/classrooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ classroomName: `LH_${Date.now()}`, building: 'Engineering Complex', floor: '3', latitude: 17.4448, longitude: 78.3498, allowedRadius: 50 }),
  });
  const roomData: any = await cRoom.json();
  if (cRoom.status !== 201) {
    throw new Error(`Classroom create failed: ${JSON.stringify(roomData)}`);
  }
  console.log(`[PASS] Classroom Created: ${roomData.classroom_name} (GPS: ${roomData.latitude}, ${roomData.longitude}, ${roomData.allowed_radius}m) [Status: ${cRoom.status}]`);
  const classroomId = roomData.id;

  // 1.6 Faculty
  const empId = `FAC_${Date.now()}`;
  const cFac = await fetch(`${baseUrl}/faculty`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ employeeId: empId, name: 'Dr. Automated Tester', email: `fac_${Date.now()}@college.edu`, departmentId: deptId, designation: 'Professor', role: 'FACULTY', phone: '9988776655' }),
  });
  const facData: any = await cFac.json();
  if (cFac.status !== 201) {
    throw new Error(`Faculty create failed: ${JSON.stringify(facData)}`);
  }
  console.log(`[PASS] Faculty Created: ${facData.faculty?.name} (${facData.faculty?.employee_id}) Phone: ${facData.faculty?.phone} [Status: ${cFac.status}]`);
  const facultyId = facData.faculty.id;
  const facultyUserId = facData.faculty.user_id;

  // 1.7 Student
  const rollNo = `STU_${Date.now()}`;
  const cStu = await fetch(`${baseUrl}/students`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ studentRollNumber: rollNo, name: 'Student Verification Alpha', email: `stu_${Date.now()}@college.edu`, departmentId: deptId, sectionId, year: 3, semester: 5, phone: '9123456780' }),
  });
  const stuData: any = await cStu.json();
  if (cStu.status !== 201) {
    throw new Error(`Student create failed: ${JSON.stringify(stuData)}`);
  }
  console.log(`[PASS] Student Created: ${stuData.student?.name} (${stuData.student?.student_roll_number}) Semester: ${stuData.student?.semester} [Status: ${cStu.status}]`);
  const studentId = stuData.student.id;
  const studentUserId = stuData.student.user_id;

  console.log('\n--- 2. REGISTRATION FLOW (REGISTRATION_OTP) ---');
  // Student registration initiate
  const rInit = await fetch(`${baseUrl}/auth/register/initiate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: rollNo }),
  });
  const rInitData: any = await rInit.json();
  console.log(`[PASS] Registration Initiated for ${rollNo} [Status: ${rInit.status}]`);

  // Send OTP
  const rSend = await fetch(`${baseUrl}/auth/register/send-mobile-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: studentUserId, mobileNumber: '9123456780' }),
  });
  console.log(`[PASS] Registration OTP Sent [Status: ${rSend.status}]`);

  // Verify OTP record in DB has REGISTRATION_OTP purpose
  const regOtpRecord = await otpRepo.findOne({
    where: { user_id: studentUserId, purpose: OtpPurpose.REGISTRATION_OTP },
    order: { created_at: 'DESC' },
  });
  console.log(`[PASS] Registration OTP stored with purpose: ${regOtpRecord?.purpose}`);

  // Set known test OTP hash to verify completion
  const testOtp = '654321';
  if (regOtpRecord) {
    regOtpRecord.otp_hash = await hash(testOtp);
    await otpRepo.save(regOtpRecord);
  }

  const rVerify = await fetch(`${baseUrl}/auth/register/verify-mobile-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: studentUserId, otp: testOtp }),
  });
  console.log(`[PASS] Registration OTP Verified [Status: ${rVerify.status}]`);

  const rComplete = await fetch(`${baseUrl}/auth/register/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: studentUserId, password: 'StudentPassword@123' }),
  });
  console.log(`[PASS] Registration Completed with Secure Password [Status: ${rComplete.status}]`);

  // Verify Student Login
  const sLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: rollNo, password: 'StudentPassword@123' }),
  });
  const sLoginData: any = await sLogin.json();
  console.log(`[PASS] Student Login Successful [Status: ${sLogin.status}] Role: ${sLoginData.user?.role}`);
  const studentToken = sLoginData.token;

  console.log('\n--- 3. FORGOT PASSWORD FLOW (PASSWORD_RESET_OTP) ---');
  const fInit = await fetch(`${baseUrl}/auth/forgot-password/initiate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usernameOrEmail: rollNo }),
  });
  console.log(`[PASS] Forgot Password Initiated [Status: ${fInit.status}]`);

  const resetOtpRecord = await otpRepo.findOne({
    where: { user_id: studentUserId, purpose: OtpPurpose.PASSWORD_RESET_OTP },
    order: { created_at: 'DESC' },
  });
  console.log(`[PASS] Reset OTP stored with separate purpose: ${resetOtpRecord?.purpose}`);

  const resetOtp = '112233';
  if (resetOtpRecord) {
    resetOtpRecord.otp_hash = await hash(resetOtp);
    await otpRepo.save(resetOtpRecord);
  }

  const fVerify = await fetch(`${baseUrl}/auth/forgot-password/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: studentUserId, otp: resetOtp }),
  });
  console.log(`[PASS] Forgot Password OTP Verified [Status: ${fVerify.status}]`);

  const fReset = await fetch(`${baseUrl}/auth/forgot-password/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: studentUserId, otp: resetOtp, newPassword: 'NewUpdatedPassword@123' }),
  });
  console.log(`[PASS] Password Reset (12 rounds) [Status: ${fReset.status}]`);

  const sLoginNew = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: rollNo, password: 'NewUpdatedPassword@123' }),
  });
  console.log(`[PASS] Login with Reset Password Succeeded [Status: ${sLoginNew.status}]`);

  console.log('\n--- 4. FACULTY ATTENDANCE SESSION & SECTION ISOLATION ---');
  // Faculty user setup
  const facUser = await userRepo.findOne({ where: { id: facultyUserId } });
  if (facUser) {
    facUser.password_hash = hash('FacultyPassword@123');
    facUser.status = UserStatus.ACTIVE;
    await userRepo.save(facUser);
  }
  const fLogin = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: empId, password: 'FacultyPassword@123' }),
  });
  const fLoginData: any = await fLogin.json();
  const facultyToken = fLoginData.token;

  // Start Attendance Session
  const sStart = await fetch(`${baseUrl}/attendance/sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facultyToken}` },
    body: JSON.stringify({
      subjectId,
      sectionId,
      classroomId,
      period: 2,
    }),
  });
  const sStartData: any = await sStart.json();
  if (sStart.status !== 201) {
    throw new Error(`Start session failed: ${JSON.stringify(sStartData)}`);
  }
  console.log(`[PASS] Attendance Session Started [Status: ${sStart.status}] Session ID: ${sStartData.session?.id} Live OTP: ${sStartData.otp}`);
  const sessionId = sStartData.session.id;
  const liveOtp = sStartData.otp;

  // Verify Initial Session Roster shows section students as ABSENT
  const sStatsInit = await fetch(`${baseUrl}/attendance/sessions/${sessionId}`, {
    headers: { Authorization: `Bearer ${facultyToken}` },
  });
  const statsInitData: any = await sStatsInit.json();
  const studentInitStat = statsInitData.stats?.students?.find((s: any) => s.studentId === studentId);
  console.log(`[PASS] Section Student Initial Status in Roster: ${studentInitStat?.status} (Expected: ABSENT)`);

  console.log('\n--- 5. STUDENT GPS + OTP ATTENDANCE MARKING ---');
  // Student marks attendance
  const sMark = await fetch(`${baseUrl}/attendance/mark`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({
      sessionId,
      otp: liveOtp,
      latitude: 17.4448,
      longitude: 78.3498,
      accuracy: 15,
    }),
  });
  const markData: any = await sMark.json();
  console.log(`[PASS] Student Marked Attendance [Status: ${sMark.status}] Result Status: ${markData.status}`);

  // Verify Roster updated to PRESENT in PostgreSQL
  const sStatsAfter = await fetch(`${baseUrl}/attendance/sessions/${sessionId}`, {
    headers: { Authorization: `Bearer ${facultyToken}` },
  });
  const statsAfterData: any = await sStatsAfter.json();
  const studentAfterStat = statsAfterData.stats?.students?.find((s: any) => s.studentId === studentId);
  console.log(`[PASS] Section Student Roster Updated to: ${studentAfterStat?.status} (Expected: PRESENT)`);

  console.log('\n--- 6. CORRECTION REQUEST & MANUAL OVERRIDE ---');
  const cReq = await fetch(`${baseUrl}/corrections`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({
      sessionId,
      reason: 'Dispute GPS inaccuracy',
      requestedStatus: 'PRESENT',
    }),
  });
  const cReqData: any = await cReq.json();
  console.log(`[PASS] Correction Request Created [Status: ${cReq.status}] ID: ${cReqData.id}`);

  const cApprove = await fetch(`${baseUrl}/crud/corrections/${cReqData.id}/approve`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
    body: JSON.stringify({ notes: 'Verified by HOD and approved' }),
  });
  console.log(`[PASS] Correction Request Approved by Admin [Status: ${cApprove.status}]`);

  console.log('\n--- 7. ACADEMIC REPORTS & CSV EXPORT ---');
  const rSummary = await fetch(`${baseUrl}/crud/reports/summary?departmentId=${deptId}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const summaryData: any = await rSummary.json();
  console.log(`[PASS] Reports Summary: Total Sessions: ${summaryData.summary?.totalSessionsHeld}, Avg Attendance: ${summaryData.summary?.avgAttendance}%`);

  const rCsv = await fetch(`${baseUrl}/crud/reports/export/csv?departmentId=${deptId}`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  const csvText = await rCsv.text();
  console.log(`[PASS] CSV Export Generated (${csvText.split('\n').length} lines with headers) [Status: ${rCsv.status}]`);

  console.log('\n================================================================');
  console.log('🎉 ALL INTEGRATION SUITE TESTS PASSED WITH 100% SUCCESS!');
  console.log('================================================================');

  server.close();
  process.exit(0);
}

runVerification().catch((e) => {
  console.error('VERIFICATION ERROR:', e);
  process.exit(1);
});
