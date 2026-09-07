import { DataSource } from 'typeorm';
import { config } from './index';
import { User } from '../models/User';
import { Department } from '../models/Department';
import { Student } from '../models/Student';
import { Faculty } from '../models/Faculty';
import { Section } from '../models/Section';
import { Subject } from '../models/Subject';
import { Classroom } from '../models/Classroom';
import { FacultySubject } from '../models/FacultySubject';
import { AttendanceSession } from '../models/AttendanceSession';
import { AttendanceRecord } from '../models/AttendanceRecord';
import { AttendanceCorrectionRequest } from '../models/AttendanceCorrectionRequest';
import { AuditLog } from '../models/AuditLog';
import { SystemConfig } from '../models/SystemConfig';
import { OtpVerification } from '../models/OtpVerification';
import { ClassSchedule } from '../models/ClassSchedule';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: config.db.host,
  port: config.db.port,
  username: config.db.user,
  password: config.db.password,
  database: config.db.name,
  synchronize: true, // Auto-sync in dev; use migrations in production
  logging: config.server.nodeEnv === 'development',
  entities: [
    User,
    Department,
    Student,
    Faculty,
    Section,
    Subject,
    Classroom,
    FacultySubject,
    AttendanceSession,
    AttendanceRecord,
    AttendanceCorrectionRequest,
    AuditLog,
    SystemConfig,
    OtpVerification,
    ClassSchedule,
  ],
  subscribers: [],
  migrations: [],
});
