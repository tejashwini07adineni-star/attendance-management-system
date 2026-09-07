import { Router, Response } from 'express';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { AppDataSource } from '../config/database';
import { Student, StudentStatus } from '../models/Student';
import { User, UserRole, UserStatus } from '../models/User';
import { Faculty } from '../models/Faculty';
import { FacultySubject } from '../models/FacultySubject';
import { ClassSchedule } from '../models/ClassSchedule';
import { hashPassword } from '../services/authService';
import { createAuditLog } from '../utils/audit';
import crypto from 'crypto';

const router = Router();

// Helper to get HOD department
async function getHodDepartmentId(userId: string): Promise<string | null> {
  const facultyRepo = AppDataSource.getRepository(Faculty);
  const hodProfile = await facultyRepo.findOne({ where: { user_id: userId } });
  return hodProfile?.department_id || null;
}

// GET /api/students — List students
router.get('/', authenticate, authorize('ADMIN', 'HOD', 'FACULTY'), async (req: AuthRequest, res: Response) => {
  try {
    const { departmentId, sectionId, year, semester, search, page = '1', limit = '50' } = req.query;
    const repo = AppDataSource.getRepository(Student);
    let query = repo.createQueryBuilder('student')
      .leftJoinAndSelect('student.department', 'department')
      .leftJoinAndSelect('student.section', 'section')
      .leftJoinAndSelect('student.user', 'user');

    let filterDeptId = departmentId;
    if (req.user!.role === 'HOD') {
      const hodDeptId = await getHodDepartmentId(req.user!.id);
      if (hodDeptId) filterDeptId = hodDeptId;
    }

    if (req.user!.role === 'FACULTY') {
      const facultyRepo = AppDataSource.getRepository(Faculty);
      const faculty = await facultyRepo.findOne({ where: { user_id: req.user!.id } });
      if (!faculty) { res.status(404).json({ error: 'Faculty profile not found.' }); return; }

      const fsRepo = AppDataSource.getRepository(FacultySubject);
      const schedRepo = AppDataSource.getRepository(ClassSchedule);

      const assigned = await fsRepo.find({ where: { faculty_id: faculty.id } });
      const scheduled = await schedRepo.find({ where: { faculty_id: faculty.id } });
      const allowedSectionIds = Array.from(new Set([
        ...assigned.map(a => a.section_id),
        ...scheduled.map(s => s.section_id),
      ]));

      if (sectionId) {
        if (!allowedSectionIds.includes(sectionId as string)) {
          res.status(403).json({ error: 'You are not authorized to view students from this section.' });
          return;
        }
      } else {
        if (allowedSectionIds.length === 0) {
          res.json({ students: [], total: 0, page: 1, totalPages: 0 });
          return;
        }
        query = query.andWhere('student.section_id IN (:...allowedSectionIds)', { allowedSectionIds });
      }
    }

    if (filterDeptId) query = query.andWhere('student.department_id = :filterDeptId', { filterDeptId });
    if (sectionId) query = query.andWhere('student.section_id = :sectionId', { sectionId });
    if (year) query = query.andWhere('student.year = :year', { year: parseInt(year as string) });
    if (semester) query = query.andWhere('student.semester = :semester', { semester: parseInt(semester as string) });
    if (search) {
      query = query.andWhere(
        '(student.name ILIKE :search OR student.student_roll_number ILIKE :search OR student.email ILIKE :search)',
        { search: `%${search}%` }
      );
    }

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    query = query.skip((pageNum - 1) * limitNum).take(limitNum).orderBy('student.name', 'ASC');

    const [students, total] = await query.getManyAndCount();

    // Never return password hash
    const sanitized = students.map(s => ({
      ...s,
      user: s.user ? { 
        id: s.user.id, 
        username: s.user.username, 
        role: s.user.role, 
        status: s.user.status,
        mobile_verified: s.user.mobile_verified
      } : null,
    }));

    res.json({ students: sanitized, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/students/:id
router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Student);
    const student = await repo.findOne({
      where: { id: req.params.id as string },
      relations: ['department', 'section', 'user'],
    });
    if (!student) { res.status(404).json({ error: 'Student not found.' }); return; }

    if (req.user!.role === 'HOD') {
      const hodDeptId = await getHodDepartmentId(req.user!.id);
      if (hodDeptId && student.department_id !== hodDeptId) {
        res.status(403).json({ error: 'Cannot access student from another department.' });
        return;
      }
    }

    const sanitized = {
      ...student,
      user: student.user ? {
        id: student.user.id,
        username: student.user.username,
        role: student.user.role,
        status: student.user.status,
        mobile_verified: student.user.mobile_verified
      } : null,
    };

    res.json(sanitized);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/students — Create student
router.post('/', authenticate, authorize('ADMIN', 'HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const { username, name, email, phone, studentRollNumber, departmentId, year, semester, sectionId } = req.body;
    const rollNo = (studentRollNumber || username || '').trim();
    const uname = (username || studentRollNumber || '').trim();

    if (!uname || !name || !rollNo || !departmentId || !year || !sectionId) {
      res.status(400).json({ error: 'Roll number, Name, Department, Year, and Section are required.' });
      return;
    }

    if (req.user!.role === 'HOD') {
      const hodDeptId = await getHodDepartmentId(req.user!.id);
      if (hodDeptId && departmentId !== hodDeptId) {
        res.status(403).json({ error: 'Cannot create student in another department.' });
        return;
      }
    }

    const userRepo = AppDataSource.getRepository(User);
    const studentRepo = AppDataSource.getRepository(Student);

    // Duplicate check on username / roll number
    const existingUser = await userRepo.findOne({ where: { username: uname } });
    if (existingUser) { res.status(409).json({ error: `Username/Roll Number '${uname}' already exists.` }); return; }

    const existingRoll = await studentRepo.findOne({ where: { student_roll_number: rollNo } });
    if (existingRoll) { res.status(409).json({ error: `Student with roll number '${rollNo}' already exists.` }); return; }

    const sanitizedEmail = email && email.trim() !== '' ? email.trim() : null;
    if (sanitizedEmail) {
      const existingEmail = await userRepo.findOne({ where: { email: sanitizedEmail } });
      if (existingEmail) { res.status(409).json({ error: `Email '${sanitizedEmail}' is already in use.` }); return; }
    }

    const dummyPassword = crypto.randomBytes(32).toString('hex');
    const passwordHash = await hashPassword(dummyPassword);
    
    const user = userRepo.create({
      username: uname,
      email: sanitizedEmail,
      password_hash: passwordHash,
      role: UserRole.STUDENT,
      status: UserStatus.AUTHORIZED,
      mobile_number: phone ? phone.trim() : null,
    });
    await userRepo.save(user);

    const student = studentRepo.create({
      user_id: user.id,
      student_roll_number: rollNo,
      name: name.trim(),
      email: sanitizedEmail,
      phone: phone ? phone.trim() : null,
      department_id: departmentId,
      year: parseInt(year),
      semester: semester ? parseInt(semester) : 1,
      section_id: sectionId,
      status: StudentStatus.ACTIVE,
    });
    await studentRepo.save(student);

    await createAuditLog({
      userId: req.user!.id,
      action: 'STUDENT_CREATED',
      entityType: 'student',
      entityId: student.id,
      ipAddress: req.ip,
      details: { name: student.name, rollNumber: student.student_roll_number },
    });

    res.status(201).json({ student, message: 'Student created and authorized successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/students/:id — Update student
router.put('/:id', authenticate, authorize('ADMIN', 'HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Student);
    const student = await repo.findOne({ where: { id: req.params.id as string } });
    if (!student) { res.status(404).json({ error: 'Student not found.' }); return; }

    const { name, email, phone, departmentId, year, semester, sectionId, status, studentRollNumber } = req.body;

    if (req.user!.role === 'HOD') {
      const hodDeptId = await getHodDepartmentId(req.user!.id);
      if (hodDeptId && student.department_id !== hodDeptId) {
        res.status(403).json({ error: 'Cannot update student from another department.' });
        return;
      }
      if (departmentId && hodDeptId && departmentId !== hodDeptId) {
        res.status(403).json({ error: 'Cannot move student to another department.' });
        return;
      }
    }

    const userRepo = AppDataSource.getRepository(User);
    
    // Duplicate check on roll number / username excluding current record ID
    const newRoll = (studentRollNumber || '').trim();
    if (newRoll && newRoll !== student.student_roll_number) {
      const existingRoll = await repo.createQueryBuilder('student')
        .where('student.student_roll_number = :roll', { roll: newRoll })
        .andWhere('student.id != :id', { id: student.id })
        .getOne();
      if (existingRoll) { res.status(409).json({ error: `Student roll number '${newRoll}' is already in use by another student.` }); return; }

      const existingUser = await userRepo.createQueryBuilder('user')
        .where('user.username = :username', { username: newRoll })
        .andWhere('user.id != :id', { id: student.user_id })
        .getOne();
      if (existingUser) { res.status(409).json({ error: `Username '${newRoll}' is already taken.` }); return; }

      student.student_roll_number = newRoll;
      await userRepo.update(student.user_id, { username: newRoll });
    }

    const sanitizedEmail = email !== undefined ? (email && email.trim() !== '' ? email.trim() : null) : undefined;
    if (sanitizedEmail) {
      const existingEmail = await userRepo.createQueryBuilder('user')
        .where('user.email = :email', { email: sanitizedEmail })
        .andWhere('user.id != :id', { id: student.user_id })
        .getOne();
      if (existingEmail) { res.status(409).json({ error: `Email '${sanitizedEmail}' is already in use by another account.` }); return; }
    }

    if (name) student.name = name.trim();
    if (sanitizedEmail !== undefined) {
      student.email = sanitizedEmail;
      await userRepo.update(student.user_id, { email: sanitizedEmail });
    }
    if (phone !== undefined) {
      student.phone = phone ? phone.trim() : null;
      await userRepo.update(student.user_id, { mobile_number: student.phone });
    }
    if (departmentId) student.department_id = departmentId;
    if (year) student.year = parseInt(year);
    if (semester) student.semester = parseInt(semester);
    if (sectionId) student.section_id = sectionId;
    if (status) {
      student.status = status;
      await userRepo.update(student.user_id, {
        status: status === 'ACTIVE' ? UserStatus.ACTIVE : UserStatus.INACTIVE
      });
    }

    await repo.save(student);

    await createAuditLog({
      userId: req.user!.id,
      action: 'STUDENT_UPDATED',
      entityType: 'student',
      entityId: student.id,
      ipAddress: req.ip,
      details: { rollNumber: student.student_roll_number, name: student.name, status: student.status },
    });

    res.json({ student, message: 'Student updated successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/students/:id
router.delete('/:id', authenticate, authorize('ADMIN', 'HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Student);
    const student = await repo.findOne({ where: { id: req.params.id as string } });
    if (!student) { res.status(404).json({ error: 'Student not found.' }); return; }

    if (req.user!.role === 'HOD') {
      const hodDeptId = await getHodDepartmentId(req.user!.id);
      if (hodDeptId && student.department_id !== hodDeptId) {
        res.status(403).json({ error: 'Cannot delete student from another department.' });
        return;
      }
    }

    // Soft delete / deactivate
    const userRepo = AppDataSource.getRepository(User);
    await userRepo.update(student.user_id, { status: UserStatus.INACTIVE });
    student.status = StudentStatus.INACTIVE;
    await repo.save(student);

    await createAuditLog({
      userId: req.user!.id,
      action: 'STUDENT_DEACTIVATED',
      entityType: 'student',
      entityId: student.id,
      ipAddress: req.ip,
    });

    res.json({ message: 'Student deactivated successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
