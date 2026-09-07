import { Router, Response } from 'express';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { AppDataSource } from '../config/database';
import { Faculty, FacultyStatus } from '../models/Faculty';
import { User, UserRole, UserStatus } from '../models/User';
import { FacultySubject } from '../models/FacultySubject';
import { Student, StudentStatus } from '../models/Student';
import { Section } from '../models/Section';
import { Subject } from '../models/Subject';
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

// GET /api/faculty
router.get('/', authenticate, authorize('ADMIN', 'HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const { departmentId, search } = req.query;
    const repo = AppDataSource.getRepository(Faculty);
    let query = repo.createQueryBuilder('faculty')
      .leftJoinAndSelect('faculty.department', 'department')
      .leftJoinAndSelect('faculty.user', 'user');

    let filterDeptId = departmentId;
    if (req.user!.role === 'HOD') {
      const hodDeptId = await getHodDepartmentId(req.user!.id);
      if (hodDeptId) filterDeptId = hodDeptId;
    }

    if (filterDeptId) query = query.andWhere('faculty.department_id = :filterDeptId', { filterDeptId });
    if (search) {
      query = query.andWhere(
        '(faculty.name ILIKE :search OR faculty.employee_id ILIKE :search OR faculty.email ILIKE :search)',
        { search: `%${search}%` }
      );
    }

    const faculty = await query.orderBy('faculty.name', 'ASC').getMany();

    const sanitized = faculty.map(f => ({
      ...f,
      user: f.user ? { 
        id: f.user.id, 
        username: f.user.username, 
        role: f.user.role, 
        status: f.user.status,
        mobile_verified: f.user.mobile_verified
      } : null,
    }));

    res.json(sanitized);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/faculty/:id
router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Faculty);
    const faculty = await repo.findOne({
      where: { id: req.params.id as string },
      relations: ['department', 'user'],
    });
    if (!faculty) { res.status(404).json({ error: 'Faculty not found.' }); return; }

    if (req.user!.role === 'HOD') {
      const hodDeptId = await getHodDepartmentId(req.user!.id);
      if (hodDeptId && faculty.department_id !== hodDeptId) {
        res.status(403).json({ error: 'Cannot access faculty from another department.' });
        return;
      }
    }

    const sanitized = {
      ...faculty,
      user: faculty.user ? {
        id: faculty.user.id,
        username: faculty.user.username,
        role: faculty.user.role,
        status: faculty.user.status,
        mobile_verified: faculty.user.mobile_verified
      } : null,
    };

    res.json(sanitized);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/faculty
router.post('/', authenticate, authorize('ADMIN', 'HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const { username, name, email, phone, employeeId, departmentId, designation, role } = req.body;
    const empId = (employeeId || username || '').trim();
    const uname = (username || employeeId || '').trim();

    if (!uname || !name || !empId || !departmentId) {
      res.status(400).json({ error: 'Employee ID, Name, and Department are required.' });
      return;
    }

    if (req.user!.role === 'HOD') {
      const hodDeptId = await getHodDepartmentId(req.user!.id);
      if (hodDeptId && departmentId !== hodDeptId) {
        res.status(403).json({ error: 'Cannot create faculty in another department.' });
        return;
      }
      if (role === 'HOD') {
        res.status(403).json({ error: 'HODs cannot create other HODs.' });
        return;
      }
    }

    const userRepo = AppDataSource.getRepository(User);
    const facultyRepo = AppDataSource.getRepository(Faculty);

    const existingUser = await userRepo.findOne({ where: { username: uname } });
    if (existingUser) { res.status(409).json({ error: `Username '${uname}' already exists.` }); return; }

    const existingEmp = await facultyRepo.findOne({ where: { employee_id: empId } });
    if (existingEmp) { res.status(409).json({ error: `Faculty with Employee ID '${empId}' already exists.` }); return; }

    const sanitizedEmail = email && email.trim() !== '' ? email.trim() : null;
    if (sanitizedEmail) {
      const existingEmail = await userRepo.findOne({ where: { email: sanitizedEmail } });
      if (existingEmail) { res.status(409).json({ error: `Email '${sanitizedEmail}' is already in use.` }); return; }
    }

    const userRole = role === 'HOD' ? UserRole.HOD : UserRole.FACULTY;
    const dummyPassword = crypto.randomBytes(32).toString('hex');
    const passwordHash = await hashPassword(dummyPassword);

    const user = userRepo.create({
      username: uname,
      email: sanitizedEmail,
      password_hash: passwordHash,
      role: userRole,
      status: UserStatus.AUTHORIZED,
      mobile_number: phone ? phone.trim() : null,
    });
    await userRepo.save(user);

    const faculty = facultyRepo.create({
      user_id: user.id,
      employee_id: empId,
      name: name.trim(),
      email: sanitizedEmail,
      phone: phone ? phone.trim() : null,
      designation: designation ? designation.trim() : 'Assistant Professor',
      department_id: departmentId,
      status: FacultyStatus.ACTIVE,
    });
    await facultyRepo.save(faculty);

    await createAuditLog({
      userId: req.user!.id,
      action: 'FACULTY_CREATED',
      entityType: 'faculty',
      entityId: faculty.id,
      ipAddress: req.ip,
      details: { name: faculty.name, employeeId: faculty.employee_id },
    });

    res.status(201).json({ faculty, message: 'Faculty created and authorized successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/faculty/:id
router.put('/:id', authenticate, authorize('ADMIN', 'HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Faculty);
    const faculty = await repo.findOne({ where: { id: req.params.id as string } });
    if (!faculty) { res.status(404).json({ error: 'Faculty not found.' }); return; }

    const { name, email, phone, departmentId, designation, status, employeeId, role } = req.body;

    if (req.user!.role === 'HOD') {
      const hodDeptId = await getHodDepartmentId(req.user!.id);
      if (hodDeptId && faculty.department_id !== hodDeptId) {
        res.status(403).json({ error: 'Cannot update faculty from another department.' });
        return;
      }
      if (departmentId && hodDeptId && departmentId !== hodDeptId) {
        res.status(403).json({ error: 'Cannot move faculty to another department.' });
        return;
      }
    }

    const userRepo = AppDataSource.getRepository(User);

    const newEmpId = (employeeId || '').trim();
    if (newEmpId && newEmpId !== faculty.employee_id) {
      const existingEmp = await repo.createQueryBuilder('faculty')
        .where('faculty.employee_id = :empId', { empId: newEmpId })
        .andWhere('faculty.id != :id', { id: faculty.id })
        .getOne();
      if (existingEmp) { res.status(409).json({ error: `Employee ID '${newEmpId}' already exists for another faculty.` }); return; }

      const existingUser = await userRepo.createQueryBuilder('user')
        .where('user.username = :username', { username: newEmpId })
        .andWhere('user.id != :id', { id: faculty.user_id })
        .getOne();
      if (existingUser) { res.status(409).json({ error: `Username '${newEmpId}' already exists.` }); return; }

      faculty.employee_id = newEmpId;
      await userRepo.update(faculty.user_id, { username: newEmpId });
    }

    const sanitizedEmail = email !== undefined ? (email && email.trim() !== '' ? email.trim() : null) : undefined;
    if (sanitizedEmail) {
      const existingEmail = await userRepo.createQueryBuilder('user')
        .where('user.email = :email', { email: sanitizedEmail })
        .andWhere('user.id != :id', { id: faculty.user_id })
        .getOne();
      if (existingEmail) { res.status(409).json({ error: `Email '${sanitizedEmail}' is already in use.` }); return; }
    }

    if (name) faculty.name = name.trim();
    if (sanitizedEmail !== undefined) {
      faculty.email = sanitizedEmail;
      await userRepo.update(faculty.user_id, { email: sanitizedEmail });
    }
    if (phone !== undefined) {
      faculty.phone = phone ? phone.trim() : null;
      await userRepo.update(faculty.user_id, { mobile_number: faculty.phone });
    }
    if (designation) faculty.designation = designation.trim();
    if (departmentId) faculty.department_id = departmentId;
    if (status) {
      faculty.status = status;
      await userRepo.update(faculty.user_id, { status: status === 'ACTIVE' ? UserStatus.ACTIVE : UserStatus.INACTIVE });
    }
    if (role && req.user!.role === 'ADMIN') {
       await userRepo.update(faculty.user_id, { role: role === 'HOD' ? UserRole.HOD : UserRole.FACULTY });
    }

    await repo.save(faculty);

    await createAuditLog({
      userId: req.user!.id,
      action: 'FACULTY_UPDATED',
      entityType: 'faculty',
      entityId: faculty.id,
      ipAddress: req.ip,
      details: { name: faculty.name, employeeId: faculty.employee_id, status: faculty.status },
    });

    res.json({ faculty, message: 'Faculty updated successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/faculty/:id
router.delete('/:id', authenticate, authorize('ADMIN', 'HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const repo = AppDataSource.getRepository(Faculty);
    const faculty = await repo.findOne({ where: { id: req.params.id as string } });
    if (!faculty) { res.status(404).json({ error: 'Faculty not found.' }); return; }

    if (req.user!.role === 'HOD') {
      const hodDeptId = await getHodDepartmentId(req.user!.id);
      if (hodDeptId && faculty.department_id !== hodDeptId) {
        res.status(403).json({ error: 'Cannot delete faculty from another department.' });
        return;
      }
    }

    const userRepo = AppDataSource.getRepository(User);
    await userRepo.update(faculty.user_id, { status: UserStatus.INACTIVE });
    faculty.status = FacultyStatus.INACTIVE;
    await repo.save(faculty);

    await createAuditLog({
      userId: req.user!.id,
      action: 'FACULTY_DEACTIVATED',
      entityType: 'faculty',
      entityId: faculty.id,
      ipAddress: req.ip,
    });

    res.json({ message: 'Faculty deactivated successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/faculty/:id/subjects — Faculty's assigned subjects
router.get('/:id/subjects', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const fsRepo = AppDataSource.getRepository(FacultySubject);
    const assignments = await fsRepo.find({
      where: { faculty_id: req.params.id as string },
      relations: ['subject', 'section', 'section.department'],
    });
    res.json(assignments);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/faculty/me/subjects — Current faculty's assigned subjects
router.get('/me/subjects', authenticate, authorize('FACULTY', 'HOD'), async (req: AuthRequest, res: Response) => {
  try {
    const facultyRepo = AppDataSource.getRepository(Faculty);
    const faculty = await facultyRepo.findOne({ where: { user_id: req.user!.id } });
    if (!faculty) { res.status(404).json({ error: 'Faculty profile not found.' }); return; }

    const fsRepo = AppDataSource.getRepository(FacultySubject);
    const assignments = await fsRepo.find({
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
    res.json(assignmentsWithCount);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/faculty/roster/:sectionId — Get complete student roster for an authorized section
router.get('/roster/:sectionId', authenticate, authorize('FACULTY', 'HOD', 'ADMIN'), async (req: AuthRequest, res: Response) => {
  try {
    const { sectionId } = req.params;
    const { subjectId } = req.query;

    const sectionRepo = AppDataSource.getRepository(Section);
    const section = await sectionRepo.findOne({
      where: { id: sectionId as string },
      relations: ['department'],
    });

    if (!section) {
      res.status(404).json({ error: 'Section not found.' });
      return;
    }

    // Role-based authorization
    if (req.user!.role === 'FACULTY') {
      const facultyRepo = AppDataSource.getRepository(Faculty);
      const faculty = await facultyRepo.findOne({ where: { user_id: req.user!.id } });
      if (!faculty) {
        res.status(404).json({ error: 'Faculty profile not found.' });
        return;
      }

      const fsRepo = AppDataSource.getRepository(FacultySubject);
      const schedRepo = AppDataSource.getRepository(ClassSchedule);

      const isAssigned = await fsRepo.findOne({
        where: {
          faculty_id: faculty.id,
          section_id: section.id,
        },
      });

      const isScheduled = await schedRepo.findOne({
        where: {
          faculty_id: faculty.id,
          section_id: section.id,
        },
      });

      if (!isAssigned && !isScheduled) {
        res.status(403).json({
          error: 'You are not authorized to view the student roster for this class/section.',
        });
        return;
      }
    } else if (req.user!.role === 'HOD') {
      const hodDeptId = await getHodDepartmentId(req.user!.id);
      if (hodDeptId && section.department_id !== hodDeptId) {
        res.status(403).json({
          error: 'You are not authorized to view student rosters from another department.',
        });
        return;
      }
    }

    // Load optional subject if provided
    let subject = null;
    if (subjectId) {
      const subjectRepo = AppDataSource.getRepository(Subject);
      subject = await subjectRepo.findOne({
        where: { id: subjectId as string },
        relations: ['department'],
      });
    }

    // Fetch enrolled active students for this section
    const studentRepo = AppDataSource.getRepository(Student);
    const students = await studentRepo.find({
      where: { section_id: section.id, status: StudentStatus.ACTIVE },
      relations: ['department', 'section', 'user'],
      order: { student_roll_number: 'ASC' },
    });

    const sanitizedStudents = students.map((s, index) => ({
      index: index + 1,
      id: s.id,
      name: s.name,
      username: s.user?.username || null,
      student_roll_number: s.student_roll_number,
      email: s.email,
      phone: s.phone,
      department: s.department ? { id: s.department.id, name: s.department.name, code: s.department.code } : null,
      section: s.section ? { id: s.section.id, section_name: s.section.section_name } : null,
      year: s.year,
      semester: s.semester,
      status: s.status,
    }));

    res.json({
      section: {
        id: section.id,
        section_name: section.section_name,
        year: section.year,
        semester: section.semester,
        department: section.department ? {
          id: section.department.id,
          name: section.department.name,
          code: section.department.code,
        } : null,
      },
      subject: subject ? {
        id: subject.id,
        subject_name: subject.subject_name,
        subject_code: subject.subject_code,
        department: subject.department ? {
          id: subject.department.id,
          name: subject.department.name,
          code: subject.department.code,
        } : null,
      } : null,
      enrolledCount: sanitizedStudents.length,
      students: sanitizedStudents,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;

