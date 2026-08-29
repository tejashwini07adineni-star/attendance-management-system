"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("../middleware/auth");
const database_1 = require("../config/database");
const Faculty_1 = require("../models/Faculty");
const User_1 = require("../models/User");
const FacultySubject_1 = require("../models/FacultySubject");
const authService_1 = require("../services/authService");
const audit_1 = require("../utils/audit");
const router = (0, express_1.Router)();
// GET /api/faculty
router.get('/', auth_1.authenticate, (0, auth_1.authorize)('ADMIN', 'HOD'), async (req, res) => {
    try {
        const { departmentId, search } = req.query;
        const repo = database_1.AppDataSource.getRepository(Faculty_1.Faculty);
        let query = repo.createQueryBuilder('faculty')
            .leftJoinAndSelect('faculty.department', 'department')
            .leftJoinAndSelect('faculty.user', 'user');
        if (departmentId)
            query = query.andWhere('faculty.department_id = :departmentId', { departmentId });
        if (search) {
            query = query.andWhere('(faculty.name ILIKE :search OR faculty.employee_id ILIKE :search)', { search: `%${search}%` });
        }
        const faculty = await query.orderBy('faculty.name', 'ASC').getMany();
        const sanitized = faculty.map(f => ({
            ...f,
            user: f.user ? {
                id: f.user.id,
                username: f.user.username,
                role: f.user.role,
                status: f.user.status,
                mobile_verified: f.user.mobile_verified
            } : null,
        }));
        res.json(sanitized);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// GET /api/faculty/:id
router.get('/:id', auth_1.authenticate, async (req, res) => {
    try {
        const repo = database_1.AppDataSource.getRepository(Faculty_1.Faculty);
        const faculty = await repo.findOne({
            where: { id: req.params.id },
            relations: ['department', 'user'],
        });
        if (!faculty) {
            res.status(404).json({ error: 'Faculty not found.' });
            return;
        }
        res.json(faculty);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// POST /api/faculty
router.post('/', auth_1.authenticate, (0, auth_1.authorize)('ADMIN', 'HOD'), async (req, res) => {
    try {
        const { username, name, email, employeeId, departmentId, role } = req.body;
        if (!username || !name || !employeeId || !departmentId) {
            res.status(400).json({ error: 'All required fields must be provided.' });
            return;
        }
        const userRepo = database_1.AppDataSource.getRepository(User_1.User);
        const existingUser = await userRepo.findOne({ where: { username } });
        if (existingUser) {
            res.status(409).json({ error: 'Username already exists.' });
            return;
        }
        const userRole = role === 'HOD' ? User_1.UserRole.HOD : User_1.UserRole.FACULTY;
        const crypto = require('crypto');
        const dummyPassword = crypto.randomBytes(32).toString('hex');
        const passwordHash = await (0, authService_1.hashPassword)(dummyPassword);
        const user = userRepo.create({
            username,
            email: email || null,
            password_hash: passwordHash,
            role: userRole,
            status: User_1.UserStatus.AUTHORIZED,
        });
        await userRepo.save(user);
        const facultyRepo = database_1.AppDataSource.getRepository(Faculty_1.Faculty);
        const faculty = facultyRepo.create({
            user_id: user.id,
            employee_id: employeeId,
            name,
            email: email || null,
            department_id: departmentId,
            status: Faculty_1.FacultyStatus.ACTIVE,
        });
        await facultyRepo.save(faculty);
        await (0, audit_1.createAuditLog)({
            userId: req.user.id,
            action: 'FACULTY_CREATED',
            entityType: 'faculty',
            entityId: faculty.id,
            ipAddress: req.ip,
            details: { name, employeeId },
        });
        res.status(201).json({ faculty, message: 'Faculty created successfully.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// PUT /api/faculty/:id
router.put('/:id', auth_1.authenticate, (0, auth_1.authorize)('ADMIN', 'HOD'), async (req, res) => {
    try {
        const repo = database_1.AppDataSource.getRepository(Faculty_1.Faculty);
        const faculty = await repo.findOne({ where: { id: req.params.id } });
        if (!faculty) {
            res.status(404).json({ error: 'Faculty not found.' });
            return;
        }
        const { name, email, departmentId, status } = req.body;
        if (name)
            faculty.name = name;
        if (email !== undefined)
            faculty.email = email;
        if (departmentId)
            faculty.department_id = departmentId;
        if (status)
            faculty.status = status;
        await repo.save(faculty);
        res.json({ faculty, message: 'Faculty updated successfully.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// GET /api/faculty/:id/subjects — Faculty's assigned subjects
router.get('/:id/subjects', auth_1.authenticate, async (req, res) => {
    try {
        const fsRepo = database_1.AppDataSource.getRepository(FacultySubject_1.FacultySubject);
        const assignments = await fsRepo.find({
            where: { faculty_id: req.params.id },
            relations: ['subject', 'section', 'section.department'],
        });
        res.json(assignments);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
// GET /api/faculty/me/subjects — Current faculty's assigned subjects
router.get('/me/subjects', auth_1.authenticate, (0, auth_1.authorize)('FACULTY', 'HOD'), async (req, res) => {
    try {
        const facultyRepo = database_1.AppDataSource.getRepository(Faculty_1.Faculty);
        const faculty = await facultyRepo.findOne({ where: { user_id: req.user.id } });
        if (!faculty) {
            res.status(404).json({ error: 'Faculty profile not found.' });
            return;
        }
        const fsRepo = database_1.AppDataSource.getRepository(FacultySubject_1.FacultySubject);
        const assignments = await fsRepo.find({
            where: { faculty_id: faculty.id },
            relations: ['subject', 'section', 'section.department'],
        });
        res.json(assignments);
    }
    catch (error) {
        res.status(500).json({ error: error.message });
    }
});
exports.default = router;
//# sourceMappingURL=faculty.js.map