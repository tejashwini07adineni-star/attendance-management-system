import { Router, Response } from 'express';
import express from 'express';
import { AuthRequest } from '../middleware/auth';
import { authLimiter } from '../middleware/rateLimiter';
import { login, hashPassword } from '../services/authService';
import { createAuditLog } from '../utils/audit';
import { AppDataSource } from '../config/database';
import { User, UserStatus } from '../models/User';
import { OtpVerification, OtpPurpose } from '../models/OtpVerification';
import { IsNull } from 'typeorm';
import bcrypt from 'bcryptjs';
import { SmsService } from '../services/smsService';

const router = Router();

// POST /api/auth/login
router.post('/login', authLimiter, async (req: AuthRequest, res: Response) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const result = await login(
      username,
      password,
      req.ip || req.socket.remoteAddress,
      req.headers['user-agent']
    );

    res.json(result);
  } catch (error: any) {
    res.status(401).json({ error: error.message || 'Login failed.' });
  }
});

// POST /api/auth/logout
router.post('/logout', async (req: AuthRequest, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader) {
      await createAuditLog({
        action: 'LOGOUT',
        entityType: 'user',
        ipAddress: req.ip || req.socket.remoteAddress,
        userAgent: req.headers['user-agent'],
      });
    }
    res.json({ message: 'Logged out successfully.' });
  } catch {
    res.json({ message: 'Logged out.' });
  }
});

// GET /api/auth/me
router.get('/me', async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    res.json({ user: req.user });
  } catch {
    res.status(500).json({ error: 'Failed to get user info.' });
  }
});

// POST /api/auth/register/initiate
router.post('/register/initiate', async (req: express.Request, res: Response) => {
  try {
    const { username } = req.body;
    if (!username) { res.status(400).json({ error: 'Username (Roll No / ID) is required.' }); return; }

    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ where: { username } });

    if (!user) {
      res.status(401).json({ error: 'You are not authorized to create an account. Please contact your HOD.' });
      return;
    }

    if (user.status === UserStatus.ACTIVE) {
      res.status(400).json({ error: 'Account is already active. Please login.' });
      return;
    }

    if (user.status !== UserStatus.AUTHORIZED && user.status !== UserStatus.PENDING_MOBILE_VERIFICATION) {
      res.status(401).json({ error: 'You are not authorized to create an account. Please contact your HOD.' });
      return;
    }

    res.json({ message: 'Authorized', userId: user.id });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to initiate registration.' });
  }
});

// POST /api/auth/register/send-mobile-otp
router.post('/register/send-mobile-otp', async (req: express.Request, res: Response) => {
  try {
    const { userId, mobileNumber } = req.body;
    if (!userId || !mobileNumber) { res.status(400).json({ error: 'User ID and Mobile Number required.' }); return; }

    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ where: { id: userId } });
    if (!user) { res.status(404).json({ error: 'User not found.' }); return; }

    const otpRepo = AppDataSource.getRepository(OtpVerification);
    
    // Generate 6 digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = await hashPassword(otp);

    const otpVerification = otpRepo.create({
      user_id: user.id,
      mobile_number: mobileNumber,
      recipient: mobileNumber,
      purpose: OtpPurpose.REGISTRATION_OTP,
      otp_hash: otpHash,
      expires_at: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes
    });

    await otpRepo.save(otpVerification);
    await SmsService.sendOtp(mobileNumber, otp);

    await createAuditLog({ action: 'MOBILE_OTP_SENT', entityType: 'user', entityId: user.id, details: { mobileNumber } });

    res.json({ message: 'OTP sent successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to send OTP.' });
  }
});

// POST /api/auth/register/verify-mobile-otp
router.post('/register/verify-mobile-otp', async (req: express.Request, res: Response) => {
  try {
    const { userId, otp } = req.body;
    if (!userId || !otp) { res.status(400).json({ error: 'User ID and OTP required.' }); return; }

    const otpRepo = AppDataSource.getRepository(OtpVerification);
    const otpRecord = await otpRepo.findOne({ 
      where: { 
        user_id: userId, 
        purpose: OtpPurpose.REGISTRATION_OTP,
        verified_at: IsNull() 
      },
      order: { created_at: 'DESC' }
    });

    if (!otpRecord) { res.status(404).json({ error: 'No active registration OTP found. Please request a new one.' }); return; }
    
    if (new Date() > new Date(otpRecord.expires_at)) {
      res.status(400).json({ error: 'OTP has expired. Please request a new OTP.' });
      return;
    }

    if (otpRecord.attempt_count >= 3) {
      res.status(400).json({ error: 'Too many OTP attempts. Please request a new OTP.' });
      return;
    }

    const isValid = await bcrypt.compare(otp, otpRecord.otp_hash);
    
    if (!isValid) {
      otpRecord.attempt_count += 1;
      await otpRepo.save(otpRecord);
      res.status(400).json({ error: 'Invalid OTP. Please try again.' });
      return;
    }

    otpRecord.verified_at = new Date();
    await otpRepo.save(otpRecord);

    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ where: { id: userId } });
    if (user) {
      user.mobile_number = otpRecord.mobile_number;
      user.mobile_verified = true;
      user.status = UserStatus.PENDING_MOBILE_VERIFICATION;
      await userRepo.save(user);
    }

    await createAuditLog({ action: 'MOBILE_VERIFIED', entityType: 'user', entityId: userId });

    res.json({ message: 'Mobile number verified successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to verify OTP.' });
  }
});

