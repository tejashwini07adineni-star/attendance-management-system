import { AttendanceSession } from '../models/AttendanceSession';
import { AttendanceRecord, AttendanceStatus } from '../models/AttendanceRecord';
interface CreateSessionParams {
    facultyId: string;
    subjectId: string;
    sectionId: string;
    classroomId: string;
    period?: number;
    userId: string;
    ipAddress?: string;
}
interface MarkAttendanceParams {
    studentUserId: string;
    sessionId: string;
    otp: string;
    qrToken?: string;
    latitude: number;
    longitude: number;
    accuracy: number;
    ipAddress?: string;
}
interface MarkAttendanceResult {
    success: boolean;
    status: AttendanceStatus;
    message: string;
    distance?: number;
    record?: AttendanceRecord;
}
/**
 * Creates a new attendance session and generates the initial OTP.
 */
export declare function createAttendanceSession(params: CreateSessionParams): Promise<{
    session: AttendanceSession;
    otp: string;
}>;
/**
 * Regenerates OTP for an active session.
 */
export declare function regenerateSessionOTP(sessionId: string, facultyId: string, userId: string, ipAddress?: string): Promise<{
    otp: string;
    expiresAt: Date;
}>;
/**
 * THE CORE FUNCTION: Marks student attendance with full server-side validation.
 * Implements ALL 11 validation checks as specified.
 */
export declare function markAttendance(params: MarkAttendanceParams): Promise<MarkAttendanceResult>;
/**
 * Close an attendance session.
 */
export declare function closeSession(sessionId: string, facultyId: string, userId: string, ipAddress?: string): Promise<void>;
/**
 * Get session statistics (present count, total students in section).
 */
export declare function getSessionStats(sessionId: string): Promise<{
    presentCount: number;
    lateCount: number;
    rejectedCount: number;
    totalStudents: number;
    records: AttendanceRecord[];
}>;
/**
 * Auto-expire sessions that have passed their end time.
 */
export declare function autoExpireSessions(): Promise<number>;
export {};
//# sourceMappingURL=attendanceService.d.ts.map