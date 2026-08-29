import crypto from 'crypto';
import bcrypt from 'bcryptjs';

/**
 * Generates a cryptographically secure 6-digit OTP.
 */
export function generateOTP(): string {
  // Generate a random number between 100000 and 999999
  const buffer = crypto.randomBytes(4);
  const num = buffer.readUInt32BE(0);
  const otp = 100000 + (num % 900000);
  return otp.toString();
}

/**
 * Hashes an OTP for secure storage using bcrypt.
 */
export async function hashOTP(otp: string): Promise<string> {
  // Using lower rounds for OTP since they're short-lived
  return bcrypt.hash(otp, 8);
}

/**
 * Verifies an OTP against its hash.
 */
export async function verifyOTP(otp: string, hash: string): Promise<boolean> {
  return bcrypt.compare(otp, hash);
}

/**
 * Checks whether an OTP has expired.
 */
export function isOTPExpired(expiresAt: Date): boolean {
  return new Date() > new Date(expiresAt);
}
