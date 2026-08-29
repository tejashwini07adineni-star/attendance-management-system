"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const database_1 = require("../config/database");
const Department_1 = require("../models/Department");
const Section_1 = require("../models/Section");
const Subject_1 = require("../models/Subject");
const Classroom_1 = require("../models/Classroom");
const FacultySubject_1 = require("../models/FacultySubject");
const SystemConfig_1 = require("../models/SystemConfig");
const AuditLog_1 = require("../models/AuditLog");
const AttendanceCorrectionRequest_1 = require("../models/AttendanceCorrectionRequest");
const AttendanceRecord_1 = require("../models/AttendanceRecord");
const Student_1 = require("../models/Student");
const Faculty_1 = require("../models/Faculty");
const AttendanceSession_1 = require("../models/AttendanceSession");
const audit_1 = require("../utils/audit");
const router = (0, express_1.Router)();
// ===== DEPARTMENTS =====
router.get('/departments', auth_1.authenticate, async (_req, res) => {
    try {
        const repo = database_1.AppDataSource.getRepository(Department_1.Department);
        const departments = await repo.find({ relations: ['hod'], order: { name: 'ASC' } });
        res.json(departments);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.post('/departments', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        const { name, code } = req.body;
        if (!name || !code) {
            res.status(400).json({ error: 'Name and code are required.' });
            return;
        }
        const repo = database_1.AppDataSource.getRepository(Department_1.Department);
        const dept = repo.create({ name, code });
        await repo.save(dept);
        await (0, audit_1.createAuditLog)({ userId: req.user.id, action: 'DEPARTMENT_CREATED', entityType: 'department', entityId: dept.id, ipAddress: req.ip });
        res.status(201).json(dept);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.put('/departments/:id', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        const repo = database_1.AppDataSource.getRepository(Department_1.Department);
        const dept = await repo.findOne({ where: { id: req.params.id } });
        if (!dept) {
            res.status(404).json({ error: 'Department not found.' });
            return;
        }
        const { name, code, hod_id } = req.body;
        if (name)
            dept.name = name;
        if (code)
            dept.code = code;
        if (hod_id !== undefined)
            dept.hod_id = hod_id;
        await repo.save(dept);
        res.json(dept);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.delete('/departments/:id', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        const repo = database_1.AppDataSource.getRepository(Department_1.Department);
        await repo.delete(req.params.id);
        res.json({ message: 'Department deleted.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ===== SECTIONS =====
router.get('/sections', auth_1.authenticate, async (req, res) => {
    try {
        const { departmentId, year } = req.query;
        const repo = database_1.AppDataSource.getRepository(Section_1.Section);
        let query = repo.createQueryBuilder('section')
            .leftJoinAndSelect('section.department', 'department');
        if (departmentId)
            query = query.andWhere('section.department_id = :departmentId', { departmentId });
        if (year)
            query = query.andWhere('section.year = :year', { year: parseInt(year) });
        const sections = await query.orderBy('section.section_name', 'ASC').getMany();
        res.json(sections);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.post('/sections', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        const { departmentId, year, sectionName } = req.body;
        if (!departmentId || !year || !sectionName) {
            res.status(400).json({ error: 'All fields required.' });
            return;
        }
        const repo = database_1.AppDataSource.getRepository(Section_1.Section);
        const section = repo.create({ department_id: departmentId, year, section_name: sectionName });
        await repo.save(section);
        res.status(201).json(section);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.put('/sections/:id', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        const repo = database_1.AppDataSource.getRepository(Section_1.Section);
        const section = await repo.findOne({ where: { id: req.params.id } });
        if (!section) {
            res.status(404).json({ error: 'Section not found.' });
            return;
        }
        const { departmentId, year, sectionName } = req.body;
        if (departmentId)
            section.department_id = departmentId;
        if (year)
            section.year = year;
        if (sectionName)
            section.section_name = sectionName;
        await repo.save(section);
        res.json(section);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.delete('/sections/:id', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        await database_1.AppDataSource.getRepository(Section_1.Section).delete(req.params.id);
        res.json({ message: 'Section deleted.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ===== SUBJECTS =====
router.get('/subjects', auth_1.authenticate, async (req, res) => {
    try {
        const { departmentId, semester } = req.query;
        const repo = database_1.AppDataSource.getRepository(Subject_1.Subject);
        let query = repo.createQueryBuilder('subject')
            .leftJoinAndSelect('subject.department', 'department');
        if (departmentId)
            query = query.andWhere('subject.department_id = :departmentId', { departmentId });
        if (semester)
            query = query.andWhere('subject.semester = :semester', { semester: parseInt(semester) });
        const subjects = await query.orderBy('subject.subject_name', 'ASC').getMany();
        res.json(subjects);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.post('/subjects', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        const { subjectCode, subjectName, departmentId, semester, credits } = req.body;
        if (!subjectCode || !subjectName || !departmentId || !semester) {
            res.status(400).json({ error: 'Required fields missing.' });
            return;
        }
        const repo = database_1.AppDataSource.getRepository(Subject_1.Subject);
        const subject = repo.create({ subject_code: subjectCode, subject_name: subjectName, department_id: departmentId, semester, credits: credits || 3 });
        await repo.save(subject);
        res.status(201).json(subject);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.put('/subjects/:id', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        const repo = database_1.AppDataSource.getRepository(Subject_1.Subject);
        const subject = await repo.findOne({ where: { id: req.params.id } });
        if (!subject) {
            res.status(404).json({ error: 'Subject not found.' });
            return;
        }
        const { subjectCode, subjectName, departmentId, semester, credits } = req.body;
        if (subjectCode)
            subject.subject_code = subjectCode;
        if (subjectName)
            subject.subject_name = subjectName;
        if (departmentId)
            subject.department_id = departmentId;
        if (semester)
            subject.semester = semester;
        if (credits)
            subject.credits = credits;
        await repo.save(subject);
        res.json(subject);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.delete('/subjects/:id', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        await database_1.AppDataSource.getRepository(Subject_1.Subject).delete(req.params.id);
        res.json({ message: 'Subject deleted.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ===== CLASSROOMS =====
router.get('/classrooms', auth_1.authenticate, async (_req, res) => {
    try {
        const classrooms = await database_1.AppDataSource.getRepository(Classroom_1.Classroom).find({ order: { classroom_name: 'ASC' } });
        res.json(classrooms);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.post('/classrooms', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        const { classroomName, building, floor, latitude, longitude, allowedRadius } = req.body;
        if (!classroomName || !building || latitude === undefined || longitude === undefined) {
            res.status(400).json({ error: 'Required fields missing.' });
            return;
        }
        const repo = database_1.AppDataSource.getRepository(Classroom_1.Classroom);
        const classroom = repo.create({
            classroom_name: classroomName, building, floor: floor || null,
            latitude, longitude, allowed_radius: allowedRadius || 50,
        });
        await repo.save(classroom);
        res.status(201).json(classroom);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.put('/classrooms/:id', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        const repo = database_1.AppDataSource.getRepository(Classroom_1.Classroom);
        const classroom = await repo.findOne({ where: { id: req.params.id } });
        if (!classroom) {
            res.status(404).json({ error: 'Classroom not found.' });
            return;
        }
        const { classroomName, building, floor, latitude, longitude, allowedRadius } = req.body;
        if (classroomName)
            classroom.classroom_name = classroomName;
        if (building)
            classroom.building = building;
        if (floor !== undefined)
            classroom.floor = floor;
        if (latitude !== undefined)
            classroom.latitude = latitude;
        if (longitude !== undefined)
            classroom.longitude = longitude;
        if (allowedRadius !== undefined)
            classroom.allowed_radius = allowedRadius;
        await repo.save(classroom);
        res.json(classroom);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.delete('/classrooms/:id', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        await database_1.AppDataSource.getRepository(Classroom_1.Classroom).delete(req.params.id);
        res.json({ message: 'Classroom deleted.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ===== FACULTY SUBJECT ASSIGNMENTS =====
router.get('/faculty-subjects', auth_1.authenticate, (0, auth_1.authorize)('ADMIN', 'HOD'), async (req, res) => {
    try {
        const { facultyId, subjectId, sectionId } = req.query;
        const repo = database_1.AppDataSource.getRepository(FacultySubject_1.FacultySubject);
        let query = repo.createQueryBuilder('fs')
            .leftJoinAndSelect('fs.faculty', 'faculty')
            .leftJoinAndSelect('fs.subject', 'subject')
            .leftJoinAndSelect('fs.section', 'section');
        if (facultyId)
            query = query.andWhere('fs.faculty_id = :facultyId', { facultyId });
        if (subjectId)
            query = query.andWhere('fs.subject_id = :subjectId', { subjectId });
        if (sectionId)
            query = query.andWhere('fs.section_id = :sectionId', { sectionId });
        const assignments = await query.getMany();
        res.json(assignments);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.post('/faculty-subjects', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        const { facultyId, subjectId, sectionId } = req.body;
        if (!facultyId || !subjectId || !sectionId) {
            res.status(400).json({ error: 'All fields required.' });
            return;
        }
        const repo = database_1.AppDataSource.getRepository(FacultySubject_1.FacultySubject);
        const existing = await repo.findOne({ where: { faculty_id: facultyId, subject_id: subjectId, section_id: sectionId } });
        if (existing) {
            res.status(409).json({ error: 'Assignment already exists.' });
            return;
        }
        const fs = repo.create({ faculty_id: facultyId, subject_id: subjectId, section_id: sectionId });
        await repo.save(fs);
        res.status(201).json(fs);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.delete('/faculty-subjects/:id', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        await database_1.AppDataSource.getRepository(FacultySubject_1.FacultySubject).delete(req.params.id);
        res.json({ message: 'Assignment removed.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ===== CORRECTIONS =====
router.get('/corrections', auth_1.authenticate, (0, auth_1.authorize)('ADMIN', 'HOD', 'FACULTY'), async (req, res) => {
    try {
        const { status } = req.query;
        const repo = database_1.AppDataSource.getRepository(AttendanceCorrectionRequest_1.AttendanceCorrectionRequest);
        let query = repo.createQueryBuilder('cr')
            .leftJoinAndSelect('cr.session', 'session')
            .leftJoinAndSelect('cr.student', 'student')
            .leftJoinAndSelect('cr.requester', 'requester')
            .leftJoinAndSelect('cr.reviewer', 'reviewer')
            .leftJoinAndSelect('session.subject', 'subject')
            .leftJoinAndSelect('session.section', 'section');
        if (status)
            query = query.andWhere('cr.status = :status', { status });
        const corrections = await query.orderBy('cr.created_at', 'DESC').getMany();
        res.json(corrections);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.post('/corrections', auth_1.authenticate, (0, auth_1.authorize)('FACULTY', 'HOD'), async (req, res) => {
    try {
        const { sessionId, studentId, reason, requestedStatus, attendanceRecordId } = req.body;
        if (!sessionId || !studentId || !reason || !requestedStatus) {
            res.status(400).json({ error: 'All fields required.' });
            return;
        }
        const repo = database_1.AppDataSource.getRepository(AttendanceCorrectionRequest_1.AttendanceCorrectionRequest);
        const correction = repo.create({
            session_id: sessionId,
            student_id: studentId,
            attendance_record_id: attendanceRecordId || null,
            requested_by: req.user.id,
            reason,
            requested_status: requestedStatus,
            status: AttendanceCorrectionRequest_1.CorrectionStatus.PENDING,
        });
        await repo.save(correction);
        await (0, audit_1.createAuditLog)({
            userId: req.user.id, action: 'CORRECTION_REQUESTED', entityType: 'correction',
            entityId: correction.id, ipAddress: req.ip,
            details: { sessionId, studentId, requestedStatus },
        });
        res.status(201).json(correction);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.put('/corrections/:id/approve', auth_1.authenticate, (0, auth_1.authorize)('ADMIN', 'HOD'), async (req, res) => {
    try {
        const repo = database_1.AppDataSource.getRepository(AttendanceCorrectionRequest_1.AttendanceCorrectionRequest);
        const correction = await repo.findOne({ where: { id: req.params.id } });
        if (!correction) {
            res.status(404).json({ error: 'Correction not found.' });
            return;
        }
        correction.status = AttendanceCorrectionRequest_1.CorrectionStatus.APPROVED;
        correction.reviewed_by = req.user.id;
        correction.reviewed_at = new Date();
        correction.review_notes = req.body.notes || '';
        await repo.save(correction);
        // Apply the correction
        if (correction.attendance_record_id) {
            const recordRepo = database_1.AppDataSource.getRepository(AttendanceRecord_1.AttendanceRecord);
            await recordRepo.update(correction.attendance_record_id, {
                status: correction.requested_status,
            });
        }
        await (0, audit_1.createAuditLog)({
            userId: req.user.id, action: 'CORRECTION_APPROVED', entityType: 'correction',
            entityId: correction.id, ipAddress: req.ip,
        });
        res.json({ correction, message: 'Correction approved.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.put('/corrections/:id/reject', auth_1.authenticate, (0, auth_1.authorize)('ADMIN', 'HOD'), async (req, res) => {
    try {
        const repo = database_1.AppDataSource.getRepository(AttendanceCorrectionRequest_1.AttendanceCorrectionRequest);
        const correction = await repo.findOne({ where: { id: req.params.id } });
        if (!correction) {
            res.status(404).json({ error: 'Correction not found.' });
            return;
        }
        correction.status = AttendanceCorrectionRequest_1.CorrectionStatus.REJECTED;
        correction.reviewed_by = req.user.id;
        correction.reviewed_at = new Date();
        correction.review_notes = req.body.notes || '';
        await repo.save(correction);
        await (0, audit_1.createAuditLog)({
            userId: req.user.id, action: 'CORRECTION_REJECTED', entityType: 'correction',
            entityId: correction.id, ipAddress: req.ip,
        });
        res.json({ correction, message: 'Correction rejected.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ===== AUDIT LOGS =====
router.get('/audit-logs', auth_1.authenticate, (0, auth_1.authorize)('ADMIN', 'HOD'), async (req, res) => {
    try {
        const { page = '1', limit = '50', action, entityType, userId } = req.query;
        const repo = database_1.AppDataSource.getRepository(AuditLog_1.AuditLog);
        let query = repo.createQueryBuilder('log')
            .leftJoinAndSelect('log.user', 'user');
        if (action)
            query = query.andWhere('log.action = :action', { action });
        if (entityType)
            query = query.andWhere('log.entity_type = :entityType', { entityType });
        if (userId)
            query = query.andWhere('log.user_id = :userId', { userId });
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const [logs, total] = await query
            .orderBy('log.created_at', 'DESC')
            .skip((pageNum - 1) * limitNum)
            .take(limitNum)
            .getManyAndCount();
        res.json({ logs, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ===== SYSTEM CONFIG =====
router.get('/config', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (_req, res) => {
    try {
        const configs = await database_1.AppDataSource.getRepository(SystemConfig_1.SystemConfig).find();
        res.json(configs);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.put('/config', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (req, res) => {
    try {
        const { configs } = req.body; // Array of { key, value }
        const repo = database_1.AppDataSource.getRepository(SystemConfig_1.SystemConfig);
        for (const cfg of configs) {
            const existing = await repo.findOne({ where: { key: cfg.key } });
            if (existing) {
                existing.value = cfg.value;
                existing.updated_by = req.user.id;
                await repo.save(existing);
            }
            else {
                const newCfg = repo.create({ key: cfg.key, value: cfg.value, updated_by: req.user.id, description: cfg.description || '' });
                await repo.save(newCfg);
            }
        }
        await (0, audit_1.createAuditLog)({
            userId: req.user.id, action: 'SETTINGS_CHANGED', entityType: 'system_config',
            ipAddress: req.ip, details: { configs },
        });
        res.json({ message: 'Configuration updated.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// ===== DASHBOARD STATS =====
router.get('/dashboard/admin', auth_1.authenticate, (0, auth_1.authorize)('ADMIN'), async (_req, res) => {
    try {
        const totalStudents = await database_1.AppDataSource.getRepository(Student_1.Student).count();
        const totalFaculty = await database_1.AppDataSource.getRepository(Faculty_1.Faculty).count();
        const totalDepartments = await database_1.AppDataSource.getRepository(Department_1.Department).count();
        const activeSessions = await database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession).count({ where: { status: 'ACTIVE' } });
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todaySessions = await database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession)
            .createQueryBuilder('s')
            .where('s.start_time >= :today', { today })
            .getCount();
        const todayRecords = await database_1.AppDataSource.getRepository(AttendanceRecord_1.AttendanceRecord)
            .createQueryBuilder('r')
            .where('r.marked_at >= :today', { today })
            .andWhere('r.status IN (:...statuses)', { statuses: ['PRESENT', 'LATE'] })
            .getCount();
        // Recent audit logs
        const recentLogs = await database_1.AppDataSource.getRepository(AuditLog_1.AuditLog).find({
            relations: ['user'],
            order: { created_at: 'DESC' },
            take: 10,
        });
        res.json({
            totalStudents, totalFaculty, totalDepartments, activeSessions,
            todaySessions, todayRecords, recentLogs,
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.get('/dashboard/hod', auth_1.authenticate, (0, auth_1.authorize)('HOD'), async (req, res) => {
    try {
        const facultyRepo = database_1.AppDataSource.getRepository(Faculty_1.Faculty);
        const faculty = await facultyRepo.findOne({ where: { user_id: req.user.id } });
        if (!faculty) {
            res.status(404).json({ error: 'Profile not found.' });
            return;
        }
        const deptStudents = await database_1.AppDataSource.getRepository(Student_1.Student).count({ where: { department_id: faculty.department_id } });
        const deptFaculty = await database_1.AppDataSource.getRepository(Faculty_1.Faculty).count({ where: { department_id: faculty.department_id } });
        const deptSections = await database_1.AppDataSource.getRepository(Section_1.Section).count({ where: { department_id: faculty.department_id } });
        const deptSubjects = await database_1.AppDataSource.getRepository(Subject_1.Subject).count({ where: { department_id: faculty.department_id } });
        const pendingCorrections = await database_1.AppDataSource.getRepository(AttendanceCorrectionRequest_1.AttendanceCorrectionRequest).count({
            where: { status: AttendanceCorrectionRequest_1.CorrectionStatus.PENDING },
        });
        res.json({
            departmentId: faculty.department_id, totalStudents: deptStudents,
            totalFaculty: deptFaculty, totalSections: deptSections,
            totalSubjects: deptSubjects, pendingCorrections,
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.get('/dashboard/faculty', auth_1.authenticate, (0, auth_1.authorize)('FACULTY', 'HOD'), async (req, res) => {
    try {
        const facultyRepo = database_1.AppDataSource.getRepository(Faculty_1.Faculty);
        const faculty = await facultyRepo.findOne({ where: { user_id: req.user.id } });
        if (!faculty) {
            res.status(404).json({ error: 'Profile not found.' });
            return;
        }
        const assignments = await database_1.AppDataSource.getRepository(FacultySubject_1.FacultySubject).find({
            where: { faculty_id: faculty.id },
            relations: ['subject', 'section'],
        });
        const activeSessions = await database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession).find({
            where: { faculty_id: faculty.id, status: 'ACTIVE' },
            relations: ['subject', 'section', 'classroom'],
        });
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todaySessions = await database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession)
            .createQueryBuilder('s')
            .where('s.faculty_id = :fid', { fid: faculty.id })
            .andWhere('s.start_time >= :today', { today })
            .leftJoinAndSelect('s.subject', 'subject')
            .leftJoinAndSelect('s.section', 'section')
            .leftJoinAndSelect('s.classroom', 'classroom')
            .orderBy('s.start_time', 'DESC')
            .getMany();
        res.json({ faculty, assignments, activeSessions, todaySessions });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
router.get('/dashboard/student', auth_1.authenticate, (0, auth_1.authorize)('STUDENT'), async (req, res) => {
    try {
        const studentRepo = database_1.AppDataSource.getRepository(Student_1.Student);
        const student = await studentRepo.findOne({
            where: { user_id: req.user.id },
            relations: ['department', 'section'],
        });
        if (!student) {
            res.status(404).json({ error: 'Profile not found.' });
            return;
        }
        // Get all attendance records for this student
        const records = await database_1.AppDataSource.getRepository(AttendanceRecord_1.AttendanceRecord).find({
            where: { student_id: student.id },
            relations: ['session', 'session.subject'],
        });
        // Calculate subject-wise attendance
        const subjectMap = new Map();
        for (const r of records) {
            if (!r.session?.subject)
                continue;
            const key = r.session.subject.id;
            if (!subjectMap.has(key)) {
                subjectMap.set(key, {
                    subjectName: r.session.subject.subject_name,
                    subjectCode: r.session.subject.subject_code,
                    total: 0,
                    present: 0,
                });
            }
            const entry = subjectMap.get(key);
            entry.total++;
            if (r.status === 'PRESENT' || r.status === 'LATE') {
                entry.present++;
            }
        }
        // Also count sessions where student was absent (no record)
        const allSessions = await database_1.AppDataSource.getRepository(AttendanceSession_1.AttendanceSession)
            .createQueryBuilder('s')
            .where('s.section_id = :sectionId', { sectionId: student.section_id })
            .andWhere('s.status IN (:...statuses)', { statuses: ['CLOSED', 'EXPIRED'] })
            .leftJoinAndSelect('s.subject', 'subject')
            .getMany();
        for (const s of allSessions) {
            if (!s.subject)
                continue;
            const key = s.subject.id;
            if (!subjectMap.has(key)) {
                subjectMap.set(key, {
                    subjectName: s.subject.subject_name,
                    subjectCode: s.subject.subject_code,
                    total: 0,
                    present: 0,
                });
            }
            const entry = subjectMap.get(key);
            const hasRecord = records.some(r => r.session_id === s.id);
            if (!hasRecord) {
                entry.total++;
            }
        }
        const subjectAttendance = Array.from(subjectMap.values()).map(s => ({
            ...s,
            percentage: s.total > 0 ? Math.round((s.present / s.total) * 100) : 0,
        }));
        const totalClasses = subjectAttendance.reduce((sum, s) => sum + s.total, 0);
        const totalPresent = subjectAttendance.reduce((sum, s) => sum + s.present, 0);
        const overallPercentage = totalClasses > 0 ? Math.round((totalPresent / totalClasses) * 100) : 0;
        res.json({
            student,
            subjectAttendance,
            overallPercentage,
            totalClasses,
            totalPresent,
            recentRecords: records.slice(0, 20),
        });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=crud.js.map