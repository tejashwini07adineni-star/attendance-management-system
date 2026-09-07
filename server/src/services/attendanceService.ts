import { AppDataSource } from '../config/database';
import { AttendanceSession, SessionStatus } from '../models/AttendanceSession';
import { AttendanceRecord, AttendanceStatus } from '../models/AttendanceRecord';
import { Student } from '../models/Student';
import { Classroom } from '../models/Classroom';
import { SystemConfig } from '../models/SystemConfig';
import { generateOTP, hashOTP, verifyOTP, isOTPExpired } from '../utils/otp';
import { haversineDistance, isAccuracyAcceptable, isValidCoordinate } from '../utils/haversine';
import { createAuditLog } from '../utils/audit';
import { config } from '../config';
import { LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import crypto from 'crypto';

interface CreateSessionParams {
  facultyId: string;
  subjectId: string;
  sectionId: string;
  classroomId: string;
  period?: number;
  userId: string;
  ipAddress?: string;
}

interface MarkAttendanceParams {
  studentUserId: string;
  sessionId: string;
  otp: string;
  qrToken?: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  ipAddress?: string;
}

interface MarkAttendanceResult {
  success: boolean;
  status: AttendanceStatus;
  message: string;
  distance?: number;
  record?: AttendanceRecord;
}

async function getConfigValue(key: string, defaultValue: number): Promise<number> {
  try {
    const repo = AppDataSource.getRepository(SystemConfig);
    const cfg = await repo.findOne({ where: { key } });
    if (cfg) return parseInt(cfg.value) || defaultValue;
  } catch { }
  return defaultValue;
}

/**
 * Creates a new attendance session and generates the initial OTP.
 */
export async function createAttendanceSession(
  params: CreateSessionParams
): Promise<{ session: AttendanceSession; otp: string }> {
  const sessionRepo = AppDataSource.getRepository(AttendanceSession);

  // Check for existing active session for same faculty+subject+section
  const existing = await sessionRepo.findOne({
    where: {
      faculty_id: params.facultyId,
      subject_id: params.subjectId,
      section_id: params.sectionId,
      status: SessionStatus.ACTIVE,
    },
  });

  if (existing) {
    throw new Error('An active attendance session already exists for this subject and section.');
  }

  // Get configured durations
  const otpValiditySec = await getConfigValue('otp_validity_seconds', config.attendance.otpValiditySeconds);
  const sessionDurationMin = await getConfigValue('session_duration_minutes', config.attendance.sessionDurationMinutes);

  // Fetch Classroom to check require_qr
  const classroomRepo = AppDataSource.getRepository(Classroom);
  const classroom = await classroomRepo.findOne({ where: { id: params.classroomId } });
  if (!classroom) {
    throw new Error('Classroom not found.');
  }

  // Generate OTP and QR Token
  const otp = generateOTP();
  const otpHash = await hashOTP(otp);
  const qrToken = classroom.require_qr ? crypto.randomUUID() : null;

  const now = new Date();
  const otpExpiry = new Date(now.getTime() + otpValiditySec * 1000);
  const sessionEnd = new Date(now.getTime() + sessionDurationMin * 60 * 1000);

  const session = sessionRepo.create({
    faculty_id: params.facultyId,
    subject_id: params.subjectId,
    section_id: params.sectionId,
    classroom_id: params.classroomId,
    period: params.period || 1,
    otp_hash: otpHash,
    qr_token: qrToken,
    otp_expires_at: otpExpiry,
    start_time: now,
    end_time: sessionEnd,
    status: SessionStatus.ACTIVE,
  });

  await sessionRepo.save(session);

  // Audit log
  await createAuditLog({
    userId: params.userId,
    action: 'ATTENDANCE_SESSION_CREATED',
    entityType: 'attendance_session',
    entityId: session.id,
    ipAddress: params.ipAddress,
    details: {
      subjectId: params.subjectId,
      sectionId: params.sectionId,
      classroomId: params.classroomId,
      period: params.period,
    },
  });

  return { session, otp };
}

/**
 * Regenerates OTP for an active session.
 */
export async function regenerateSessionOTP(
  sessionId: string,
  facultyId: string,
  userId: string,
  ipAddress?: string
): Promise<{ otp: string; expiresAt: Date }> {
  const sessionRepo = AppDataSource.getRepository(AttendanceSession);
  const session = await sessionRepo.findOne({ where: { id: sessionId } });

  if (!session) throw new Error('Attendance session not found.');
  if (session.faculty_id !== facultyId) throw new Error('You are not authorized to manage this session.');
  if (session.status !== SessionStatus.ACTIVE) throw new Error('This attendance session is no longer active.');

  // Check if session has expired by time
  if (new Date() > new Date(session.end_time)) {
    session.status = SessionStatus.EXPIRED;
    await sessionRepo.save(session);
    throw new Error('This attendance session has expired.');
  }

  const otpValiditySec = await getConfigValue('otp_validity_seconds', config.attendance.otpValiditySeconds);
  const otp = generateOTP();
  const otpHash = await hashOTP(otp);
  const otpExpiry = new Date(Date.now() + otpValiditySec * 1000);

  session.otp_hash = otpHash;
  session.otp_expires_at = otpExpiry;
  await sessionRepo.save(session);

  await createAuditLog({
    userId,
    action: 'OTP_REGENERATED',
    entityType: 'attendance_session',
    entityId: sessionId,
    ipAddress,
  });

  return { otp, expiresAt: otpExpiry };
}

/**
 * THE CORE FUNCTION: Marks student attendance with full server-side validation.
 * Implements ALL 11 validation checks as specified.
 */
export async function markAttendance(
  params: MarkAttendanceParams
): Promise<MarkAttendanceResult> {
  const sessionRepo = AppDataSource.getRepository(AttendanceSession);
  const recordRepo = AppDataSource.getRepository(AttendanceRecord);
  const studentRepo = AppDataSource.getRepository(Student);
  const classroomRepo = AppDataSource.getRepository(Classroom);

  // 1. Get student profile from user_id
  const student = await studentRepo.findOne({
    where: { user_id: params.studentUserId },
    relations: ['section'],
  });

  if (!student) {
    return {
      success: false,
      status: AttendanceStatus.REJECTED,
      message: 'Student profile not found.',
    };
  }

  // 2. Get the attendance session
  const session = await sessionRepo.findOne({
    where: { id: params.sessionId },
    relations: ['classroom', 'section', 'subject'],
  });

  if (!session) {
    return {
      success: false,
      status: AttendanceStatus.REJECTED,
      message: 'Attendance session not found.',
    };
  }

  // 3. Is the session still active?
  if (session.status !== SessionStatus.ACTIVE) {
    return {
      success: false,
      status: AttendanceStatus.REJECTED,
      message: 'This attendance session is no longer active.',
    };
  }

  // 4. Check if session has expired by time
  if (new Date() > new Date(session.end_time)) {
    session.status = SessionStatus.EXPIRED;
    await sessionRepo.save(session);
    return {
      success: false,
      status: AttendanceStatus.REJECTED,
      message: 'This attendance session has expired.',
    };
  }

  // 5. Does the student belong to the correct section?
  if (student.section_id !== session.section_id) {
    const studentSec = student.section?.section_name || 'your section';
    const sessionSec = session.section?.section_name || 'another section';
    const subjectName = session.subject?.subject_name ? ` (${session.subject.subject_name})` : '';

    await createAuditLog({
      userId: params.studentUserId,
      action: 'ATTENDANCE_REJECTED',
      entityType: 'attendance_record',
      ipAddress: params.ipAddress,
      details: {
        reason: 'Wrong section',
        studentSection: studentSec,
        sessionSection: sessionSec,
        sessionId: params.sessionId,
      },
    });
    return {
      success: false,
      status: AttendanceStatus.REJECTED,
      message: `Section mismatch: You are registered in Section ${studentSec}, but this session is for Section ${sessionSec}${subjectName}. You can only mark attendance for your registered section.`,
    };
  }

  // 6. Has the student already submitted attendance?
  const existingRecord = await recordRepo.findOne({
    where: {
      session_id: params.sessionId,
      student_id: student.id,
    },
  });

  if (existingRecord) {
    return {
      success: false,
      status: AttendanceStatus.REJECTED,
      message: 'Your attendance has already been recorded for this session.',
    };
  }

  // 7. Is the OTP still valid (not expired)?
  if (isOTPExpired(session.otp_expires_at)) {
    return {
      success: false,
      status: AttendanceStatus.REJECTED,
      message: 'This OTP has expired. Please enter the latest OTP.',
    };
  }

  // 8. Is the OTP correct?
  const otpValid = await verifyOTP(params.otp, session.otp_hash);
  if (!otpValid) {
    await createAuditLog({
      userId: params.studentUserId,
      action: 'OTP_VERIFICATION_FAILED',
      entityType: 'attendance_session',
      entityId: params.sessionId,
      ipAddress: params.ipAddress,
      details: { studentId: student.id },
    });
    return {
      success: false,
      status: AttendanceStatus.REJECTED,
      message: 'Invalid OTP. Please check the OTP displayed by your faculty.',
    };
  }

  // 8.5. Is QR Code valid (if required)?
  if (session.qr_token && session.qr_token !== params.qrToken) {
    await createAuditLog({
      userId: params.studentUserId,
      action: 'QR_VERIFICATION_FAILED',
      entityType: 'attendance_session',
      entityId: params.sessionId,
      ipAddress: params.ipAddress,
      details: { studentId: student.id, expected: session.qr_token, received: params.qrToken },
    });
    return {
      success: false,
      status: AttendanceStatus.REJECTED,
      message: 'Invalid QR Code. Please scan the QR code displayed by your faculty.',
    };
  }

  // 9. Validate coordinates
  if (!isValidCoordinate(params.latitude, params.longitude)) {
    return {
      success: false,
      status: AttendanceStatus.REJECTED,
      message: 'Location could not be detected. Please enable location services and try again.',
    };
  }

  // 10. Check GPS accuracy
  const minAccuracy = await getConfigValue('min_gps_accuracy', config.attendance.minGpsAccuracy);
  if (!isAccuracyAcceptable(params.accuracy, minAccuracy)) {
    // Create a rejected record for audit
    const record = recordRepo.create({
      session_id: params.sessionId,
      student_id: student.id,
      status: AttendanceStatus.REJECTED,
      marked_at: new Date(),
      latitude: params.latitude,
      longitude: params.longitude,
      location_accuracy: params.accuracy,
      verification_status: 'ACCURACY_INSUFFICIENT',
      rejection_reason: 'Your location accuracy is insufficient. Please move to an open area and try again.',
    });
    await recordRepo.save(record);

    return {
      success: false,
      status: AttendanceStatus.REJECTED,
      message: 'Your location accuracy is insufficient. Please move to an open area and try again.',
      record,
    };
  }

  // 11. Calculate distance using Haversine formula (SERVER-SIDE)
  const classroom = session.classroom || await classroomRepo.findOne({ where: { id: session.classroom_id } });
  if (!classroom) {
    return {
      success: false,
      status: AttendanceStatus.REJECTED,
      message: 'Classroom configuration error. Please contact the administrator.',
    };
  }

  const distance = haversineDistance(
    Number(classroom.latitude),
    Number(classroom.longitude),
    params.latitude,
    params.longitude
  );

  const allowedRadius = classroom.allowed_radius ||
    await getConfigValue('default_geofence_radius', config.attendance.defaultGeofenceRadius);

  if (distance > allowedRadius) {
    const record = recordRepo.create({
      session_id: params.sessionId,
      student_id: student.id,
      status: AttendanceStatus.REJECTED,
      marked_at: new Date(),
      latitude: params.latitude,
      longitude: params.longitude,
      location_accuracy: params.accuracy,
      distance_from_classroom: Math.round(distance * 100) / 100,
      verification_status: 'OUTSIDE_GEOFENCE',
      rejection_reason: `Attendance could not be marked because you are outside the permitted classroom range. (Distance: ${Math.round(distance)}m, Allowed: ${allowedRadius}m)`,
    });
    await recordRepo.save(record);

    await createAuditLog({
      userId: params.studentUserId,
      action: 'ATTENDANCE_REJECTED_LOCATION',
      entityType: 'attendance_record',
      entityId: record.id,
      ipAddress: params.ipAddress,
      details: { distance: Math.round(distance), allowedRadius, studentId: student.id },
    });

    return {
      success: false,
      status: AttendanceStatus.REJECTED,
      message: `Attendance could not be marked because you are outside the permitted classroom range.`,
      distance: Math.round(distance),
      record,
    };
  }

  // ALL CHECKS PASSED — Determine PRESENT vs LATE
  const lateThresholdMin = await getConfigValue('late_threshold_minutes', config.attendance.lateThresholdMinutes);
  const minutesSinceStart = (Date.now() - new Date(session.start_time).getTime()) / (1000 * 60);
  const attendanceStatus = minutesSinceStart > lateThresholdMin
    ? AttendanceStatus.LATE
    : AttendanceStatus.PRESENT;

  // Create attendance record
  const record = recordRepo.create({
    session_id: params.sessionId,
    student_id: student.id,
    status: attendanceStatus,
    marked_at: new Date(),
    latitude: params.latitude,
    longitude: params.longitude,
    location_accuracy: params.accuracy,
    distance_from_classroom: Math.round(distance * 100) / 100,
    verification_status: 'VERIFIED',
    rejection_reason: undefined as any,
  });
  await recordRepo.save(record);

  // Audit log
  await createAuditLog({
    userId: params.studentUserId,
    action: 'ATTENDANCE_MARKED',
    entityType: 'attendance_record',
    entityId: record.id,
    ipAddress: params.ipAddress,
    details: {
      sessionId: params.sessionId,
      studentId: student.id,
      status: attendanceStatus,
      distance: Math.round(distance),
    },
  });

  try {
    const { broadcastToSession } = require('../websocket');
    broadcastToSession(params.sessionId, { type: 'student_marked', studentId: student.id, status: attendanceStatus });
  } catch (e) {
    console.error('Failed to broadcast WebSocket event', e);
  }

  return {
    success: true,
    status: attendanceStatus,
    message: attendanceStatus === AttendanceStatus.PRESENT
      ? 'Attendance marked successfully!'
      : 'Attendance marked as LATE.',
    distance: Math.round(distance),
    record,
  };
}

/**
 * Close an attendance session.
 */
export async function closeSession(
  sessionId: string,
  facultyId: string,
  userId: string,
  ipAddress?: string
): Promise<void> {
  const sessionRepo = AppDataSource.getRepository(AttendanceSession);
  const session = await sessionRepo.findOne({ where: { id: sessionId } });

  if (!session) throw new Error('Session not found.');
  if (session.faculty_id !== facultyId) throw new Error('You are not authorized to close this session.');
  if (session.status !== SessionStatus.ACTIVE) throw new Error('Session is not active.');

  session.status = SessionStatus.CLOSED;
  session.end_time = new Date();
  await sessionRepo.save(session);

  await createAuditLog({
    userId,
    action: 'ATTENDANCE_SESSION_CLOSED',
    entityType: 'attendance_session',
    entityId: sessionId,
    ipAddress,
  });
}

/**
 * Get session statistics (present count, total students in section).
 */
export async function getSessionStats(sessionId: string): Promise<{
  presentCount: number;
  lateCount: number;
  rejectedCount: number;
  totalStudents: number;
  records: AttendanceRecord[];
}> {
  const sessionRepo = AppDataSource.getRepository(AttendanceSession);
  const recordRepo = AppDataSource.getRepository(AttendanceRecord);
  const studentRepo = AppDataSource.getRepository(Student);

  const session = await sessionRepo.findOne({ where: { id: sessionId } });
  if (!session) throw new Error('Session not found.');

  const records = await recordRepo.find({
    where: { session_id: sessionId },
    relations: ['student', 'student.user', 'student.department', 'student.section'],
    order: { marked_at: 'DESC' },
  });

  const allStudents = await studentRepo.find({
    where: { section_id: session.section_id },
    relations: ['user', 'department', 'section'],
    order: { student_roll_number: 'ASC' },
  });

  const totalStudents = allStudents.length;

  const presentCount = records.filter(
    (r) => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.LATE
  ).length;

  const lateCount = records.filter(
    (r) => r.status === AttendanceStatus.LATE
  ).length;

  const rejectedCount = records.filter(
    (r) => r.status === AttendanceStatus.REJECTED
  ).length;

  const sanitizeStudent = (s: Student) => ({
    id: s.id,
    user_id: s.user_id,
    student_roll_number: s.student_roll_number,
    name: s.name,
    email: s.email,
    phone: s.phone,
    department_id: s.department_id,
    department: s.department ? { id: s.department.id, name: s.department.name, code: s.department.code } : undefined,
    section_id: s.section_id,
    section: s.section ? { id: s.section.id, section_name: s.section.section_name } : undefined,
    year: s.year,
    semester: s.semester,
    status: s.status,
    user: s.user ? {
      id: s.user.id,
      username: s.user.username,
      role: s.user.role,
      status: s.user.status,
    } : undefined,
  } as unknown as Student);

  const combinedRecords: AttendanceRecord[] = allStudents.map(student => {
    const existing = records.find(r => r.student_id === student.id);
    if (existing) {
      return {
        ...existing,
        student: sanitizeStudent(existing.student || student),
      } as AttendanceRecord;
    }

    return {
      id: `absent-${student.id}`,
      student_id: student.id,
      session_id: sessionId,
      status: AttendanceStatus.ABSENT,
      marked_at: null as any,
      latitude: null as any,
      longitude: null as any,
      location_accuracy: null as any,
      distance_from_classroom: null as any,
      verification_status: '-',
      student: sanitizeStudent(student),
    } as unknown as AttendanceRecord;
  });

  return { presentCount, lateCount, rejectedCount, totalStudents, records: combinedRecords };
}

/**
 * Auto-expire sessions that have passed their end time.
 */
export async function autoExpireSessions(): Promise<number> {
  const sessionRepo = AppDataSource.getRepository(AttendanceSession);
  const result = await sessionRepo
    .createQueryBuilder()
    .update(AttendanceSession)
    .set({ status: SessionStatus.EXPIRED })
    .where('status = :status', { status: SessionStatus.ACTIVE })
    .andWhere('end_time < :now', { now: new Date() })
    .execute();

  return result.affected || 0;
}
