import { User } from './User';
import { Department } from './Department';
export declare enum FacultyStatus {
    ACTIVE = "ACTIVE",
    INACTIVE = "INACTIVE",
    ON_LEAVE = "ON_LEAVE"
}
export declare class Faculty {
    id: string;
    user_id: string;
    user: User;
    employee_id: string;
    name: string;
    email: string;
    department_id: string;
    department: Department;
    status: FacultyStatus;
    created_at: Date;
    updated_at: Date;
}
//# sourceMappingURL=Faculty.d.ts.map