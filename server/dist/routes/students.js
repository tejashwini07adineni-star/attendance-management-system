"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const database_1 = require("../config/database");
const Student_1 = require("../models/Student");
const User_1 = require("../models/User");
const authService_1 = require("../services/authService");
const audit_1 = require("../utils/audit");
const router = (0, express_1.Router)();
// GET /api/students — List students
router.get('/', auth_1.authenticate, (0, auth_1.authorize)('ADMIN', 'HOD', 'FACULTY'), async (req, res) => {
    try {
        const { departmentId, sectionId, year, search, page = '1', limit = '50' } = req.query;
        const repo = database_1.AppDataSource.getRepository(Student_1.Student);
        let query = repo.createQueryBuilder('student')
            .leftJoinAndSelect('student.department', 'department')
            .leftJoinAndSelect('student.section', 'section')
            .leftJoinAndSelect('student.user', 'user');
        if (departmentId)
            query = query.andWhere('student.department_id = :departmentId', { departmentId });
        if (sectionId)
            query = query.andWhere('student.section_id = :sectionId', { sectionId });
        if (year)
            query = query.andWhere('student.year = :year', { year: parseInt(year) });
        if (search) {
            query = query.andWhere('(student.name ILIKE :search OR student.student_roll_number ILIKE :search OR student.email ILIKE :search)', { search: `%${search}%` });
        }
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        query = query.skip((pageNum - 1) * limitNum).take(limitNum).orderBy('student.name', 'ASC');
        const [students, total] = await query.getManyAndCount();
        // Remove password hashes from response
        const sanitized = students.map(s => ({
            ...s,
            user: s.user ? {
                id: s.user.id,
                username: s.user.username,
                role: s.user.role,
                status: s.user.status,
                mobile_verified: s.user.mobile_verified
            } : null,
        }));
        res.json({ students: sanitized, total, page: pageNum, totalPages: Math.ceil(total / limitNum) });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// GET /api/students/:id
router.get('/:id', auth_1.authenticate, async (req, res) => {
    try {
        const repo = database_1.AppDataSource.getRepository(Student_1.Student);
        const student = await repo.findOne({
            where: { id: req.params.id },
            relations: ['department', 'section', 'user'],
        });
        if (!student) {
            res.status(404).json({ error: 'Student not found.' });
            return;
        }
        res.json(student);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// POST /api/students — Create student
router.post('/', auth_1.authenticate, (0, auth_1.authorize)('ADMIN', 'HOD'), async (req, res) => {
    try {
        const { username, name, email, phone, studentRollNumber, departmentId, year, sectionId } = req.body;
        if (!username || !name || !studentRollNumber || !departmentId || !year || !sectionId) {
            res.status(400).json({ error: 'All required fields must be provided.' });
            return;
        }
        const userRepo = database_1.AppDataSource.getRepository(User_1.User);
        const existingUser = await userRepo.findOne({ where: { username } });
        if (existingUser) {
            res.status(409).json({ error: 'Username already exists.' });
            return;
        }
        const crypto = require('crypto');
        const dummyPassword = crypto.randomBytes(32).toString('hex');
        const passwordHash = await (0, authService_1.hashPassword)(dummyPassword);
        const user = userRepo.create({
            username,
            email: email || null,
            password_hash: passwordHash,
            role: User_1.UserRole.STUDENT,
            status: User_1.UserStatus.AUTHORIZED,
        });
        await userRepo.save(user);
        const studentRepo = database_1.AppDataSource.getRepository(Student_1.Student);
        const student = studentRepo.create({
            user_id: user.id,
            student_roll_number: studentRollNumber,
            name,
            email: email || null,
            phone: phone || null,
            department_id: departmentId,
            year,
            section_id: sectionId,
            status: Student_1.StudentStatus.ACTIVE,
        });
        await studentRepo.save(student);
        await (0, audit_1.createAuditLog)({
            userId: req.user.id,
            action: 'STUDENT_CREATED',
            entityType: 'student',
            entityId: student.id,
            ipAddress: req.ip,
            details: { name, rollNumber: studentRollNumber },
        });
        res.status(201).json({ student, message: 'Student created successfully.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// PUT /api/students/:id — Update student
router.put('/:id', auth_1.authenticate, (0, auth_1.authorize)('ADMIN', 'HOD'), async (req, res) => {
    try {
        const repo = database_1.AppDataSource.getRepository(Student_1.Student);
        const student = await repo.findOne({ where: { id: req.params.id } });
        if (!student) {
            res.status(404).json({ error: 'Student not found.' });
            return;
        }
        const { name, email, phone, departmentId, year, sectionId, status } = req.body;
        if (name)
            student.name = name;
        if (email !== undefined)
            student.email = email;
        if (phone !== undefined)
            student.phone = phone;
        if (departmentId)
            student.department_id = departmentId;
        if (year)
            student.year = year;
        if (sectionId)
            student.section_id = sectionId;
        if (status)
            student.status = status;
        await repo.save(student);
        await (0, audit_1.createAuditLog)({
            userId: req.user.id,
            action: 'STUDENT_UPDATED',
            entityType: 'student',
            entityId: student.id,
            ipAddress: req.ip,
            details: req.body,
        });
        res.json({ student, message: 'Student updated successfully.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// DELETE /api/students/:id
router.delete('/:id', auth_1.authenticate, (0, auth_1.authorize)('ADMIN', 'HOD'), async (req, res) => {
    try {
        const repo = database_1.AppDataSource.getRepository(Student_1.Student);
        const student = await repo.findOne({ where: { id: req.params.id } });
        if (!student) {
            res.status(404).json({ error: 'Student not found.' });
            return;
        }
        // Soft delete — deactivate
        const userRepo = database_1.AppDataSource.getRepository(User_1.User);
        await userRepo.update(student.user_id, { status: User_1.UserStatus.INACTIVE });
        student.status = Student_1.StudentStatus.INACTIVE;
        await repo.save(student);
        await (0, audit_1.createAuditLog)({
            userId: req.user.id,
            action: 'STUDENT_DEACTIVATED',
            entityType: 'student',
            entityId: student.id,
            ipAddress: req.ip,
        });
        res.json({ message: 'Student deactivated successfully.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=students.js.map