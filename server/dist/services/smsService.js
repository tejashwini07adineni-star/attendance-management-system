"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SmsService = void 0;
const config_1 = require("../config");
class SmsService {
    /**
     * Sends an OTP to a mobile number.
     * In development mode with OTP_DEV_MODE=true, it logs the OTP to the console safely.
     */
    static async sendOtp(phoneNumber, otp) {
        const isDev = config_1.config.server.nodeEnv === 'development';
        const isDevModeEnabled = process.env.OTP_DEV_MODE === 'true';
        if (isDev && isDevModeEnabled) {
            console.log(`\n======================================================`);
            console.log(`[DEV MODE] 📱 SMS INTERCEPTED`);
            console.log(`To: ${phoneNumber}`);
            console.log(`Message: Your AttendEase verification code is ${otp}. It will expire in 5 minutes.`);
            console.log(`======================================================\n`);
            return;
        }
        // Production implementation would use AWS SNS, Twilio, MessageBird, etc.
        const apiKey = process.env.SMS_API_KEY;
        if (!apiKey) {
            console.warn(`[SMS Service] Warning: SMS_API_KEY not configured. Failed to send OTP to ${phoneNumber}`);
            throw new Error('SMS service is not configured properly.');
        }
        console.log(`Sending SMS to ${phoneNumber} via provider...`);
        // Mocking the real provider call for the scaffolded architecture
    }
}
exports.SmsService = SmsService;
//# sourceMappingURL=smsService.js.map