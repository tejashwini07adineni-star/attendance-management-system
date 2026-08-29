"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAttendanceSession = createAttendanceSession;
exports.regenerateSessionOTP = regenerateSessionOTP;
exports.markAttendance = markAttendance;
exports.closeSession = closeSession;
exports.getSessionStats = getSessionStats;
exports.autoExpireSessions = autoExpireSessions;
const database_1 = require("../config/database");
const AttendanceSession_1 = require("../models/AttendanceSession");
const AttendanceRecord_1 = require("../models/AttendanceRecord");
const Student_1 = require("../models/Student");
const Classroom_1 = require("../models/Classroom");
const SystemConfig_1 = require("../models/SystemConfig");
const otp_1 = require("../utils/otp");
const haversine_1 = require("../utils/haversine");
const audit_1 = require("../utils/audit");
const config_1 = require("../config");
const crypto_1 = __importDefault(require("crypto"));
async function getConfigValue(key, defaultValue) {
    try {
        const repo = database_1.AppDataSource.getRepository(SystemConfig_1.SystemConfig);
        const cfg = await repo.findOne({ where: { key } });
        if (cfg)
            return parseInt(cfg.value) || defaultValue;
    }
    catch { }
    return defaultValue;
}
/**
 * Creates a new attendance session and generates the initial OTP.
 */
