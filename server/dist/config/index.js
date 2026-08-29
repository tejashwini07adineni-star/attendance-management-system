"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
exports.config = {
    db: {
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432'),
        name: process.env.DB_NAME || 'attendance_db',
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || 'postgres',
    },
    server: {
        port: parseInt(process.env.PORT || '5000'),
        nodeEnv: process.env.NODE_ENV || 'development',
    },
    jwt: {
        secret: process.env.JWT_SECRET || 'change-this-secret',
        expiry: process.env.JWT_EXPIRY || '24h',
    },
    cors: {
        origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    },
    attendance: {
        otpValiditySeconds: parseInt(process.env.OTP_VALIDITY_SECONDS || '60'),
        sessionDurationMinutes: parseInt(process.env.SESSION_DURATION_MINUTES || '5'),
        defaultGeofenceRadius: parseInt(process.env.DEFAULT_GEOFENCE_RADIUS || '50'),
        minGpsAccuracy: parseInt(process.env.MIN_GPS_ACCURACY || '100'),
        lateThresholdMinutes: parseInt(process.env.LATE_THRESHOLD_MINUTES || '3'),
        minAttendancePercent: parseInt(process.env.MIN_ATTENDANCE_PERCENT || '75'),
    },
    rateLimit: {
        windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000'),
        max: parseInt(process.env.RATE_LIMIT_MAX || '100'),
    },
};
//# sourceMappingURL=index.js.map