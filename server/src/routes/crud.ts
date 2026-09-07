import { Router, Response } from 'express';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { AppDataSource } from '../config/database';
import { Department } from '../models/Department';
import { Section } from '../models/Section';
import { Subject } from '../models/Subject';
import { Classroom } from '../models/Classroom';
import { FacultySubject } from '../models/FacultySubject';
import { SystemConfig } from '../models/SystemConfig';
import { AuditLog } from '../models/AuditLog';
import { AttendanceCorrectionRequest, CorrectionStatus } from '../models/AttendanceCorrectionRequest';
import { AttendanceRecord, AttendanceStatus } from '../models/AttendanceRecord';
import { Student } from '../models/Student';
import { Faculty } from '../models/Faculty';
import { User } from '../models/User';
import { AttendanceSession } from '../models/AttendanceSession';
import { ClassSchedule, DayOfWeek } from '../models/ClassSchedule';
import { createAuditLog } from '../utils/audit';

const router = Router();

// ===== DEPARTMENTS =====
router.get('/departments', authenticate, async (_req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Department);
    const departments = await repo.find({ relations: ['hod'], order: { name: 'ASC' } });
    res.json(departments);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.post('/departments', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { name, code, status, hod_id } = req.body;
    if (!name || !code) { res.status(400).json({ error: 'Department name and code are required.' }); return; }
    
    const repo = AppDataSource.getRepository(Department);
    const existing = await repo.createQueryBuilder('d')
      .where('LOWER(d.name) = LOWER(:name) OR LOWER(d.code) = LOWER(:code)', { 
        name: name.trim(), 
        code: code.trim() 
      })
      .getOne();
    if (existing) {
      res.status(409).json({ error: 'A department with this name or code already exists.' });
      return;
    }

    const dept = repo.create({ 
      name: name.trim(), 
      code: code.trim().toUpperCase(),
      status: status || 'ACTIVE',
      hod_id: hod_id || null
    });
    await repo.save(dept);
    
    await createAuditLog({ 
      userId: req.user!.id, 
      action: 'DEPARTMENT_CREATED', 
      entityType: 'department', 
      entityId: dept.id, 
      ipAddress: req.ip,
      details: { name: dept.name, code: dept.code } 
    });
    res.status(201).json(dept);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.put('/departments/:id', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Department);
    const dept = await repo.findOne({ where: { id: req.params.id as string } });
    if (!dept) { res.status(404).json({ error: 'Department not found.' }); return; }
    
    const { name, code, hod_id, status } = req.body;
    
    if (name || code) {
      const existing = await repo.createQueryBuilder('d')
        .where('(LOWER(d.name) = LOWER(:name) OR LOWER(d.code) = LOWER(:code))', { 
          name: (name || dept.name).trim(), 
          code: (code || dept.code).trim() 
        })
        .andWhere('d.id != :id', { id: dept.id })
        .getOne();
      if (existing) {
        res.status(409).json({ error: 'Another department with this name or code already exists.' });
        return;
      }
    }

    if (name) dept.name = name.trim();
    if (code) dept.code = code.trim().toUpperCase();
    if (status) dept.status = status;
    if (hod_id !== undefined) dept.hod_id = hod_id || null;

    await repo.save(dept);
    
    await createAuditLog({ 
      userId: req.user!.id, 
      action: 'DEPARTMENT_UPDATED', 
      entityType: 'department', 
      entityId: dept.id, 
      ipAddress: req.ip,
      details: { name: dept.name, code: dept.code, status: dept.status } 
    });
    
    res.json(dept);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.delete('/departments/:id', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Department);
    const dept = await repo.findOne({ where: { id: req.params.id as string } });
    if (!dept) { res.status(404).json({ error: 'Department not found.' }); return; }
    
    dept.status = 'INACTIVE';
    await repo.save(dept);

    await createAuditLog({ 
      userId: req.user!.id, 
      action: 'DEPARTMENT_DEACTIVATED', 
      entityType: 'department', 
      entityId: dept.id, 
      ipAddress: req.ip 
    });
    res.json({ message: 'Department deactivated successfully.' });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

// ===== SECTIONS =====
router.get('/sections', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { departmentId, year, semester } = req.query;
    const repo = AppDataSource.getRepository(Section);
    let query = repo.createQueryBuilder('section')
      .leftJoinAndSelect('section.department', 'department');
    if (departmentId) query = query.andWhere('section.department_id = :departmentId', { departmentId });
    if (year) query = query.andWhere('section.year = :year', { year: parseInt(year as string) });
    if (semester) query = query.andWhere('section.semester = :semester', { semester: parseInt(semester as string) });
    const sections = await query.orderBy('section.year', 'ASC').addOrderBy('section.section_name', 'ASC').getMany();
    res.json(sections);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.post('/sections', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { departmentId, year, semester, sectionName, status } = req.body;
    if (!departmentId || !year || !sectionName) { 
      res.status(400).json({ error: 'Department, Year, and Section Name are required.' }); 
      return; 
    }
    
    const repo = AppDataSource.getRepository(Section);
    const existing = await repo.createQueryBuilder('s')
      .where('s.department_id = :deptId AND s.year = :yr AND LOWER(s.section_name) = LOWER(:sname)', {
        deptId: departmentId,
        yr: parseInt(year),
        sname: sectionName.trim()
      })
      .getOne();
    if (existing) {
      res.status(409).json({ error: `Section '${sectionName}' for Year ${year} in this department already exists.` });
      return;
    }

    const section = repo.create({ 
      department_id: departmentId, 
      year: parseInt(year), 
      semester: semester ? parseInt(semester) : 1,
      section_name: sectionName.trim().toUpperCase(),
      status: status || 'ACTIVE'
    });
    await repo.save(section);
    
    await createAuditLog({ 
      userId: req.user!.id, 
      action: 'SECTION_CREATED', 
      entityType: 'section', 
      entityId: section.id, 
      ipAddress: req.ip 
    });
    res.status(201).json(section);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.put('/sections/:id', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Section);
    const section = await repo.findOne({ where: { id: req.params.id as string } });
    if (!section) { res.status(404).json({ error: 'Section not found.' }); return; }
    
    const { departmentId, year, semester, sectionName, status } = req.body;
    const targetDept = departmentId || section.department_id;
    const targetYear = year !== undefined ? parseInt(year) : section.year;
    const targetName = (sectionName || section.section_name).trim();

    const existing = await repo.createQueryBuilder('s')
      .where('s.department_id = :deptId AND s.year = :yr AND LOWER(s.section_name) = LOWER(:sname)', {
        deptId: targetDept,
        yr: targetYear,
        sname: targetName
      })
      .andWhere('s.id != :id', { id: section.id })
      .getOne();
    if (existing) {
      res.status(409).json({ error: `Section '${targetName}' for Year ${targetYear} already exists in this department.` });
      return;
    }

    if (departmentId) section.department_id = departmentId;
    if (year) section.year = parseInt(year);
    if (semester) section.semester = parseInt(semester);
    if (sectionName) section.section_name = sectionName.trim().toUpperCase();
    if (status) section.status = status;

    await repo.save(section);
    res.json(section);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.delete('/sections/:id', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Section);
    const section = await repo.findOne({ where: { id: req.params.id as string } });
    if (!section) { res.status(404).json({ error: 'Section not found.' }); return; }
    
    section.status = 'INACTIVE';
    await repo.save(section);
    res.json({ message: 'Section deactivated successfully.' });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

// ===== SUBJECTS =====
router.get('/subjects', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { departmentId, semester } = req.query;
    const repo = AppDataSource.getRepository(Subject);
    let query = repo.createQueryBuilder('subject')
      .leftJoinAndSelect('subject.department', 'department');
    if (departmentId) query = query.andWhere('subject.department_id = :departmentId', { departmentId });
    if (semester) query = query.andWhere('subject.semester = :semester', { semester: parseInt(semester as string) });
    const subjects = await query.orderBy('subject.subject_code', 'ASC').getMany();
    res.json(subjects);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.post('/subjects', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { subjectCode, subjectName, departmentId, semester, credits, status } = req.body;
    if (!subjectCode || !subjectName || !departmentId || !semester) { 
      res.status(400).json({ error: 'Subject Code, Name, Department, and Semester are required.' }); 
      return; 
    }
    
    const repo = AppDataSource.getRepository(Subject);
    const existing = await repo.findOne({ where: { subject_code: subjectCode.trim().toUpperCase() } });
    if (existing) {
      res.status(409).json({ error: `Subject code '${subjectCode}' already exists.` });
      return;
    }

    const subject = repo.create({ 
      subject_code: subjectCode.trim().toUpperCase(), 
      subject_name: subjectName.trim(), 
      department_id: departmentId, 
      semester: parseInt(semester), 
      credits: credits ? parseInt(credits) : 3,
      status: status || 'ACTIVE'
    });
    await repo.save(subject);
    
    await createAuditLog({ 
      userId: req.user!.id, 
      action: 'SUBJECT_CREATED', 
      entityType: 'subject', 
      entityId: subject.id, 
      ipAddress: req.ip 
    });
    res.status(201).json(subject);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.put('/subjects/:id', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Subject);
    const subject = await repo.findOne({ where: { id: req.params.id as string } });
    if (!subject) { res.status(404).json({ error: 'Subject not found.' }); return; }
    
    const { subjectCode, subjectName, departmentId, semester, credits, status } = req.body;
    
    if (subjectCode && subjectCode.trim().toUpperCase() !== subject.subject_code) {
      const existing = await repo.createQueryBuilder('sub')
        .where('sub.subject_code = :code', { code: subjectCode.trim().toUpperCase() })
        .andWhere('sub.id != :id', { id: subject.id })
        .getOne();
      if (existing) {
        res.status(409).json({ error: `Subject code '${subjectCode}' is already used by another subject.` });
        return;
      }
      subject.subject_code = subjectCode.trim().toUpperCase();
    }

    if (subjectName) subject.subject_name = subjectName.trim();
    if (departmentId) subject.department_id = departmentId;
    if (semester) subject.semester = parseInt(semester);
    if (credits) subject.credits = parseInt(credits);
    if (status) subject.status = status;

    await repo.save(subject);
    res.json(subject);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.delete('/subjects/:id', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Subject);
    const subject = await repo.findOne({ where: { id: req.params.id as string } });
    if (!subject) { res.status(404).json({ error: 'Subject not found.' }); return; }
    
    subject.status = 'INACTIVE';
    await repo.save(subject);
    res.json({ message: 'Subject deactivated successfully.' });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

// ===== CLASSROOMS =====
router.get('/classrooms', authenticate, async (_req: AuthRequest, res: Response) => {
  try {
    const classrooms = await AppDataSource.getRepository(Classroom).find({ order: { classroom_name: 'ASC' } });
    res.json(classrooms);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.post('/classrooms', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { classroomName, building, floor, latitude, longitude, allowedRadius, status } = req.body;
    if (!classroomName || !building || latitude === undefined || longitude === undefined) {
      res.status(400).json({ error: 'Classroom Name, Building, Latitude, and Longitude are required.' }); 
      return;
    }
    
    const repo = AppDataSource.getRepository(Classroom);
    const existing = await repo.findOne({ where: { classroom_name: classroomName.trim() } });
    if (existing) {
      res.status(409).json({ error: `Classroom '${classroomName}' already exists.` });
      return;
    }

    const classroom = repo.create({
      classroom_name: classroomName.trim(), 
      building: building.trim(), 
      floor: floor ? floor.trim() : null,
      latitude: parseFloat(latitude), 
      longitude: parseFloat(longitude), 
      allowed_radius: allowedRadius ? parseInt(allowedRadius) : 50,
      status: status || 'ACTIVE',
    });
    await repo.save(classroom);
    
    await createAuditLog({ 
      userId: req.user!.id, 
      action: 'CLASSROOM_CREATED', 
      entityType: 'classroom', 
      entityId: classroom.id, 
      ipAddress: req.ip 
    });
    res.status(201).json(classroom);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.put('/classrooms/:id', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Classroom);
    const classroom = await repo.findOne({ where: { id: req.params.id as string } });
    if (!classroom) { res.status(404).json({ error: 'Classroom not found.' }); return; }
    
    const { classroomName, building, floor, latitude, longitude, allowedRadius, status } = req.body;
    
    if (classroomName && classroomName.trim() !== classroom.classroom_name) {
      const existing = await repo.createQueryBuilder('c')
        .where('LOWER(c.classroom_name) = LOWER(:name)', { name: classroomName.trim() })
        .andWhere('c.id != :id', { id: classroom.id })
        .getOne();
      if (existing) {
        res.status(409).json({ error: `Classroom '${classroomName}' already exists.` });
        return;
      }
      classroom.classroom_name = classroomName.trim();
    }

    if (building) classroom.building = building.trim();
    if (floor !== undefined) classroom.floor = floor ? floor.trim() : null;
    if (latitude !== undefined) classroom.latitude = parseFloat(latitude);
    if (longitude !== undefined) classroom.longitude = parseFloat(longitude);
    if (allowedRadius !== undefined) classroom.allowed_radius = parseInt(allowedRadius);
    if (status) classroom.status = status;

    await repo.save(classroom);
    res.json(classroom);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.delete('/classrooms/:id', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Classroom);
    const classroom = await repo.findOne({ where: { id: req.params.id as string } });
    if (!classroom) { res.status(404).json({ error: 'Classroom not found.' }); return; }
    
    classroom.status = 'INACTIVE';
    await repo.save(classroom);
    res.json({ message: 'Classroom deactivated successfully.' });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

// ===== FACULTY SUBJECT ASSIGNMENTS =====
router.get('/faculty-subjects', authenticate, authorize('ADMIN', 'HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const { facultyId, subjectId, sectionId } = req.query;
    const repo = AppDataSource.getRepository(FacultySubject);
    let query = repo.createQueryBuilder('fs')
      .leftJoinAndSelect('fs.faculty', 'faculty')
      .leftJoinAndSelect('fs.subject', 'subject')
      .leftJoinAndSelect('fs.section', 'section')
      .leftJoinAndSelect('section.department', 'department');
    if (facultyId) query = query.andWhere('fs.faculty_id = :facultyId', { facultyId });
    if (subjectId) query = query.andWhere('fs.subject_id = :subjectId', { subjectId });
    if (sectionId) query = query.andWhere('fs.section_id = :sectionId', { sectionId });
    const assignments = await query.getMany();
    res.json(assignments);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.post('/faculty-subjects', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { facultyId, subjectId, sectionId } = req.body;
    if (!facultyId || !subjectId || !sectionId) { res.status(400).json({ error: 'Faculty, Subject, and Section are required.' }); return; }
    const repo = AppDataSource.getRepository(FacultySubject);
    const existing = await repo.findOne({ where: { faculty_id: facultyId, subject_id: subjectId, section_id: sectionId } });
    if (existing) { res.status(409).json({ error: 'This faculty assignment already exists.' }); return; }
    const fs = repo.create({ faculty_id: facultyId, subject_id: subjectId, section_id: sectionId });
    await repo.save(fs);
    res.status(201).json(fs);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.delete('/faculty-subjects/:id', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    await AppDataSource.getRepository(FacultySubject).delete(req.params.id as string);
    res.json({ message: 'Assignment removed successfully.' });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

// ===== CORRECTIONS =====
router.get('/corrections', authenticate, authorize('ADMIN', 'HOD', 'FACULTY'), async (req: AuthRequest, res: Response) => {
  try {
    const { status } = req.query;
    const repo = AppDataSource.getRepository(AttendanceCorrectionRequest);
    let query = repo.createQueryBuilder('cr')
      .leftJoinAndSelect('cr.session', 'session')
      .leftJoinAndSelect('cr.student', 'student')
      .leftJoinAndSelect('cr.requester', 'requester')
      .leftJoinAndSelect('cr.reviewer', 'reviewer')
      .leftJoinAndSelect('session.subject', 'subject')
      .leftJoinAndSelect('session.section', 'section');
    if (status) query = query.andWhere('cr.status = :status', { status });
    const corrections = await query.orderBy('cr.created_at', 'DESC').getMany();
    res.json(corrections);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.post('/corrections', authenticate, authorize('FACULTY', 'HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const { sessionId, studentId, reason, requestedStatus, attendanceRecordId } = req.body;
    if (!sessionId || !studentId || !reason || !requestedStatus) {
      res.status(400).json({ error: 'Session, Student, Reason, and Requested Status are required.' }); return;
    }
    const repo = AppDataSource.getRepository(AttendanceCorrectionRequest);
    const correction = repo.create({
      session_id: sessionId,
      student_id: studentId,
      attendance_record_id: attendanceRecordId || null,
      requested_by: req.user!.id,
      reason,
      requested_status: requestedStatus,
      status: CorrectionStatus.PENDING,
    });
    await repo.save(correction);
    await createAuditLog({
      userId: req.user!.id, action: 'CORRECTION_REQUESTED', entityType: 'correction',
      entityId: correction.id, ipAddress: req.ip,
      details: { sessionId, studentId, requestedStatus },
    });
    res.status(201).json(correction);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.put('/corrections/:id/approve', authenticate, authorize('ADMIN', 'HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(AttendanceCorrectionRequest);
    const correction = await repo.findOne({ where: { id: req.params.id as string } });
    if (!correction) { res.status(404).json({ error: 'Correction request not found.' }); return; }
    
    correction.status = CorrectionStatus.APPROVED;
    correction.reviewed_by = req.user!.id;
    correction.reviewed_at = new Date();
    correction.review_notes = req.body.notes || 'Approved by administrator';
    await repo.save(correction);

    const recordRepo = AppDataSource.getRepository(AttendanceRecord);
    if (correction.attendance_record_id) {
      await recordRepo.update(correction.attendance_record_id, {
        status: correction.requested_status as AttendanceStatus,
      });
    } else {
      // Find or create record
      let rec = await recordRepo.findOne({
        where: { session_id: correction.session_id, student_id: correction.student_id }
      });
      if (rec) {
        rec.status = correction.requested_status as AttendanceStatus;
        await recordRepo.save(rec);
      } else {
        rec = recordRepo.create({
          session_id: correction.session_id,
          student_id: correction.student_id,
          status: correction.requested_status as AttendanceStatus,
          verification_status: 'MANUAL_OVERRIDE',
          marked_at: new Date()
        });
        await recordRepo.save(rec);
      }
    }

    await createAuditLog({
      userId: req.user!.id, action: 'CORRECTION_APPROVED', entityType: 'correction',
      entityId: correction.id, ipAddress: req.ip,
    });
    res.json({ correction, message: 'Correction approved successfully.' });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.put('/corrections/:id/reject', authenticate, authorize('ADMIN', 'HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(AttendanceCorrectionRequest);
    const correction = await repo.findOne({ where: { id: req.params.id as string } });
    if (!correction) { res.status(404).json({ error: 'Correction request not found.' }); return; }
    
    correction.status = CorrectionStatus.REJECTED;
    correction.reviewed_by = req.user!.id;
    correction.reviewed_at = new Date();
    correction.review_notes = req.body.notes || 'Rejected';
    await repo.save(correction);
    
    await createAuditLog({
      userId: req.user!.id, action: 'CORRECTION_REJECTED', entityType: 'correction',
      entityId: correction.id, ipAddress: req.ip,
    });
    res.json({ correction, message: 'Correction rejected.' });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

// ===== AUDIT LOGS =====
router.get('/audit-logs', authenticate, authorize('ADMIN', 'HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const { page = '1', limit = '50', action, entityType, userId } = req.query;
    const repo = AppDataSource.getRepository(AuditLog);
    let query = repo.createQueryBuilder('log')
      .leftJoinAndSelect('log.user', 'user');
    if (action) query = query.andWhere('log.action = :action', { action });
    if (entityType) query = query.andWhere('log.entity_type = :entityType', { entityType });
    if (userId) query = query.andWhere('log.user_id = :userId', { userId });

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const [logs, total] = await query
      .orderBy('log.created_at', 'DESC')
      .skip((pageNum - 1) * limitNum)
      .take(limitNum)
      .getManyAndCount();

    res.json({ logs, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

// ===== SYSTEM CONFIG =====
router.get('/config', authenticate, authorize('ADMIN'), async (_req: AuthRequest, res: Response) => {
  try {
    const configs = await AppDataSource.getRepository(SystemConfig).find();
    res.json(configs);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.put('/config', authenticate, authorize('ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { configs } = req.body;
    const repo = AppDataSource.getRepository(SystemConfig);
    for (const cfg of configs) {
      const existing = await repo.findOne({ where: { key: cfg.key } });
      if (existing) {
        existing.value = cfg.value;
        existing.updated_by = req.user!.id;
        await repo.save(existing);
      } else {
        const newCfg = repo.create({ key: cfg.key, value: cfg.value, updated_by: req.user!.id, description: cfg.description || '' });
        await repo.save(newCfg);
      }
    }
    await createAuditLog({
      userId: req.user!.id, action: 'SETTINGS_CHANGED', entityType: 'system_config',
      ipAddress: req.ip, details: { configs },
    });
    res.json({ message: 'Configuration updated.' });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

// ===== DASHBOARD STATS =====
router.get('/dashboard/admin', authenticate, authorize('ADMIN'), async (_req: AuthRequest, res: Response) => {
  try {
    const totalStudents = await AppDataSource.getRepository(Student).count();
    const totalFaculty = await AppDataSource.getRepository(Faculty).count();
    const totalDepartments = await AppDataSource.getRepository(Department).count();
    const activeSessions = await AppDataSource.getRepository(AttendanceSession).count({ where: { status: 'ACTIVE' as any } });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todaySessions = await AppDataSource.getRepository(AttendanceSession)
      .createQueryBuilder('s')
      .where('s.start_time >= :today', { today })
      .getCount();

    const todayRecords = await AppDataSource.getRepository(AttendanceRecord)
      .createQueryBuilder('r')
      .where('r.marked_at >= :today', { today })
      .andWhere('r.status IN (:...statuses)', { statuses: ['PRESENT', 'LATE'] })
      .getCount();

    const recentLogs = await AppDataSource.getRepository(AuditLog).find({
      relations: ['user'],
      order: { created_at: 'DESC' },
      take: 10,
    });

    res.json({
      totalStudents, totalFaculty, totalDepartments, activeSessions,
      todaySessions, todayRecords, recentLogs,
    });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.get('/dashboard/hod', authenticate, authorize('HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const facultyRepo = AppDataSource.getRepository(Faculty);
    const faculty = await facultyRepo.findOne({ where: { user_id: req.user!.id } });
    if (!faculty) { res.status(404).json({ error: 'Profile not found.' }); return; }

    const deptStudents = await AppDataSource.getRepository(Student).count({ where: { department_id: faculty.department_id } });
    const deptFaculty = await AppDataSource.getRepository(Faculty).count({ where: { department_id: faculty.department_id } });
    const deptSections = await AppDataSource.getRepository(Section).count({ where: { department_id: faculty.department_id } });
    const deptSubjects = await AppDataSource.getRepository(Subject).count({ where: { department_id: faculty.department_id } });

    const pendingCorrections = await AppDataSource.getRepository(AttendanceCorrectionRequest).count({
      where: { status: CorrectionStatus.PENDING },
    });

    res.json({
      departmentId: faculty.department_id, totalStudents: deptStudents,
      totalFaculty: deptFaculty, totalSections: deptSections,
      totalSubjects: deptSubjects, pendingCorrections,
    });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.get('/dashboard/faculty', authenticate, authorize('FACULTY', 'HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const facultyRepo = AppDataSource.getRepository(Faculty);
    const faculty = await facultyRepo.findOne({ where: { user_id: req.user!.id } });
    if (!faculty) { res.status(404).json({ error: 'Profile not found.' }); return; }

    const assignments = await AppDataSource.getRepository(FacultySubject).find({
      where: { faculty_id: faculty.id },
      relations: ['subject', 'section', 'section.department'],
    });

    const studentRepo = AppDataSource.getRepository(Student);
    const assignmentsWithCount = await Promise.all(
      assignments.map(async (a) => {
        const enrolledCount = await studentRepo.count({
          where: { section_id: a.section_id, status: 'ACTIVE' as any },
        });
        return {
          ...a,
          enrolledCount,
        };
      })
    );

    const activeSessions = await AppDataSource.getRepository(AttendanceSession).find({
      where: { faculty_id: faculty.id, status: 'ACTIVE' as any },
      relations: ['subject', 'section', 'classroom'],
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todaySessions = await AppDataSource.getRepository(AttendanceSession)
      .createQueryBuilder('s')
      .where('s.faculty_id = :fid', { fid: faculty.id })
      .andWhere('s.start_time >= :today', { today })
      .leftJoinAndSelect('s.subject', 'subject')
      .leftJoinAndSelect('s.section', 'section')
      .leftJoinAndSelect('s.classroom', 'classroom')
      .orderBy('s.start_time', 'DESC')
      .getMany();

    // Today's scheduled classes
    const dayMap = [
      DayOfWeek.SUNDAY,
      DayOfWeek.MONDAY,
      DayOfWeek.TUESDAY,
      DayOfWeek.WEDNESDAY,
      DayOfWeek.THURSDAY,
      DayOfWeek.FRIDAY,
      DayOfWeek.SATURDAY,
    ];
    const currentDay = dayMap[new Date().getDay()];

    const scheduleRepo = AppDataSource.getRepository(ClassSchedule);
    let schedules = await scheduleRepo.find({
      where: {
        faculty_id: faculty.id,
        day_of_week: currentDay,
      },
      relations: ['subject', 'subject.department', 'section', 'section.department', 'classroom'],
      order: { period: 'ASC' },
    });

    // Fallback if no classes today (e.g. weekend): show Monday schedule for testing
    if (schedules.length === 0) {
      schedules = await scheduleRepo.find({
        where: {
          faculty_id: faculty.id,
          day_of_week: DayOfWeek.MONDAY,
        },
        relations: ['subject', 'subject.department', 'section', 'section.department', 'classroom'],
        order: { period: 'ASC' },
      });
    }

    const todaysSchedule = await Promise.all(
      schedules.map(async (slot) => {
        const enrolledCount = await studentRepo.count({
          where: { section_id: slot.section_id, status: 'ACTIVE' as any },
        });

        const active = activeSessions.find(
          (s) => s.subject_id === slot.subject_id && s.section_id === slot.section_id
        );

        const completed = todaySessions.find(
          (s) => s.subject_id === slot.subject_id && s.section_id === slot.section_id && s.status !== 'ACTIVE'
        );

        return {
          ...slot,
          enrolledCount,
          hasActiveSession: !!active,
          activeSessionId: active?.id,
          completedToday: !!completed,
        };
      })
    );

    res.json({
      faculty,
      assignments: assignmentsWithCount,
      activeSessions,
      todaySessions,
      todaysSchedule,
    });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

router.get('/dashboard/student', authenticate, authorize('STUDENT'), async (req: AuthRequest, res: Response) => {
  try {
    const studentRepo = AppDataSource.getRepository(Student);
    const student = await studentRepo.findOne({
      where: { user_id: req.user!.id },
      relations: ['department', 'section', 'user'],
    });
    if (!student) { res.status(404).json({ error: 'Profile not found.' }); return; }

    const sanitizedStudent = {
      ...student,
      user: student.user ? {
        id: student.user.id,
        username: student.user.username,
        role: student.user.role,
        email: student.user.email,
        status: student.user.status,
      } : null,
    };

    const records = await AppDataSource.getRepository(AttendanceRecord).find({
      where: { student_id: student.id },
      relations: ['session', 'session.subject'],
      order: { marked_at: 'DESC' }
    });

    const subjectMap = new Map<string, { subjectName: string; subjectCode: string; total: number; present: number }>();
    for (const r of records) {
      if (!r.session?.subject) continue;
      const key = r.session.subject.id;
      if (!subjectMap.has(key)) {
        subjectMap.set(key, {
          subjectName: r.session.subject.subject_name,
          subjectCode: r.session.subject.subject_code,
          total: 0,
          present: 0,
        });
      }
      const entry = subjectMap.get(key)!;
      entry.total++;
      if (r.status === 'PRESENT' || r.status === 'LATE') {
        entry.present++;
      }
    }

    const allSessions = await AppDataSource.getRepository(AttendanceSession)
      .createQueryBuilder('s')
      .where('s.section_id = :sectionId', { sectionId: student.section_id })
      .andWhere('s.status IN (:...statuses)', { statuses: ['CLOSED', 'EXPIRED'] })
      .leftJoinAndSelect('s.subject', 'subject')
      .getMany();

    for (const s of allSessions) {
      if (!s.subject) continue;
      const key = s.subject.id;
      if (!subjectMap.has(key)) {
        subjectMap.set(key, {
          subjectName: s.subject.subject_name,
          subjectCode: s.subject.subject_code,
          total: 0,
          present: 0,
        });
      }
      const entry = subjectMap.get(key)!;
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
      student: sanitizedStudent,
      subjectAttendance,
      overallPercentage,
      totalClasses,
      totalPresent,
      recentRecords: records.slice(0, 20),
    });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

// ===== REPORTS & CSV/EXCEL EXPORT =====
router.get('/reports/summary', authenticate, authorize('ADMIN', 'HOD', 'FACULTY'), async (req: AuthRequest, res: Response) => {
  try {
    const { departmentId, sectionId, subjectId, startDate, endDate } = req.query;
    
    let sessionQuery = AppDataSource.getRepository(AttendanceSession).createQueryBuilder('s')
      .leftJoinAndSelect('s.subject', 'subject')
      .leftJoinAndSelect('s.section', 'section')
      .leftJoinAndSelect('section.department', 'department')
      .leftJoinAndSelect('s.faculty', 'faculty')
      .leftJoinAndSelect('s.records', 'records');

    if (departmentId) sessionQuery = sessionQuery.andWhere('section.department_id = :departmentId', { departmentId });
    if (sectionId) sessionQuery = sessionQuery.andWhere('s.section_id = :sectionId', { sectionId });
    if (subjectId) sessionQuery = sessionQuery.andWhere('s.subject_id = :subjectId', { subjectId });
    if (startDate) sessionQuery = sessionQuery.andWhere('s.start_time >= :startDate', { startDate: new Date(startDate as string) });
    if (endDate) sessionQuery = sessionQuery.andWhere('s.start_time <= :endDate', { endDate: new Date(endDate as string) });

    const sessions = await sessionQuery.orderBy('s.start_time', 'DESC').getMany();

    // Student calculation
    let studentQuery = AppDataSource.getRepository(Student).createQueryBuilder('student')
      .leftJoinAndSelect('student.department', 'department')
      .leftJoinAndSelect('student.section', 'section');
    if (departmentId) studentQuery = studentQuery.andWhere('student.department_id = :departmentId', { departmentId });
    if (sectionId) studentQuery = studentQuery.andWhere('student.section_id = :sectionId', { sectionId });

    const students = await studentQuery.orderBy('student.name', 'ASC').getMany();

    const studentStats = students.map(student => {
      const relevantSessions = sessions.filter(s => s.section_id === student.section_id);
      const totalHeld = relevantSessions.length;
      let presentCount = 0;

      for (const s of relevantSessions) {
        const rec = s.records?.find(r => r.student_id === student.id);
        if (rec && (rec.status === 'PRESENT' || rec.status === 'LATE')) {
          presentCount++;
        }
      }

      const percentage = totalHeld > 0 ? Math.round((presentCount / totalHeld) * 100) : 0;
      return {
        id: student.id,
        rollNumber: student.student_roll_number,
        name: student.name,
        email: student.email,
        department: student.department?.name || 'N/A',
        section: student.section?.section_name || 'N/A',
        year: student.year,
        totalHeld,
        presentCount,
        absentCount: totalHeld - presentCount,
        percentage,
        isDefaulter: percentage < 75,
      };
    });

    const totalSessionsHeld = sessions.length;
    const defaultersCount = studentStats.filter(s => s.isDefaulter).length;
    const avgAttendance = studentStats.length > 0 
      ? Math.round(studentStats.reduce((sum, s) => sum + s.percentage, 0) / studentStats.length)
      : 0;

    res.json({
      summary: {
        totalSessionsHeld,
        totalStudents: studentStats.length,
        defaultersCount,
        avgAttendance,
      },
      students: studentStats,
      sessions: sessions.map(s => ({
        id: s.id,
        date: s.start_time,
        subject: s.subject?.subject_name,
        subjectCode: s.subject?.subject_code,
        section: s.section?.section_name,
        faculty: s.faculty?.name,
        status: s.status,
        recordsCount: s.records?.length || 0
      }))
    });
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

// CSV Export
router.get('/reports/export/csv', authenticate, authorize('ADMIN', 'HOD', 'FACULTY'), async (req: AuthRequest, res: Response) => {
  try {
    const { departmentId, sectionId, subjectId, startDate, endDate } = req.query;
    
    let sessionQuery = AppDataSource.getRepository(AttendanceSession).createQueryBuilder('s')
      .leftJoinAndSelect('s.subject', 'subject')
      .leftJoinAndSelect('s.section', 'section')
      .leftJoinAndSelect('section.department', 'department')
      .leftJoinAndSelect('s.records', 'records');

    if (departmentId) sessionQuery = sessionQuery.andWhere('section.department_id = :departmentId', { departmentId });
    if (sectionId) sessionQuery = sessionQuery.andWhere('s.section_id = :sectionId', { sectionId });
    if (subjectId) sessionQuery = sessionQuery.andWhere('s.subject_id = :subjectId', { subjectId });
    if (startDate) sessionQuery = sessionQuery.andWhere('s.start_time >= :startDate', { startDate: new Date(startDate as string) });
    if (endDate) sessionQuery = sessionQuery.andWhere('s.start_time <= :endDate', { endDate: new Date(endDate as string) });

    const sessions = await sessionQuery.getMany();

    let studentQuery = AppDataSource.getRepository(Student).createQueryBuilder('student')
      .leftJoinAndSelect('student.department', 'department')
      .leftJoinAndSelect('student.section', 'section');
    if (departmentId) studentQuery = studentQuery.andWhere('student.department_id = :departmentId', { departmentId });
    if (sectionId) studentQuery = studentQuery.andWhere('student.section_id = :sectionId', { sectionId });

    const students = await studentQuery.orderBy('student.student_roll_number', 'ASC').getMany();

    let csvContent = 'Roll Number,Student Name,Department,Section,Year,Total Classes,Present,Absent,Percentage,Status\n';

    for (const student of students) {
      const relevantSessions = sessions.filter(s => s.section_id === student.section_id);
      const totalHeld = relevantSessions.length;
      let presentCount = 0;

      for (const s of relevantSessions) {
        const rec = s.records?.find(r => r.student_id === student.id);
        if (rec && (rec.status === 'PRESENT' || rec.status === 'LATE')) {
          presentCount++;
        }
      }

      const percentage = totalHeld > 0 ? Math.round((presentCount / totalHeld) * 100) : 0;
      const statusStr = percentage >= 75 ? 'ELIGIBLE' : 'DEFAULTER (<75%)';
      csvContent += `"${student.student_roll_number}","${student.name}","${student.department?.name || ''}","${student.section?.section_name || ''}",${student.year},${totalHeld},${presentCount},${totalHeld - presentCount},${percentage}%,${statusStr}\n`;
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=attendance_report_${Date.now()}.csv`);
    res.send(csvContent);
  } catch (error: any) { res.status(500).json({ error: error.message }); }
});

export default router;

