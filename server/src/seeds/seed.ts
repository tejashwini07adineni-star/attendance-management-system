import 'reflect-metadata';
import { AppDataSource } from '../config/database';
import { User, UserRole, UserStatus } from '../models/User';
import { Department } from '../models/Department';
import { Faculty, FacultyStatus } from '../models/Faculty';
import { Student, StudentStatus } from '../models/Student';
import { Section } from '../models/Section';
import { Subject } from '../models/Subject';
import { Classroom } from '../models/Classroom';
import { FacultySubject } from '../models/FacultySubject';
import { SystemConfig } from '../models/SystemConfig';
import bcrypt from 'bcryptjs';

async function seed() {
  try {
    await AppDataSource.initialize();
    console.log('Connected to database. Seeding...');

    const hash = (pw: string) => bcrypt.hashSync(pw, 12);

    // ===== USERS =====
    const userRepo = AppDataSource.getRepository(User);

    const adminUser = userRepo.create({ username: 'admin', email: 'admin@college.edu', password_hash: hash('Admin@123'), role: UserRole.ADMIN, status: UserStatus.ACTIVE });
    const hodUser = userRepo.create({ username: 'hod_cse', email: 'hod.cse@college.edu', password_hash: hash('Hod@123'), role: UserRole.HOD, status: UserStatus.ACTIVE });
    const faculty1User = userRepo.create({ username: 'faculty1', email: 'faculty1@college.edu', password_hash: hash('Faculty@123'), role: UserRole.FACULTY, status: UserStatus.ACTIVE });
    const faculty2User = userRepo.create({ username: 'faculty2', email: 'faculty2@college.edu', password_hash: hash('Faculty@123'), role: UserRole.FACULTY, status: UserStatus.ACTIVE });
    const faculty3User = userRepo.create({ username: 'faculty3', email: 'faculty3@college.edu', password_hash: hash('Faculty@123'), role: UserRole.FACULTY, status: UserStatus.ACTIVE });
    const faculty4User = userRepo.create({ username: 'faculty4', email: 'faculty4@college.edu', password_hash: hash('Faculty@123'), role: UserRole.FACULTY, status: UserStatus.ACTIVE });
    const faculty5User = userRepo.create({ username: 'faculty5', email: 'faculty5@college.edu', password_hash: hash('Faculty@123'), role: UserRole.FACULTY, status: UserStatus.ACTIVE });

    await userRepo.save([adminUser, hodUser, faculty1User, faculty2User, faculty3User, faculty4User, faculty5User]);

    // Student users
    const studentUsers = [];
    for (let i = 1; i <= 30; i++) {
      const su = userRepo.create({
        username: `student${i}`,
        email: `student${i}@college.edu`,
        password_hash: hash('Student@123'),
        role: UserRole.STUDENT,
        status: UserStatus.ACTIVE,
      });
      studentUsers.push(su);
    }
    await userRepo.save(studentUsers);

    // ===== DEPARTMENTS =====
    const deptRepo = AppDataSource.getRepository(Department);
    const cse = deptRepo.create({ name: 'Computer Science & Engineering', code: 'CSE' });
    const ece = deptRepo.create({ name: 'Electronics & Communication Engineering', code: 'ECE' });
    await deptRepo.save([cse, ece]);

    // ===== FACULTY =====
    const facultyRepo = AppDataSource.getRepository(Faculty);
    const f1 = facultyRepo.create({ user_id: hodUser.id, employee_id: 'FAC001', name: 'Dr. Rajesh Kumar', email: 'hod.cse@college.edu', department_id: cse.id, status: FacultyStatus.ACTIVE });
    const f2 = facultyRepo.create({ user_id: faculty1User.id, employee_id: 'FAC002', name: 'Prof. Anitha Sharma', email: 'faculty1@college.edu', department_id: cse.id, status: FacultyStatus.ACTIVE });
    const f3 = facultyRepo.create({ user_id: faculty2User.id, employee_id: 'FAC003', name: 'Prof. Suresh Reddy', email: 'faculty2@college.edu', department_id: cse.id, status: FacultyStatus.ACTIVE });
    const f4 = facultyRepo.create({ user_id: faculty3User.id, employee_id: 'FAC004', name: 'Prof. Priya Nair', email: 'faculty3@college.edu', department_id: ece.id, status: FacultyStatus.ACTIVE });
    const f5 = facultyRepo.create({ user_id: faculty4User.id, employee_id: 'FAC005', name: 'Prof. Venkat Rao', email: 'faculty4@college.edu', department_id: ece.id, status: FacultyStatus.ACTIVE });
    const f6 = facultyRepo.create({ user_id: faculty5User.id, employee_id: 'FAC006', name: 'Prof. Kavitha Menon', email: 'faculty5@college.edu', department_id: cse.id, status: FacultyStatus.ACTIVE });
    await facultyRepo.save([f1, f2, f3, f4, f5, f6]);

    // Set HOD
    cse.hod_id = f1.id;
    await deptRepo.save(cse);

    // ===== SECTIONS =====
    const sectionRepo = AppDataSource.getRepository(Section);
    const cseA = sectionRepo.create({ department_id: cse.id, year: 2, section_name: 'CSE-A' });
    const cseB = sectionRepo.create({ department_id: cse.id, year: 2, section_name: 'CSE-B' });
    const eceA = sectionRepo.create({ department_id: ece.id, year: 2, section_name: 'ECE-A' });
    const eceB = sectionRepo.create({ department_id: ece.id, year: 2, section_name: 'ECE-B' });
    await sectionRepo.save([cseA, cseB, eceA, eceB]);

    // ===== SUBJECTS =====
    const subjectRepo = AppDataSource.getRepository(Subject);
    const java = subjectRepo.create({ subject_code: 'CS301', subject_name: 'Java Programming', department_id: cse.id, semester: 3, credits: 4 });
    const dbms = subjectRepo.create({ subject_code: 'CS302', subject_name: 'Database Management Systems', department_id: cse.id, semester: 3, credits: 4 });
    const os = subjectRepo.create({ subject_code: 'CS303', subject_name: 'Operating Systems', department_id: cse.id, semester: 3, credits: 3 });
    const cn = subjectRepo.create({ subject_code: 'CS304', subject_name: 'Computer Networks', department_id: cse.id, semester: 3, credits: 3 });
    const de = subjectRepo.create({ subject_code: 'EC301', subject_name: 'Digital Electronics', department_id: ece.id, semester: 3, credits: 4 });
    const sp = subjectRepo.create({ subject_code: 'EC302', subject_name: 'Signal Processing', department_id: ece.id, semester: 3, credits: 3 });
    await subjectRepo.save([java, dbms, os, cn, de, sp]);

    // ===== CLASSROOMS =====
    const classroomRepo = AppDataSource.getRepository(Classroom);
    // Configurable campus base coordinates with realistic building offsets
    const baseLat = parseFloat(process.env.CAMPUS_BASE_LATITUDE || '15.5043161');
    const baseLon = parseFloat(process.env.CAMPUS_BASE_LONGITUDE || '78.3756164');

    const r101 = classroomRepo.create({ classroom_name: 'Room 101', building: 'Main Block', floor: '1', latitude: Number((baseLat + 0.0000000).toFixed(7)), longitude: Number((baseLon + 0.0000000).toFixed(7)), allowed_radius: 50 });
    const r102 = classroomRepo.create({ classroom_name: 'Room 102', building: 'Main Block', floor: '1', latitude: Number((baseLat + 0.0001000).toFixed(7)), longitude: Number((baseLon + 0.0000800).toFixed(7)), allowed_radius: 50 });
    const r201 = classroomRepo.create({ classroom_name: 'Room 201', building: 'CS Block', floor: '2', latitude: Number((baseLat + 0.0001800).toFixed(7)), longitude: Number((baseLon + 0.0002000).toFixed(7)), allowed_radius: 75 });
    const r204 = classroomRepo.create({ classroom_name: 'Room 204', building: 'CS Block', floor: '2', latitude: Number((baseLat + 0.0002200).toFixed(7)), longitude: Number((baseLon + 0.0002400).toFixed(7)), allowed_radius: 50 });
    const lab1 = classroomRepo.create({ classroom_name: 'Computer Lab 1', building: 'CS Block', floor: '3', latitude: Number((baseLat + 0.0002800).toFixed(7)), longitude: Number((baseLon + 0.0002800).toFixed(7)), allowed_radius: 100 });
    const lab2 = classroomRepo.create({ classroom_name: 'ECE Lab', building: 'ECE Block', floor: '1', latitude: Number((baseLat - 0.0001500).toFixed(7)), longitude: Number((baseLon + 0.0002500).toFixed(7)), allowed_radius: 75 });
    await classroomRepo.save([r101, r102, r201, r204, lab1, lab2]);

    // ===== STUDENTS =====
    const studentRepo = AppDataSource.getRepository(Student);
    const studentNames = [
      'Aravind Kumar', 'Bhavya Reddy', 'Chandra Sekhar', 'Deepika Rao', 'Eswara Prasad',
      'Farhan Ahmed', 'Gayathri Devi', 'Hari Krishna', 'Ishita Gupta', 'Jagadish Naidu',
      'Keerthana Sai', 'Lakshmi Priya', 'Manoj Varma', 'Neha Sharma', 'Om Prakash',
      'Pallavi Singh', 'Qureshi Imran', 'Ramya Krishnan', 'Srinivas Rao', 'Tejaswi Reddy',
      'Usha Rani', 'Vinod Kumar', 'Waheed Khan', 'Xena Maria', 'Yogesh Babu',
      'Zara Begum', 'Akash Patel', 'Bindu Madhavi', 'Chiranjeevi K', 'Divya Bharathi',
    ];

    const sections = [cseA, cseA, cseA, cseA, cseA, cseA, cseA, cseA,
                      cseB, cseB, cseB, cseB, cseB, cseB, cseB,
                      eceA, eceA, eceA, eceA, eceA, eceA, eceA, eceA,
                      eceB, eceB, eceB, eceB, eceB, eceB, eceB];

    const depts = [cse, cse, cse, cse, cse, cse, cse, cse,
                   cse, cse, cse, cse, cse, cse, cse,
                   ece, ece, ece, ece, ece, ece, ece, ece,
                   ece, ece, ece, ece, ece, ece, ece];

    const students = [];
    for (let i = 0; i < 30; i++) {
      const deptCode = depts[i].code;
      const rollNum = `24091A${deptCode === 'CSE' ? '05' : '04'}${String(i + 1).padStart(2, '0')}`;
      const s = studentRepo.create({
        user_id: studentUsers[i].id,
        student_roll_number: rollNum,
        name: studentNames[i],
        email: `student${i + 1}@college.edu`,
        phone: `98765${String(43210 + i)}`,
        department_id: depts[i].id,
        year: 2,
        section_id: sections[i].id,
        status: StudentStatus.ACTIVE,
      });
      students.push(s);
    }
    await studentRepo.save(students);

    // ===== FACULTY SUBJECT ASSIGNMENTS =====
    const fsRepo = AppDataSource.getRepository(FacultySubject);
    const assignments = [
      // Prof. Anitha teaches Java to CSE-A and CSE-B
      fsRepo.create({ faculty_id: f2.id, subject_id: java.id, section_id: cseA.id }),
      fsRepo.create({ faculty_id: f2.id, subject_id: java.id, section_id: cseB.id }),
      // Prof. Suresh teaches DBMS to CSE-A and CSE-B
      fsRepo.create({ faculty_id: f3.id, subject_id: dbms.id, section_id: cseA.id }),
      fsRepo.create({ faculty_id: f3.id, subject_id: dbms.id, section_id: cseB.id }),
      // Dr. Rajesh (HOD) teaches OS to CSE-A
      fsRepo.create({ faculty_id: f1.id, subject_id: os.id, section_id: cseA.id }),
      // Prof. Kavitha teaches CN to CSE-A and CSE-B
      fsRepo.create({ faculty_id: f6.id, subject_id: cn.id, section_id: cseA.id }),
      fsRepo.create({ faculty_id: f6.id, subject_id: cn.id, section_id: cseB.id }),
      // Prof. Priya teaches DE to ECE-A and ECE-B
      fsRepo.create({ faculty_id: f4.id, subject_id: de.id, section_id: eceA.id }),
      fsRepo.create({ faculty_id: f4.id, subject_id: de.id, section_id: eceB.id }),
      // Prof. Venkat teaches SP to ECE-A and ECE-B
      fsRepo.create({ faculty_id: f5.id, subject_id: sp.id, section_id: eceA.id }),
      fsRepo.create({ faculty_id: f5.id, subject_id: sp.id, section_id: eceB.id }),
    ];
    await fsRepo.save(assignments);

    // ===== SYSTEM CONFIG =====
    const cfgRepo = AppDataSource.getRepository(SystemConfig);
    const configs = [
      cfgRepo.create({ key: 'otp_validity_seconds', value: '60', description: 'OTP validity duration in seconds' }),
      cfgRepo.create({ key: 'session_duration_minutes', value: '5', description: 'Default attendance session duration in minutes' }),
      cfgRepo.create({ key: 'default_geofence_radius', value: '50', description: 'Default geofence radius in meters' }),
      cfgRepo.create({ key: 'min_gps_accuracy', value: '100', description: 'Minimum GPS accuracy in meters' }),
      cfgRepo.create({ key: 'late_threshold_minutes', value: '3', description: 'Minutes after which attendance is marked as LATE' }),
      cfgRepo.create({ key: 'min_attendance_percent', value: '75', description: 'Minimum attendance percentage threshold' }),
      cfgRepo.create({ key: 'academic_year', value: '2026-2027', description: 'Current academic year' }),
      cfgRepo.create({ key: 'semester', value: '1', description: 'Current semester' }),
    ];
    await cfgRepo.save(configs);

    console.log('\n✅ Seed data created successfully!\n');
    console.log('=== Demo Login Credentials ===');
    console.log('Admin:    admin / Admin@123');
    console.log('HOD:      hod_cse / Hod@123');
    console.log('Faculty:  faculty1 / Faculty@123  (Prof. Anitha Sharma)');
    console.log('Faculty:  faculty2 / Faculty@123  (Prof. Suresh Reddy)');
    console.log('Student:  student1 / Student@123  (Aravind Kumar, CSE-A)');
    console.log('Student:  student9 / Student@123  (Ishita Gupta, CSE-B)');
    console.log('Student:  student16 / Student@123 (Usha Rani, ECE-A)');
    console.log('==============================\n');

    await AppDataSource.destroy();
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  }
}

seed();
