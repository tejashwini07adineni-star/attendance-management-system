import { User } from './User';
import { Department } from './Department';
import { Section } from './Section';
export declare enum StudentStatus {
    ACTIVE = "ACTIVE",
    INACTIVE = "INACTIVE",
    GRADUATED = "GRADUATED",
    SUSPENDED = "SUSPENDED"
}
export declare class Student {
    id: string;
    user_id: string;
    user: User;
    student_roll_number: string;
    name: string;
    email: string;
    phone: string;
    department_id: string;
    department: Department;
    year: number;
    section_id: string;
    section: Section;
    status: StudentStatus;
    created_at: Date;
    updated_at: Date;
}
//# sourceMappingURL=Student.d.ts.map