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
export declare function login(username: string, password: string, ipAddress?: string, userAgent?: string): Promise<LoginResult>;
export declare function hashPassword(password: string): Promise<string>;
export declare function changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void>;
export {};
//# sourceMappingURL=authService.d.ts.map