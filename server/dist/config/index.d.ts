export declare const config: {
    db: {
        host: string;
        port: number;
        name: string;
        user: string;
        password: string;
    };
    server: {
        port: number;
        nodeEnv: string;
    };
    jwt: {
        secret: string;
        expiry: string;
    };
    cors: {
        origin: string;
    };
    attendance: {
        otpValiditySeconds: number;
        sessionDurationMinutes: number;
        defaultGeofenceRadius: number;
        minGpsAccuracy: number;
        lateThresholdMinutes: number;
        minAttendancePercent: number;
    };
    rateLimit: {
        windowMs: number;
        max: number;
    };
};
//# sourceMappingURL=index.d.ts.map