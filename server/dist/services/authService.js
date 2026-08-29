"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.login = login;
exports.hashPassword = hashPassword;
exports.changePassword = changePassword;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const database_1 = require("../config/database");
const User_1 = require("../models/User");
const Student_1 = require("../models/Student");
const Faculty_1 = require("../models/Faculty");
const config_1 = require("../config");
const audit_1 = require("../utils/audit");
async function login(username, password, ipAddress, userAgent) {
    const userRepo = database_1.AppDataSource.getRepository(User_1.User);
    const user = await userRepo.findOne({ where: { username } });
    if (!user) {
        throw new Error('Invalid username or password.');
    }
    if (user.status === 'PENDING_MOBILE_VERIFICATION') {
        throw new Error('Please verify your mobile number before logging in.');
    }
    if (user.status !== 'ACTIVE') {
        throw new Error('Your account is not active. Please contact the HOD.');
    }
    const isPasswordValid = await bcryptjs_1.default.compare(password, user.password_hash);
    if (!isPasswordValid) {
        throw new Error('Invalid username or password.');
    }
    // Get profile info based on role
    let profileId;
    let name;
    let departmentId;
    let sectionId;
    let rollNumber;
    let employeeId;
    if (user.role === User_1.UserRole.STUDENT) {
        const studentRepo = database_1.AppDataSource.getRepository(Student_1.Student);
        const student = await studentRepo.findOne({ where: { user_id: user.id } });
        if (student) {
            profileId = student.id;
            name = student.name;
            departmentId = student.department_id;
            sectionId = student.section_id;
            rollNumber = student.student_roll_number;
        }
    }
    else if (user.role === User_1.UserRole.FACULTY || user.role === User_1.UserRole.HOD) {
        const facultyRepo = database_1.AppDataSource.getRepository(Faculty_1.Faculty);
        const faculty = await facultyRepo.findOne({ where: { user_id: user.id } });
        if (faculty) {
            profileId = faculty.id;
            name = faculty.name;
            departmentId = faculty.department_id;
            employeeId = faculty.employee_id;
        }
    }
    else if (user.role === User_1.UserRole.ADMIN) {
        name = 'Administrator';
    }
    const token = jsonwebtoken_1.default.sign({
        id: user.id,
        username: user.username,
        role: user.role,
        email: user.email || '',
    }, config_1.config.jwt.secret, { expiresIn: config_1.config.jwt.expiry });
    // Audit log
    await (0, audit_1.createAuditLog)({
        userId: user.id,
        action: 'LOGIN',
        entityType: 'user',
        entityId: user.id,
        ipAddress,
        userAgent,
        details: { username: user.username, role: user.role },
    });
    return {
        token,
        user: {
            id: user.id,
            username: user.username,
            role: user.role,
            email: user.email || '',
            profileId,
            name,
            departmentId,
            sectionId,
            rollNumber,
            employeeId,
        },
    };
}
async function hashPassword(password) {
    return bcryptjs_1.default.hash(password, 12);
}
async function changePassword(userId, currentPassword, newPassword) {
    const userRepo = database_1.AppDataSource.getRepository(User_1.User);
    const user = await userRepo.findOne({ where: { id: userId } });
    if (!user) {
        throw new Error('User not found.');
    }
    const isValid = await bcryptjs_1.default.compare(currentPassword, user.password_hash);
    if (!isValid) {
        throw new Error('Current password is incorrect.');
    }
    user.password_hash = await bcryptjs_1.default.hash(newPassword, 12);
    await userRepo.save(user);
}
//# sourceMappingURL=authService.js.map