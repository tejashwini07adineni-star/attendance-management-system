import { AttendanceRecord } from './AttendanceRecord';
import { AttendanceSession } from './AttendanceSession';
import { Student } from './Student';
import { User } from './User';
export declare enum CorrectionStatus {
    PENDING = "PENDING",
    APPROVED = "APPROVED",
    REJECTED = "REJECTED"
}
export declare class AttendanceCorrectionRequest {
    id: string;
    attendance_record_id: string;
    attendance_record: AttendanceRecord;
    session_id: string;
    session: AttendanceSession;
    student_id: string;
    student: Student;
    requested_by: string;
    requester: User;
    reason: string;
    requested_status: string;
    status: CorrectionStatus;
    reviewed_by: string | null;
    reviewer: User | null;
    review_notes: string;
    reviewed_at: Date;
    created_at: Date;
}
//# sourceMappingURL=AttendanceCorrectionRequest.d.ts.map