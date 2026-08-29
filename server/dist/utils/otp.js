"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateOTP = generateOTP;
exports.hashOTP = hashOTP;
exports.verifyOTP = verifyOTP;
exports.isOTPExpired = isOTPExpired;
const crypto_1 = __importDefault(require("crypto"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
/**
 * Generates a cryptographically secure 6-digit OTP.
 */
function generateOTP() {
    // Generate a random number between 100000 and 999999
    const buffer = crypto_1.default.randomBytes(4);
    const num = buffer.readUInt32BE(0);
    const otp = 100000 + (num % 900000);
    return otp.toString();
}
/**
 * Hashes an OTP for secure storage using bcrypt.
 */
async function hashOTP(otp) {
    // Using lower rounds for OTP since they're short-lived
    return bcryptjs_1.default.hash(otp, 8);
}
/**
 * Verifies an OTP against its hash.
 */
async function verifyOTP(otp, hash) {
    return bcryptjs_1.default.compare(otp, hash);
}
/**
 * Checks whether an OTP has expired.
 */
function isOTPExpired(expiresAt) {
    return new Date() > new Date(expiresAt);
}
//# sourceMappingURL=otp.js.map