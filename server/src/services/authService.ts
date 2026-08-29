import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppDataSource } from '../config/database';
import { User, UserRole } from '../models/User';
import { Student } from '../models/Student';
import { Faculty } from '../models/Faculty';
import { config } from '../config';
import { createAuditLog } from '../utils/audit';

interface LoginResult {
  token: string;
  user: {
    id: string;
    username: string;
    role: string;
    email: string;
    profileId?: string;
    name?: string;
    departmentId?: string;
    sectionId?: string;
    rollNumber?: string;
    employeeId?: string;
  };
}

export async function login(
  username: string,
  password: string,
  ipAddress?: string,
  userAgent?: string
): Promise<LoginResult> {
  const userRepo = AppDataSource.getRepository(User);
  const user = await userRepo.findOne({ where: { username } });

  if (!user) {
    throw new Error('Invalid username or password.');
  }

  if (user.status === 'PENDING_MOBILE_VERIFICATION') {
    throw new Error('Please verify your mobile number before logging in.');
  }

  if (user.status !== 'ACTIVE') {
    throw new Error('Your account is not active. Please contact the HOD.');
  }

  const isPasswordValid = await bcrypt.compare(password, user.password_hash);
  if (!isPasswordValid) {
    throw new Error('Invalid username or password.');
  }

  // Get profile info based on role
  let profileId: string | undefined;
  let name: string | undefined;
  let departmentId: string | undefined;
  let sectionId: string | undefined;
  let rollNumber: string | undefined;
  let employeeId: string | undefined;

  if (user.role === UserRole.STUDENT) {
    const studentRepo = AppDataSource.getRepository(Student);
    const student = await studentRepo.findOne({ where: { user_id: user.id } });
    if (student) {
      profileId = student.id;
      name = student.name;
      departmentId = student.department_id;
      sectionId = student.section_id;
      rollNumber = student.student_roll_number;
    }
  } else if (user.role === UserRole.FACULTY || user.role === UserRole.HOD) {
    const facultyRepo = AppDataSource.getRepository(Faculty);
    const faculty = await facultyRepo.findOne({ where: { user_id: user.id } });
    if (faculty) {
      profileId = faculty.id;
      name = faculty.name;
      departmentId = faculty.department_id;
      employeeId = faculty.employee_id;
    }
  } else if (user.role === UserRole.ADMIN) {
    name = 'Administrator';
  }

  const token = jwt.sign(
    {
      id: user.id,
      username: user.username,
      role: user.role,
      email: user.email || '',
    },
    config.jwt.secret,
    { expiresIn: config.jwt.expiry as any }
  );

  // Audit log
  await createAuditLog({
    userId: user.id,
    action: 'LOGIN',
    entityType: 'user',
    entityId: user.id,
    ipAddress,
    userAgent,
    details: { username: user.username, role: user.role },
  });

  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      role: user.role,
      email: user.email || '',
      profileId,
      name,
      departmentId,
      sectionId,
      rollNumber,
      employeeId,
    },
  };
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string
): Promise<void> {
  const userRepo = AppDataSource.getRepository(User);
  const user = await userRepo.findOne({ where: { id: userId } });

  if (!user) {
    throw new Error('User not found.');
  }

  const isValid = await bcrypt.compare(currentPassword, user.password_hash);
  if (!isValid) {
    throw new Error('Current password is incorrect.');
  }

  user.password_hash = await bcrypt.hash(newPassword, 12);
  await userRepo.save(user);
}
