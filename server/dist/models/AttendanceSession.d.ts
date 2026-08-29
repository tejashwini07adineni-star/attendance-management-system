import { Faculty } from './Faculty';
import { Subject } from './Subject';
import { Section } from './Section';
import { Classroom } from './Classroom';
export declare enum SessionStatus {
    ACTIVE = "ACTIVE",
    CLOSED = "CLOSED",
    EXPIRED = "EXPIRED"
}
export declare class AttendanceSession {
    id: string;
    faculty_id: string;
    faculty: Faculty;
    subject_id: string;
    subject: Subject;
    section_id: string;
    section: Section;
    classroom_id: string;
    classroom: Classroom;
    period: number;
    qr_token: string | null;
    otp_hash: string;
    otp_expires_at: Date;
    start_time: Date;
    end_time: Date;
    status: SessionStatus;
    created_at: Date;
}
//# sourceMappingURL=AttendanceSession.d.ts.map