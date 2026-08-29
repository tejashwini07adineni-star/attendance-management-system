import { User } from './User';
export declare class OtpVerification {
    id: string;
    user_id: string;
    user: User;
    mobile_number: string;
    otp_hash: string;
    expires_at: Date;
    attempt_count: number;
    verified_at: Date | null;
    created_at: Date;
}
//# sourceMappingURL=OtpVerification.d.ts.map