import { AttendanceSession } from './AttendanceSession';
import { Student } from './Student';
export declare enum AttendanceStatus {
    PRESENT = "PRESENT",
    ABSENT = "ABSENT",
    REJECTED = "REJECTED",
    LATE = "LATE",
    EXCUSED = "EXCUSED"
}
export declare class AttendanceRecord {
    id: string;
    session_id: string;
    session: AttendanceSession;
    student_id: string;
    student: Student;
    status: AttendanceStatus;
    marked_at: Date;
    latitude: number;
    longitude: number;
    location_accuracy: number;
    distance_from_classroom: number;
    verification_status: string;
    rejection_reason: string;
}
//# sourceMappingURL=AttendanceRecord.d.ts.map