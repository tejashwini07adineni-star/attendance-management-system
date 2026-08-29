/**
 * Generates a cryptographically secure 6-digit OTP.
 */
export declare function generateOTP(): string;
/**
 * Hashes an OTP for secure storage using bcrypt.
 */
export declare function hashOTP(otp: string): Promise<string>;
/**
 * Verifies an OTP against its hash.
 */
export declare function verifyOTP(otp: string, hash: string): Promise<boolean>;
/**
 * Checks whether an OTP has expired.
 */
export declare function isOTPExpired(expiresAt: Date): boolean;
//# sourceMappingURL=otp.d.ts.map