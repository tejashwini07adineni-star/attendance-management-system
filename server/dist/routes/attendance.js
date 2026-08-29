"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const rateLimiter_1 = require("../middleware/rateLimiter");
const database_1 = require("../config/database");
const AttendanceSession_1 = require("../models/AttendanceSession");
const AttendanceRecord_1 = require("../models/AttendanceRecord");
const Faculty_1 = require("../models/Faculty");
const Student_1 = require("../models/Student");
const attendanceService_1 = require("../services/attendanceService");
const router = (0, express_1.Router)();
// POST /api/attendance/sessions — Faculty starts attendance
router.post('/sessions', auth_1.authenticate, (0, auth_1.authorize)('FACULTY', 'HOD', 'ADMIN'), async (req, res) => {
    try {
        const { subjectId, sectionId, classroomId, period } = req.body;
        if (!subjectId || !sectionId || !classroomId) {
            res.status(400).json({ error: 'Subject, section, and classroom are required.' });
            return;
        }
        // Get faculty profile
        const facultyRepo = database_1.AppDataSource.getRepository(Faculty_1.Faculty);
        const faculty = await facultyRepo.findOne({ where: { user_id: req.user.id } });
        if (!faculty) {
            res.status(404).json({ error: 'Faculty profile not found.' });
            return;
        }
        const result = await (0, attendanceService_1.createAttendanceSession)({
            facultyId: faculty.id,
            subjectId,
            sectionId,
            classroomId,
            period: period || 1,
            userId: req.user.id,
            ipAddress: req.ip || req.socket.remoteAddress,
        });
        res.status(201).json({
            session: result.session,
            otp: result.otp, // Only sent to faculty who created it
            message: 'Attendance session started successfully.',
        });
    }
    catch (error) {
        res.status(400).json({ error: error.message });
    }
});
// POST /api/attendance/sessions/:id/otp — Regenerate OTP
router.post('/sessions/:id/otp', auth_1.authenticate, (0, auth_1.authorize)('FACULTY', 'HOD', 'ADMIN'), async (req, res) => {
    try {
        const facultyRepo = database_1.AppDataSource.getRepository(Faculty_1.Faculty);
        const faculty = await facultyRepo.findOne({ where: { user_id: req.user.id } });
        if (!faculty) {
            res.status(404).json({ error: 'Faculty profile not found.' });
            return;
        }
        const result = await (0, attendanceService_1.regenerateSessionOTP)(req.params.id, faculty.id, req.user.id, req.ip || req.socket.remoteAddress);
        res.json({
            otp: result.otp,
            expiresAt: result.expiresAt,
            message: 'New OTP generated.',
        });
    }
    catch (error) {
        res.status(400).json({ error: error.message });
    }
});
// POST /api/attendance/mark — Student marks attendance
router.post('/mark', auth_1.authenticate, (0, auth_1.authorize)('STUDENT'), rateLimiter_1.otpLimiter, async (req, res) => {
    try {
        const { sessionId, otp, qrToken, latitude, longitude, accuracy } = req.body;
        if (!sessionId || !otp) {
            res.status(400).json({ error: 'Session ID and OTP are required.' });
            return;
        }
        if (latitude === undefined || longitude === undefined || accuracy === undefined) {
            res.status(400).json({
                error: 'Location could not be detected. Please enable location services and try again.',
            });
            return;
        }
        const result = await (0, attendanceService_1.markAttendance)({
            studentUserId: req.user.id,
            sessionId,
            otp: otp.toString(),
            qrToken: qrToken ? qrToken.toString() : undefined,
            latitude: parseFloat(latitude),
            longitude: parseFloat(longitude),
            accuracy: parseFloat(accuracy),
            ipAddress: req.ip || req.socket.remoteAddress,
        });
        const statusCode = result.success ? 200 : 400;
        res.status(statusCode).json(result);
    }
    catch (error) {
        res.status(500).json({
            success: false,
            status: 'REJECTED',
            message: error.message || 'An unexpected error occurred.',
        });
    }
});
// GET /api/attendance/sessions/:id — Session details
router.get('/sessions/:id', auth_1.authenticate, async (req, res) => {
    try {
        const sessionRepo = database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession);
        const session = await sessionRepo.findOne({
            where: { id: req.params.id },
            relations: ['faculty', 'subject', 'section', 'classroom'],
        });
        if (!session) {
            res.status(404).json({ error: 'Session not found.' });
            return;
        }
        const stats = await (0, attendanceService_1.getSessionStats)(session.id);
        res.json({ session, stats });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// GET /api/attendance/sessions/:id/records — Records for a session
router.get('/sessions/:id/records', auth_1.authenticate, (0, auth_1.authorize)('FACULTY', 'HOD', 'ADMIN'), async (req, res) => {
    try {
        const stats = await (0, attendanceService_1.getSessionStats)(req.params.id);
        res.json(stats);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// GET /api/attendance/active — Active sessions for student's section
router.get('/active', auth_1.authenticate, (0, auth_1.authorize)('STUDENT'), async (req, res) => {
    try {
        const studentRepo = database_1.AppDataSource.getRepository(Student_1.Student);
        const student = await studentRepo.findOne({ where: { user_id: req.user.id } });
        if (!student) {
            res.status(404).json({ error: 'Student profile not found.' });
            return;
        }
        const sessionRepo = database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession);
        const sessions = await sessionRepo.find({
            where: {
                section_id: student.section_id,
                status: AttendanceSession_1.SessionStatus.ACTIVE,
            },
            relations: ['faculty', 'subject', 'section', 'classroom'],
            order: { start_time: 'DESC' },
        });
        // Filter out expired sessions
        const now = new Date();
        const activeSessions = sessions.filter(s => new Date(s.end_time) > now);
        // Check if student already marked attendance for each session
        const recordRepo = database_1.AppDataSource.getRepository(AttendanceRecord_1.AttendanceRecord);
        const sessionsWithStatus = await Promise.all(activeSessions.map(async (s) => {
            const record = await recordRepo.findOne({
                where: { session_id: s.id, student_id: student.id },
            });
            return {
                ...s,
                alreadyMarked: !!record,
                attendanceRecord: record,
            };
        }));
        res.json(sessionsWithStatus);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// PUT /api/attendance/sessions/:id/close — Close session
router.put('/sessions/:id/close', auth_1.authenticate, (0, auth_1.authorize)('FACULTY', 'HOD', 'ADMIN'), async (req, res) => {
    try {
        const facultyRepo = database_1.AppDataSource.getRepository(Faculty_1.Faculty);
        const faculty = await facultyRepo.findOne({ where: { user_id: req.user.id } });
        if (!faculty) {
            res.status(404).json({ error: 'Faculty profile not found.' });
            return;
        }
        await (0, attendanceService_1.closeSession)(req.params.id, faculty.id, req.user.id, req.ip || req.socket.remoteAddress);
        res.json({ message: 'Attendance session closed successfully.' });
    }
    catch (error) {
        res.status(400).json({ error: error.message });
    }
});
// GET /api/attendance/student/history — Student's attendance history
router.get('/student/history', auth_1.authenticate, (0, auth_1.authorize)('STUDENT'), async (req, res) => {
    try {
        const studentRepo = database_1.AppDataSource.getRepository(Student_1.Student);
        const student = await studentRepo.findOne({ where: { user_id: req.user.id } });
        if (!student) {
            res.status(404).json({ error: 'Student profile not found.' });
            return;
        }
        const recordRepo = database_1.AppDataSource.getRepository(AttendanceRecord_1.AttendanceRecord);
        const records = await recordRepo.find({
            where: { student_id: student.id },
            relations: ['session', 'session.subject', 'session.faculty', 'session.classroom'],
            order: { marked_at: 'DESC' },
        });
        res.json(records);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// GET /api/attendance/faculty/sessions — Faculty's session history
router.get('/faculty/sessions', auth_1.authenticate, (0, auth_1.authorize)('FACULTY', 'HOD', 'ADMIN'), async (req, res) => {
    try {
        const facultyRepo = database_1.AppDataSource.getRepository(Faculty_1.Faculty);
        const faculty = await facultyRepo.findOne({ where: { user_id: req.user.id } });
        if (!faculty) {
            res.status(404).json({ error: 'Faculty profile not found.' });
            return;
        }
        const sessionRepo = database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession);
        const sessions = await sessionRepo.find({
            where: { faculty_id: faculty.id },
            relations: ['subject', 'section', 'classroom'],
            order: { created_at: 'DESC' },
            take: 50,
        });
        res.json(sessions);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// GET /api/attendance/reports — Attendance reports with filters
router.get('/reports', auth_1.authenticate, (0, auth_1.authorize)('FACULTY', 'HOD', 'ADMIN'), async (req, res) => {
    try {
        const { departmentId, sectionId, subjectId, startDate, endDate, studentId } = req.query;
        const sessionRepo = database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession);
        const recordRepo = database_1.AppDataSource.getRepository(AttendanceRecord_1.AttendanceRecord);
        let query = sessionRepo.createQueryBuilder('session')
            .leftJoinAndSelect('session.subject', 'subject')
            .leftJoinAndSelect('session.section', 'section')
            .leftJoinAndSelect('session.faculty', 'faculty')
            .leftJoinAndSelect('session.classroom', 'classroom')
            .leftJoinAndSelect('section.department', 'department');
        if (departmentId) {
            query = query.andWhere('section.department_id = :departmentId', { departmentId });
        }
        if (sectionId) {
            query = query.andWhere('session.section_id = :sectionId', { sectionId });
        }
        if (subjectId) {
            query = query.andWhere('session.subject_id = :subjectId', { subjectId });
        }
        if (startDate) {
            query = query.andWhere('session.start_time >= :startDate', { startDate });
        }
        if (endDate) {
            query = query.andWhere('session.start_time <= :endDate', { endDate });
        }
        // HOD can only see their department
        if (req.user.role === 'HOD') {
            const facultyRepo = database_1.AppDataSource.getRepository(Faculty_1.Faculty);
            const faculty = await facultyRepo.findOne({ where: { user_id: req.user.id } });
            if (faculty) {
                query = query.andWhere('section.department_id = :hodDeptId', { hodDeptId: faculty.department_id });
            }
        }
        // Faculty can only see their sessions
        if (req.user.role === 'FACULTY') {
            const facultyRepo = database_1.AppDataSource.getRepository(Faculty_1.Faculty);
            const faculty = await facultyRepo.findOne({ where: { user_id: req.user.id } });
            if (faculty) {
                query = query.andWhere('session.faculty_id = :facId', { facId: faculty.id });
            }
        }
        query = query.orderBy('session.start_time', 'DESC').take(100);
        const sessions = await query.getMany();
        // Get records for each session
        const report = await Promise.all(sessions.map(async (s) => {
            const records = await recordRepo.find({
                where: { session_id: s.id },
                relations: ['student'],
            });
            const studentCount = await database_1.AppDataSource.getRepository(Student_1.Student).count({
                where: { section_id: s.section_id },
            });
            const presentCount = records.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length;
            return {
                session: s,
                totalStudents: studentCount,
                presentCount,
                absentCount: studentCount - presentCount,
                percentage: studentCount > 0 ? Math.round((presentCount / studentCount) * 100) : 0,
                records,
            };
        }));
        res.json(report);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=attendance.js.map