async function createAttendanceSession(params) {
    const sessionRepo = database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession);
    // Check for existing active session for same faculty+subject+section
    const existing = await sessionRepo.findOne({
        where: {
            faculty_id: params.facultyId,
            subject_id: params.subjectId,
            section_id: params.sectionId,
            status: AttendanceSession_1.SessionStatus.ACTIVE,
        },
    });
    if (existing) {
        throw new Error('An active attendance session already exists for this subject and section.');
    }
    // Get configured durations
    const otpValiditySec = await getConfigValue('otp_validity_seconds', config_1.config.attendance.otpValiditySeconds);
    const sessionDurationMin = await getConfigValue('session_duration_minutes', config_1.config.attendance.sessionDurationMinutes);
    // Fetch Classroom to check require_qr
    const classroomRepo = database_1.AppDataSource.getRepository(Classroom_1.Classroom);
    const classroom = await classroomRepo.findOne({ where: { id: params.classroomId } });
    if (!classroom) {
        throw new Error('Classroom not found.');
    }
    // Generate OTP and QR Token
    const otp = (0, otp_1.generateOTP)();
    const otpHash = await (0, otp_1.hashOTP)(otp);
    const qrToken = classroom.require_qr ? crypto_1.default.randomUUID() : null;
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
        status: AttendanceSession_1.SessionStatus.ACTIVE,
    });
    await sessionRepo.save(session);
    // Audit log
    await (0, audit_1.createAuditLog)({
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
async function regenerateSessionOTP(sessionId, facultyId, userId, ipAddress) {
    const sessionRepo = database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession);
    const session = await sessionRepo.findOne({ where: { id: sessionId } });
    if (!session)
        throw new Error('Attendance session not found.');
    if (session.faculty_id !== facultyId)
        throw new Error('You are not authorized to manage this session.');
    if (session.status !== AttendanceSession_1.SessionStatus.ACTIVE)
        throw new Error('This attendance session is no longer active.');
    // Check if session has expired by time
    if (new Date() > new Date(session.end_time)) {
        session.status = AttendanceSession_1.SessionStatus.EXPIRED;
        await sessionRepo.save(session);
        throw new Error('This attendance session has expired.');
    }
    const otpValiditySec = await getConfigValue('otp_validity_seconds', config_1.config.attendance.otpValiditySeconds);
    const otp = (0, otp_1.generateOTP)();
    const otpHash = await (0, otp_1.hashOTP)(otp);
    const otpExpiry = new Date(Date.now() + otpValiditySec * 1000);
    session.otp_hash = otpHash;
    session.otp_expires_at = otpExpiry;
    await sessionRepo.save(session);
    await (0, audit_1.createAuditLog)({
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
async function markAttendance(params) {
    const sessionRepo = database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession);
    const recordRepo = database_1.AppDataSource.getRepository(AttendanceRecord_1.AttendanceRecord);
    const studentRepo = database_1.AppDataSource.getRepository(Student_1.Student);
    const classroomRepo = database_1.AppDataSource.getRepository(Classroom_1.Classroom);
    // 1. Get student profile from user_id
    const student = await studentRepo.findOne({
        where: { user_id: params.studentUserId },
    });
    if (!student) {
        return {
            success: false,
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
            message: 'Student profile not found.',
        };
    }
    // 2. Get the attendance session
    const session = await sessionRepo.findOne({
        where: { id: params.sessionId },
        relations: ['classroom'],
    });
    if (!session) {
        return {
            success: false,
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
            message: 'Attendance session not found.',
        };
    }
    // 3. Is the session still active?
    if (session.status !== AttendanceSession_1.SessionStatus.ACTIVE) {
        return {
            success: false,
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
            message: 'This attendance session is no longer active.',
        };
    }
    // 4. Check if session has expired by time
    if (new Date() > new Date(session.end_time)) {
        session.status = AttendanceSession_1.SessionStatus.EXPIRED;
        await sessionRepo.save(session);
        return {
            success: false,
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
            message: 'This attendance session has expired.',
        };
    }
    // 5. Does the student belong to the correct section?
    if (student.section_id !== session.section_id) {
        await (0, audit_1.createAuditLog)({
            userId: params.studentUserId,
            action: 'ATTENDANCE_REJECTED',
            entityType: 'attendance_record',
            ipAddress: params.ipAddress,
            details: { reason: 'Wrong section', sessionId: params.sessionId },
        });
        return {
            success: false,
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
            message: 'You are not enrolled in the section for this attendance session.',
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
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
            message: 'Your attendance has already been recorded for this session.',
        };
    }
    // 7. Is the OTP still valid (not expired)?
    if ((0, otp_1.isOTPExpired)(session.otp_expires_at)) {
        return {
            success: false,
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
            message: 'This OTP has expired. Please enter the latest OTP.',
        };
    }
    // 8. Is the OTP correct?
    const otpValid = await (0, otp_1.verifyOTP)(params.otp, session.otp_hash);
    if (!otpValid) {
        await (0, audit_1.createAuditLog)({
            userId: params.studentUserId,
            action: 'OTP_VERIFICATION_FAILED',
            entityType: 'attendance_session',
            entityId: params.sessionId,
            ipAddress: params.ipAddress,
            details: { studentId: student.id },
        });
        return {
            success: false,
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
            message: 'Invalid OTP. Please check the OTP displayed by your faculty.',
        };
    }
    // 8.5. Is QR Code valid (if required)?
    if (session.qr_token && session.qr_token !== params.qrToken) {
        await (0, audit_1.createAuditLog)({
            userId: params.studentUserId,
            action: 'QR_VERIFICATION_FAILED',
            entityType: 'attendance_session',
            entityId: params.sessionId,
            ipAddress: params.ipAddress,
            details: { studentId: student.id, expected: session.qr_token, received: params.qrToken },
        });
        return {
            success: false,
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
            message: 'Invalid QR Code. Please scan the QR code displayed by your faculty.',
        };
    }
    // 9. Validate coordinates
    if (!(0, haversine_1.isValidCoordinate)(params.latitude, params.longitude)) {
        return {
            success: false,
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
            message: 'Location could not be detected. Please enable location services and try again.',
        };
    }
    // 10. Check GPS accuracy
    const minAccuracy = await getConfigValue('min_gps_accuracy', config_1.config.attendance.minGpsAccuracy);
    if (!(0, haversine_1.isAccuracyAcceptable)(params.accuracy, minAccuracy)) {
        // Create a rejected record for audit
        const record = recordRepo.create({
            session_id: params.sessionId,
            student_id: student.id,
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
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
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
            message: 'Your location accuracy is insufficient. Please move to an open area and try again.',
            record,
        };
    }
    // 11. Calculate distance using Haversine formula (SERVER-SIDE)
    const classroom = session.classroom || await classroomRepo.findOne({ where: { id: session.classroom_id } });
    if (!classroom) {
        return {
            success: false,
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
            message: 'Classroom configuration error. Please contact the administrator.',
        };
    }
    const distance = (0, haversine_1.haversineDistance)(Number(classroom.latitude), Number(classroom.longitude), params.latitude, params.longitude);
    const allowedRadius = classroom.allowed_radius ||
        await getConfigValue('default_geofence_radius', config_1.config.attendance.defaultGeofenceRadius);
    if (distance > allowedRadius) {
        const record = recordRepo.create({
            session_id: params.sessionId,
            student_id: student.id,
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
            marked_at: new Date(),
            latitude: params.latitude,
            longitude: params.longitude,
            location_accuracy: params.accuracy,
            distance_from_classroom: Math.round(distance * 100) / 100,
            verification_status: 'OUTSIDE_GEOFENCE',
            rejection_reason: `Attendance could not be marked because you are outside the permitted classroom range. (Distance: ${Math.round(distance)}m, Allowed: ${allowedRadius}m)`,
        });
        await recordRepo.save(record);
        await (0, audit_1.createAuditLog)({
            userId: params.studentUserId,
            action: 'ATTENDANCE_REJECTED_LOCATION',
            entityType: 'attendance_record',
            entityId: record.id,
            ipAddress: params.ipAddress,
            details: { distance: Math.round(distance), allowedRadius, studentId: student.id },
        });
        return {
            success: false,
            status: AttendanceRecord_1.AttendanceStatus.REJECTED,
            message: `Attendance could not be marked because you are outside the permitted classroom range.`,
            distance: Math.round(distance),
            record,
        };
    }
    // ALL CHECKS PASSED — Determine PRESENT vs LATE
    const lateThresholdMin = await getConfigValue('late_threshold_minutes', config_1.config.attendance.lateThresholdMinutes);
    const minutesSinceStart = (Date.now() - new Date(session.start_time).getTime()) / (1000 * 60);
    const attendanceStatus = minutesSinceStart > lateThresholdMin
        ? AttendanceRecord_1.AttendanceStatus.LATE
        : AttendanceRecord_1.AttendanceStatus.PRESENT;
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
        rejection_reason: undefined,
    });
    await recordRepo.save(record);
    // Audit log
    await (0, audit_1.createAuditLog)({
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
    return {
        success: true,
        status: attendanceStatus,
        message: attendanceStatus === AttendanceRecord_1.AttendanceStatus.PRESENT
            ? 'Attendance marked successfully!'
            : 'Attendance marked as LATE.',
        distance: Math.round(distance),
        record,
    };
}
/**
 * Close an attendance session.
 */
async function closeSession(sessionId, facultyId, userId, ipAddress) {
    const sessionRepo = database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession);
    const session = await sessionRepo.findOne({ where: { id: sessionId } });
    if (!session)
        throw new Error('Session not found.');
    if (session.faculty_id !== facultyId)
        throw new Error('You are not authorized to close this session.');
    if (session.status !== AttendanceSession_1.SessionStatus.ACTIVE)
        throw new Error('Session is not active.');
    session.status = AttendanceSession_1.SessionStatus.CLOSED;
    session.end_time = new Date();
    await sessionRepo.save(session);
    await (0, audit_1.createAuditLog)({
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
async function getSessionStats(sessionId) {
    const sessionRepo = database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession);
    const recordRepo = database_1.AppDataSource.getRepository(AttendanceRecord_1.AttendanceRecord);
    const studentRepo = database_1.AppDataSource.getRepository(Student_1.Student);
    const session = await sessionRepo.findOne({ where: { id: sessionId } });
    if (!session)
        throw new Error('Session not found.');
    const records = await recordRepo.find({
        where: { session_id: sessionId },
        relations: ['student'],
        order: { marked_at: 'DESC' },
    });
    const totalStudents = await studentRepo.count({
        where: { section_id: session.section_id },
    });
    const presentCount = records.filter((r) => r.status === AttendanceRecord_1.AttendanceStatus.PRESENT || r.status === AttendanceRecord_1.AttendanceStatus.LATE).length;
    const lateCount = records.filter((r) => r.status === AttendanceRecord_1.AttendanceStatus.LATE).length;
    const rejectedCount = records.filter((r) => r.status === AttendanceRecord_1.AttendanceStatus.REJECTED).length;
    return { presentCount, lateCount, rejectedCount, totalStudents, records };
}
/**
 * Auto-expire sessions that have passed their end time.
 */
async function autoExpireSessions() {
    const sessionRepo = database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession);
    const result = await sessionRepo
        .createQueryBuilder()
        .update(AttendanceSession_1.AttendanceSession)
        .set({ status: AttendanceSession_1.SessionStatus.EXPIRED })
        .where('status = :status', { status: AttendanceSession_1.SessionStatus.ACTIVE })
        .andWhere('end_time < :now', { now: new Date() })
        .execute();
    return result.affected || 0;
}
//# sourceMappingURL=attendanceService.js.map