import { Router, Response } from 'express';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { otpLimiter } from '../middleware/rateLimiter';
import { AppDataSource } from '../config/database';
import { AttendanceSession, SessionStatus } from '../models/AttendanceSession';
import { AttendanceRecord } from '../models/AttendanceRecord';
import { Faculty } from '../models/Faculty';
import { Student } from '../models/Student';
import {
  createAttendanceSession,
  regenerateSessionOTP,
  markAttendance,
  closeSession,
  getSessionStats,
} from '../services/attendanceService';
import { isOTPExpired } from '../utils/otp';

const router = Router();

// POST /api/attendance/sessions — Faculty starts attendance
router.post(
  '/sessions',
  authenticate,
  authorize('FACULTY', 'HOD', 'ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { subjectId, sectionId, classroomId, period } = req.body;

      if (!subjectId || !sectionId || !classroomId) {
        res.status(400).json({ error: 'Subject, section, and classroom are required.' });
        return;
      }

      // Get faculty profile
      const facultyRepo = AppDataSource.getRepository(Faculty);
      const faculty = await facultyRepo.findOne({ where: { user_id: req.user!.id } });

      if (!faculty) {
        res.status(404).json({ error: 'Faculty profile not found.' });
        return;
      }

      const result = await createAttendanceSession({
        facultyId: faculty.id,
        subjectId,
        sectionId,
        classroomId,
        period: period || 1,
        userId: req.user!.id,
        ipAddress: req.ip || req.socket.remoteAddress,
      });

      res.status(201).json({
        session: result.session,
        otp: result.otp, // Only sent to faculty who created it
        message: 'Attendance session started successfully.',
      });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }
);

// POST /api/attendance/sessions/:id/otp — Regenerate OTP
router.post(
  '/sessions/:id/otp',
  authenticate,
  authorize('FACULTY', 'HOD', 'ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const facultyRepo = AppDataSource.getRepository(Faculty);
      const faculty = await facultyRepo.findOne({ where: { user_id: req.user!.id } });

      if (!faculty) {
        res.status(404).json({ error: 'Faculty profile not found.' });
        return;
      }

      const result = await regenerateSessionOTP(
        req.params.id as string,
        faculty.id,
        req.user!.id,
        req.ip || req.socket.remoteAddress
      );

      res.json({
        otp: result.otp,
        expiresAt: result.expiresAt,
        message: 'New OTP generated.',
      });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }
);

