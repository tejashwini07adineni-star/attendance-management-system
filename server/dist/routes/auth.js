"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const rateLimiter_1 = require("../middleware/rateLimiter");
const authService_1 = require("../services/authService");
const audit_1 = require("../utils/audit");
const database_1 = require("../config/database");
const User_1 = require("../models/User");
const OtpVerification_1 = require("../models/OtpVerification");
const router = (0, express_1.Router)();
// POST /api/auth/login
router.post('/login', rateLimiter_1.authLimiter, async (req, res) => {
    console.log(`[DEV LOGIN LOG] LOGIN REQUEST RECEIVED: endpoint=/api/auth/login, username=${req.body.username}`);
    try {
        const { username, password } = req.body;
        if (!username || !password) {
            console.log(`[DEV LOGIN LOG] FAILED: Missing username or password.`);
            res.status(400).json({ error: 'Username and password are required.' });
            return;
        }
        const result = await (0, authService_1.login)(username, password, req.ip || req.socket.remoteAddress, req.headers['user-agent']);
        console.log(`[DEV LOGIN LOG] SUCCESS: user found, password verified, role=${result.user.role}, account status=ACTIVE, response status=200`);
        res.json(result);
    }
    catch (error) {
        console.log(`[DEV LOGIN LOG] FAILED: ${error.message}`);
        res.status(401).json({ error: error.message || 'Login failed.' });
    }
});
// POST /api/auth/logout
router.post('/logout', async (req, res) => {
    try {
        // JWT is stateless so we just log it
        const authHeader = req.headers.authorization;
        if (authHeader) {
            await (0, audit_1.createAuditLog)({
                action: 'LOGOUT',
                entityType: 'user',
                ipAddress: req.ip || req.socket.remoteAddress,
                userAgent: req.headers['user-agent'],
            });
        }
        res.json({ message: 'Logged out successfully.' });
    }
    catch {
        res.json({ message: 'Logged out.' });
    }
});
// GET /api/auth/me
router.get('/me', async (req, res) => {
    try {
        if (!req.user) {
            res.status(401).json({ error: 'Not authenticated.' });
            return;
        }
        res.json({ user: req.user });
    }
    catch {
        res.status(500).json({ error: 'Failed to get user info.' });
    }
});
// POST /api/auth/register/initiate
router.post('/register/initiate', async (req, res) => {
    try {
        const { username } = req.body;
        if (!username) {
            res.status(400).json({ error: 'Username (Roll No / ID) is required.' });
            return;
        }
        const userRepo = database_1.AppDataSource.getRepository(User_1.User);
        const user = await userRepo.findOne({ where: { username } });
        if (!user) {
            res.status(401).json({ error: 'You are not authorized to create an account. Please contact your HOD.' });
            return;
        }
        if (user.status === User_1.UserStatus.ACTIVE) {
            res.status(400).json({ error: 'Account is already active. Please login.' });
            return;
        }
        if (user.status !== User_1.UserStatus.AUTHORIZED && user.status !== User_1.UserStatus.PENDING_MOBILE_VERIFICATION) {
            res.status(401).json({ error: 'You are not authorized to create an account. Please contact your HOD.' });
            return;
        }
        res.json({ message: 'Authorized', userId: user.id });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to initiate registration.' });
    }
});
// POST /api/auth/register/send-mobile-otp
router.post('/register/send-mobile-otp', async (req, res) => {
    try {
        const { userId, mobileNumber } = req.body;
        if (!userId || !mobileNumber) {
            res.status(400).json({ error: 'User ID and Mobile Number required.' });
            return;
        }
        const userRepo = database_1.AppDataSource.getRepository(User_1.User);
        const user = await userRepo.findOne({ where: { id: userId } });
        if (!user) {
            res.status(404).json({ error: 'User not found.' });
            return;
        }
        const otpRepo = database_1.AppDataSource.getRepository(OtpVerification_1.OtpVerification);
        // Generate 6 digit OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const { hashPassword } = require('../services/authService');
        const otpHash = await hashPassword(otp);
        const otpVerification = otpRepo.create({
            user_id: user.id,
            mobile_number: mobileNumber,
            otp_hash: otpHash,
            expires_at: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes
        });
        await otpRepo.save(otpVerification);
        const { SmsService } = require('../services/smsService');
        await SmsService.sendOtp(mobileNumber, otp);
        await (0, audit_1.createAuditLog)({ action: 'MOBILE_OTP_SENT', entityType: 'user', entityId: user.id, details: { mobileNumber } });
        res.json({ message: 'OTP sent successfully.' });
    }
    catch (error) {
        res.status(500).json({ error: error.message || 'Failed to send OTP.' });
    }
});
// POST /api/auth/register/verify-mobile-otp
router.post('/register/verify-mobile-otp', async (req, res) => {
    try {
        const { userId, otp } = req.body;
        if (!userId || !otp) {
            res.status(400).json({ error: 'User ID and OTP required.' });
            return;
        }
        const otpRepo = database_1.AppDataSource.getRepository(OtpVerification_1.OtpVerification);
        const otpRecord = await otpRepo.findOne({
            where: { user_id: userId, verified_at: require('typeorm').IsNull() },
            order: { created_at: 'DESC' }
        });
        if (!otpRecord) {
            res.status(404).json({ error: 'No active OTP found. Please request a new one.' });
            return;
        }
        if (new Date() > new Date(otpRecord.expires_at)) {
            res.status(400).json({ error: 'OTP has expired. Please request a new OTP.' });
            return;
        }
        if (otpRecord.attempt_count >= 3) {
            res.status(400).json({ error: 'Too many OTP attempts. Please request a new OTP.' });
            return;
        }
        const bcrypt = require('bcryptjs');
        const isValid = await bcrypt.compare(otp, otpRecord.otp_hash);
        if (!isValid) {
            otpRecord.attempt_count += 1;
            await otpRepo.save(otpRecord);
            res.status(400).json({ error: 'Invalid OTP. Please try again.' });
            return;
        }
        otpRecord.verified_at = new Date();
        await otpRepo.save(otpRecord);
        const userRepo = database_1.AppDataSource.getRepository(User_1.User);
        const user = await userRepo.findOne({ where: { id: userId } });
        if (user) {
            user.mobile_number = otpRecord.mobile_number;
            user.mobile_verified = true;
            user.status = User_1.UserStatus.PENDING_MOBILE_VERIFICATION;
            await userRepo.save(user);
        }
        await (0, audit_1.createAuditLog)({ action: 'MOBILE_VERIFIED', entityType: 'user', entityId: userId });
        res.json({ message: 'Mobile number verified successfully.' });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to verify OTP.' });
    }
});
// POST /api/auth/register/complete
router.post('/register/complete', async (req, res) => {
    try {
        const { userId, password } = req.body;
        if (!userId || !password) {
            res.status(400).json({ error: 'User ID and Password required.' });
            return;
        }
        const userRepo = database_1.AppDataSource.getRepository(User_1.User);
        const user = await userRepo.findOne({ where: { id: userId } });
        if (!user || !user.mobile_verified) {
            res.status(400).json({ error: 'Mobile number must be verified before completing registration.' });
            return;
        }
        const { hashPassword } = require('../services/authService');
        user.password_hash = await hashPassword(password);
        user.status = User_1.UserStatus.ACTIVE;
        await userRepo.save(user);
        await (0, audit_1.createAuditLog)({ action: 'REGISTRATION_COMPLETED', entityType: 'user', entityId: user.id });
        res.json({ message: 'Account created successfully. You can now log in.' });
    }
    catch (error) {
        res.status(500).json({ error: 'Failed to complete registration.' });
    }
});
exports.default = router;
//# sourceMappingURL=auth.js.map