// POST /api/auth/register/complete
router.post('/register/complete', async (req: express.Request, res: Response) => {
  try {
    const { userId, password } = req.body;
    if (!userId || !password) { res.status(400).json({ error: 'User ID and Password required.' }); return; }

    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ where: { id: userId } });

    if (!user || !user.mobile_verified) {
      res.status(400).json({ error: 'Mobile number must be verified before completing registration.' });
      return;
    }

    user.password_hash = await hashPassword(password);
    user.status = UserStatus.ACTIVE;
    await userRepo.save(user);

    await createAuditLog({ action: 'REGISTRATION_COMPLETED', entityType: 'user', entityId: user.id });

    res.json({ message: 'Account created successfully. You can now log in.' });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to complete registration.' });
  }
});

// ==========================================
// FORGOT PASSWORD WORKFLOW
// ==========================================

// POST /api/auth/forgot-password/initiate
router.post('/forgot-password/initiate', authLimiter, async (req: express.Request, res: Response) => {
  try {
    const inputIdentifier = req.body.identifier || req.body.usernameOrEmail || req.body.username || req.body.email;
    if (!inputIdentifier || typeof inputIdentifier !== 'string') {
      res.status(400).json({ error: 'Email or Username is required.' });
      return;
    }
    const identifier = inputIdentifier.trim();

    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({
      where: [{ email: identifier }, { username: identifier }]
    });

    if (!user || user.status !== UserStatus.ACTIVE) {
      // Don't leak whether user exists
      res.json({ message: 'If an account exists with this credential, a password reset code has been sent.' });
      return;
    }

    const destination = user.email || user.mobile_number || identifier;
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = await hashPassword(otp);

    const otpRepo = AppDataSource.getRepository(OtpVerification);
    const otpVerification = otpRepo.create({
      user_id: user.id,
      recipient: destination,
      mobile_number: user.mobile_number || '',
      purpose: OtpPurpose.PASSWORD_RESET_OTP,
      otp_hash: otpHash,
      expires_at: new Date(Date.now() + 10 * 60 * 1000), // 10 minutes
    });
    await otpRepo.save(otpVerification);

    if (user.mobile_number) {
      await SmsService.sendOtp(user.mobile_number, otp);
    } else {
      console.log(`\n======================================================`);
      console.log(`[PASSWORD RESET] 📧 Code sent to ${destination}: ${otp}`);
      console.log(`======================================================\n`);
    }

    await createAuditLog({
      action: 'PASSWORD_RESET_INITIATED',
      entityType: 'user',
      entityId: user.id,
      ipAddress: req.ip || req.socket.remoteAddress
    });

    res.json({
      message: 'Password reset code sent successfully.',
      userId: user.id,
      destination: destination ? destination.replace(/^(.)(.*)(.@.*)$/, '$1***$3') : undefined
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed to initiate password reset.' });
  }
});

// POST /api/auth/forgot-password/verify-otp
router.post('/forgot-password/verify-otp', async (req: express.Request, res: Response) => {
  try {
    const { userId, otp } = req.body;
    if (!userId || !otp) {
      res.status(400).json({ error: 'User ID and OTP are required.' });
      return;
    }

    const otpRepo = AppDataSource.getRepository(OtpVerification);
    const otpRecord = await otpRepo.findOne({
      where: {
        user_id: userId,
        purpose: OtpPurpose.PASSWORD_RESET_OTP,
        verified_at: IsNull()
      },
      order: { created_at: 'DESC' }
    });

    if (!otpRecord) {
      res.status(404).json({ error: 'No active password reset code found. Please request a new code.' });
      return;
    }

    if (new Date() > new Date(otpRecord.expires_at)) {
      res.status(400).json({ error: 'Reset code has expired. Please request a new one.' });
      return;
    }

    if (otpRecord.attempt_count >= 3) {
      res.status(400).json({ error: 'Too many incorrect attempts. Please request a new code.' });
      return;
    }

    const isValid = await bcrypt.compare(otp, otpRecord.otp_hash);
    if (!isValid) {
      otpRecord.attempt_count += 1;
      await otpRepo.save(otpRecord);
      res.status(400).json({ error: 'Invalid verification code.' });
      return;
    }

    otpRecord.verified_at = new Date();
    await otpRepo.save(otpRecord);

    await createAuditLog({ action: 'PASSWORD_RESET_OTP_VERIFIED', entityType: 'user', entityId: userId });

    res.json({ message: 'Code verified successfully.' });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to verify reset code.' });
  }
});

// POST /api/auth/forgot-password/reset
router.post('/forgot-password/reset', async (req: express.Request, res: Response) => {
  try {
    const { userId, otp, newPassword } = req.body;
    if (!userId || !otp || !newPassword) {
      res.status(400).json({ error: 'User ID, OTP, and new password are required.' });
      return;
    }

    if (newPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }

    const otpRepo = AppDataSource.getRepository(OtpVerification);
    const otpRecord = await otpRepo.findOne({
      where: {
        user_id: userId,
        purpose: OtpPurpose.PASSWORD_RESET_OTP,
      },
      order: { created_at: 'DESC' }
    });

    if (!otpRecord) {
      res.status(400).json({ error: 'Invalid or missing password reset verification.' });
      return;
    }

    // Verify OTP matching
    const isOtpValid = await bcrypt.compare(otp, otpRecord.otp_hash);
    if (!isOtpValid) {
      res.status(400).json({ error: 'Invalid verification code.' });
      return;
    }

    const userRepo = AppDataSource.getRepository(User);
    const user = await userRepo.findOne({ where: { id: userId } });
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    user.password_hash = await hashPassword(newPassword);
    await userRepo.save(user);

    otpRecord.verified_at = new Date();
    await otpRepo.save(otpRecord);

    await createAuditLog({
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'user',
      entityId: user.id,
      ipAddress: req.ip || req.socket.remoteAddress
    });

    res.json({ message: 'Password has been reset successfully. You can now log in.' });
  } catch (error: any) {
    res.status(500).json({ error: 'Failed to reset password.' });
  }
});

export default router;

