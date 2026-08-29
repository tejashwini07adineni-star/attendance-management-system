export declare enum UserRole {
    ADMIN = "ADMIN",
    HOD = "HOD",
    FACULTY = "FACULTY",
    STUDENT = "STUDENT"
}
export declare enum UserStatus {
    AUTHORIZED = "AUTHORIZED",
    PENDING_MOBILE_VERIFICATION = "PENDING_MOBILE_VERIFICATION",
    ACTIVE = "ACTIVE",
    INACTIVE = "INACTIVE",
    SUSPENDED = "SUSPENDED"
}
export declare class User {
    id: string;
    username: string;
    email: string;
    password_hash: string;
    role: UserRole;
    status: UserStatus;
    mobile_number: string | null;
    mobile_verified: boolean;
    created_at: Date;
    updated_at: Date;
}
//# sourceMappingURL=User.d.ts.map