// POST /api/attendance/mark — Student marks attendance
router.post(
  '/mark',
  authenticate,
  authorize('STUDENT'),
  otpLimiter,
  async (req: AuthRequest, res: Response) => {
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

      const result = await markAttendance({
        studentUserId: req.user!.id,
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
    } catch (error: any) {
      res.status(500).json({
        success: false,
        status: 'REJECTED',
        message: error.message || 'An unexpected error occurred.',
      });
    }
  }
);

// GET /api/attendance/sessions/:id — Session details
router.get(
  '/sessions/:id',
  authenticate,
  async (req: AuthRequest, res: Response) => {
    try {
      const sessionRepo = AppDataSource.getRepository(AttendanceSession);
      const session = await sessionRepo.findOne({
        where: { id: req.params.id as string },
        relations: ['faculty', 'subject', 'section', 'classroom'],
      });

      if (!session) {
        res.status(404).json({ error: 'Session not found.' });
        return;
      }

      const stats = await getSessionStats(session.id);

      res.json({ session, stats });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

// GET /api/attendance/sessions/:id/records — Records for a session
router.get(
  '/sessions/:id/records',
  authenticate,
  authorize('FACULTY', 'HOD', 'ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const stats = await getSessionStats(req.params.id as string);
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

// GET /api/attendance/active — Active sessions for student's section
router.get(
  '/active',
  authenticate,
  authorize('STUDENT'),
  async (req: AuthRequest, res: Response) => {
    try {
      const studentRepo = AppDataSource.getRepository(Student);
      const student = await studentRepo.findOne({ where: { user_id: req.user!.id } });

      if (!student) {
        res.status(404).json({ error: 'Student profile not found.' });
        return;
      }

      const sessionRepo = AppDataSource.getRepository(AttendanceSession);
      const sessions = await sessionRepo.find({
        where: {
          section_id: student.section_id,
          status: SessionStatus.ACTIVE,
        },
        relations: ['faculty', 'subject', 'section', 'classroom'],
        order: { start_time: 'DESC' },
      });

      // Filter out expired sessions (both session end_time and OTP expiry)
      const now = new Date();
      const activeSessions = sessions.filter(
        (s) => new Date(s.end_time) > now && !isOTPExpired(s.otp_expires_at)
      );

      // Check if student already marked attendance for each session
      const recordRepo = AppDataSource.getRepository(AttendanceRecord);
      const sessionsWithStatus = await Promise.all(
        activeSessions.map(async (s) => {
          const record = await recordRepo.findOne({
            where: { session_id: s.id, student_id: student.id },
          });
          return {
            ...s,
            alreadyMarked: !!record,
            attendanceRecord: record,
          };
        })
      );

      res.json(sessionsWithStatus);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

// PUT /api/attendance/sessions/:id/close — Close session
router.put(
  '/sessions/:id/close',
  authenticate,
  authorize('FACULTY', 'HOD', 'ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const facultyRepo = AppDataSource.getRepository(Faculty);
      const faculty = await facultyRepo.findOne({ where: { user_id: req.user!.id } });

      if (!faculty) {
        res.status(404).json({ error: 'Faculty profile not found.' });
        return;
      }

      await closeSession(
        req.params.id as string,
        faculty.id,
        req.user!.id,
        req.ip || req.socket.remoteAddress
      );

      res.json({ message: 'Attendance session closed successfully.' });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }
);

// GET /api/attendance/student/history — Student's attendance history
router.get(
  '/student/history',
  authenticate,
  authorize('STUDENT'),
  async (req: AuthRequest, res: Response) => {
    try {
      const studentRepo = AppDataSource.getRepository(Student);
      const student = await studentRepo.findOne({ where: { user_id: req.user!.id } });

      if (!student) {
        res.status(404).json({ error: 'Student profile not found.' });
        return;
      }

      const recordRepo = AppDataSource.getRepository(AttendanceRecord);
      const records = await recordRepo.find({
        where: { student_id: student.id },
        relations: ['session', 'session.subject', 'session.faculty', 'session.classroom'],
        order: { marked_at: 'DESC' },
      });

      res.json(records);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

// GET /api/attendance/faculty/sessions — Faculty's session history
router.get(
  '/faculty/sessions',
  authenticate,
  authorize('FACULTY', 'HOD', 'ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const facultyRepo = AppDataSource.getRepository(Faculty);
      const faculty = await facultyRepo.findOne({ where: { user_id: req.user!.id } });

      if (!faculty) {
        res.status(404).json({ error: 'Faculty profile not found.' });
        return;
      }

      const sessionRepo = AppDataSource.getRepository(AttendanceSession);
      const sessions = await sessionRepo.find({
        where: { faculty_id: faculty.id },
        relations: ['subject', 'section', 'classroom'],
        order: { created_at: 'DESC' },
        take: 50,
      });

      res.json(sessions);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

// GET /api/attendance/reports — Attendance reports with filters
router.get(
  '/reports',
  authenticate,
  authorize('FACULTY', 'HOD', 'ADMIN'),
  async (req: AuthRequest, res: Response) => {
    try {
      const { departmentId, sectionId, subjectId, startDate, endDate, studentId } = req.query;

      const sessionRepo = AppDataSource.getRepository(AttendanceSession);
      const recordRepo = AppDataSource.getRepository(AttendanceRecord);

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
      if (req.user!.role === 'HOD') {
        const facultyRepo = AppDataSource.getRepository(Faculty);
        const faculty = await facultyRepo.findOne({ where: { user_id: req.user!.id } });
        if (faculty) {
          query = query.andWhere('section.department_id = :hodDeptId', { hodDeptId: faculty.department_id });
        }
      }

      // Faculty can only see their sessions
      if (req.user!.role === 'FACULTY') {
        const facultyRepo = AppDataSource.getRepository(Faculty);
        const faculty = await facultyRepo.findOne({ where: { user_id: req.user!.id } });
        if (faculty) {
          query = query.andWhere('session.faculty_id = :facId', { facId: faculty.id });
        }
      }

      query = query.orderBy('session.start_time', 'DESC').take(100);

      const sessions = await query.getMany();

      // Get records for each session
      const report = await Promise.all(
        sessions.map(async (s) => {
          const records = await recordRepo.find({
            where: { session_id: s.id },
            relations: ['student'],
          });
          const studentCount = await AppDataSource.getRepository(Student).count({
            where: { section_id: s.section_id },
          });
          const presentCount = records.filter(
            (r) => r.status === 'PRESENT' || r.status === 'LATE'
          ).length;

          return {
            session: s,
            totalStudents: studentCount,
            presentCount,
            absentCount: studentCount - presentCount,
            percentage: studentCount > 0 ? Math.round((presentCount / studentCount) * 100) : 0,
            records,
          };
        })
      );

      res.json(report);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
);

export default router;
