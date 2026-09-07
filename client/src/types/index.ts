export interface User {
  id: string;
  username: string;
  role: 'ADMIN' | 'HOD' | 'FACULTY' | 'STUDENT';
  email: string;
  profileId?: string;
  name?: string;
  departmentId?: string;
  sectionId?: string;
  rollNumber?: string;
  employeeId?: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  status?: string;
  hod_id?: string;
  hod?: Faculty;
  created_at?: string;
}

export interface Section {
  id: string;
  department_id: string;
  department?: Department;
  year: number;
  semester?: number;
  section_name: string;
  status?: string;
}

export interface Subject {
  id: string;
  subject_code: string;
  subject_name: string;
  department_id: string;
  department?: Department;
  semester: number;
  credits: number;
  status?: string;
}

export interface Classroom {
  id: string;
  classroom_name: string;
  building: string;
  floor?: string;
  latitude: number;
  longitude: number;
  allowed_radius: number;
  status?: string;
}

export interface Faculty {
  id: string;
  user_id: string;
  user?: { id: string; username: string; role: string; status: string; mobile_verified?: boolean };
  employee_id: string;
  name: string;
  email?: string;
  phone?: string;
  designation?: string;
  department_id: string;
  department?: Department;
  status: string;
}

export interface Student {
  id: string;
  user_id: string;
  user?: { id: string; username: string; role: string; status: string; mobile_verified?: boolean };
  student_roll_number: string;
  name: string;
  email?: string;
  phone?: string;
  department_id: string;
  department?: Department;
  year: number;
  semester?: number;
  section_id: string;
  section?: Section;
  status: string;
}

export interface FacultySubject {
  id: string;
  faculty_id: string;
  faculty?: Faculty;
  subject_id: string;
  subject?: Subject;
  section_id: string;
  section?: Section;
  enrolledCount?: number;
}

export interface ClassSchedule {
  id: string;
  faculty_id: string;
  subject_id: string;
  subject?: Subject;
  section_id: string;
  section?: Section;
  classroom_id: string;
  classroom?: Classroom;
  day_of_week: string;
  start_time: string;
  end_time: string;
  period: number;
  enrolledCount?: number;
  hasActiveSession?: boolean;
  activeSessionId?: string;
  completedToday?: boolean;
}

export interface AttendanceSession {
  id: string;
  faculty_id: string;
  faculty?: Faculty;
  subject_id: string;
  subject?: Subject;
  section_id: string;
  section?: Section;
  classroom_id: string;
  classroom?: Classroom;
  period?: number;
  otp_expires_at: string;
  start_time: string;
  end_time: string;
  status: 'ACTIVE' | 'CLOSED' | 'EXPIRED';
  qr_token?: string;
  alreadyMarked?: boolean;
  attendanceRecord?: AttendanceRecord;
}

export interface AttendanceRecord {
  id: string;
  session_id: string;
  session?: AttendanceSession;
  student_id: string;
  student?: Student;
  status: 'PRESENT' | 'ABSENT' | 'REJECTED' | 'LATE' | 'EXCUSED';
  marked_at: string;
  latitude?: number;
  longitude?: number;
  location_accuracy?: number;
  distance_from_classroom?: number;
  verification_status?: string;
  rejection_reason?: string;
}

export interface CorrectionRequest {
  id: string;
  attendance_record_id?: string;
  session_id: string;
  session?: AttendanceSession;
  student_id: string;
  student?: Student;
  requested_by: string;
  requester?: User;
  reason: string;
  requested_status: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewed_by?: string;
  reviewer?: User;
  review_notes?: string;
  reviewed_at?: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  user_id?: string;
  user?: User;
  action: string;
  entity_type: string;
  entity_id?: string;
  ip_address?: string;
  details?: Record<string, any>;
  created_at: string;
}

export interface SystemConfig {
  id: string;
  key: string;
  value: string;
  description?: string;
  updated_at: string;
}

export interface SubjectAttendance {
  subjectName: string;
  subjectCode: string;
  total: number;
  present: number;
  percentage: number;
}

export interface SessionStats {
  presentCount: number;
  lateCount: number;
  rejectedCount: number;
  totalStudents: number;
  records: AttendanceRecord[];
}

export interface MarkAttendanceResult {
  success: boolean;
  status: string;
  message: string;
  distance?: number;
  record?: AttendanceRecord;
}

export interface StudentReportItem {
  id: string;
  rollNumber: string;
  name: string;
  email?: string;
  department: string;
  section: string;
  year: number;
  totalHeld: number;
  presentCount: number;
  absentCount: number;
  percentage: number;
  isDefaulter: boolean;
}

export interface ReportSummaryResponse {
  summary: {
    totalSessionsHeld: number;
    totalStudents: number;
    defaultersCount: number;
    avgAttendance: number;
  };
  students: StudentReportItem[];
  sessions: {
    id: string;
    date: string;
    subject: string;
    subjectCode: string;
    section: string;
    faculty: string;
    recordsCount: number;
  }[];
}

export interface RosterStudent {
  index: number;
  id: string;
  name: string;
  username?: string;
  student_roll_number: string;
  email?: string;
  phone?: string;
  department?: { id: string; name: string; code: string };
  section?: { id: string; section_name: string };
  year: number;
  semester?: number;
  status: string;
}

export interface StudentRosterResponse {
  section: Section;
  subject?: Subject;
  enrolledCount: number;
  students: RosterStudent[];
}

