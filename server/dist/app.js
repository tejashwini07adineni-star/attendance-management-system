"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("reflect-metadata");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const http_1 = __importDefault(require("http"));
const config_1 = require("./config");
const database_1 = require("./config/database");
const rateLimiter_1 = require("./middleware/rateLimiter");
const errorHandler_1 = require("./middleware/errorHandler");
const auth_1 = require("./middleware/auth");
const websocket_1 = require("./websocket");
const attendanceService_1 = require("./services/attendanceService");
// Routes
const auth_2 = __importDefault(require("./routes/auth"));
const attendance_1 = __importDefault(require("./routes/attendance"));
const students_1 = __importDefault(require("./routes/students"));
const faculty_1 = __importDefault(require("./routes/faculty"));
const crud_1 = __importDefault(require("./routes/crud"));
const app = (0, express_1.default)();
// Security middleware
app.use((0, helmet_1.default)({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
app.use((0, cors_1.default)({
    origin: config_1.config.cors.origin,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true }));
app.use(rateLimiter_1.globalLimiter);
// Health check
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
// Auth routes (no auth middleware)
app.use('/api/auth', auth_2.default);
// Protected routes
app.use('/api/attendance', auth_1.authenticate, attendance_1.default);
app.use('/api/students', students_1.default);
app.use('/api/faculty', faculty_1.default);
app.use('/api', auth_1.authenticate, crud_1.default);
// Error handling
app.use(errorHandler_1.notFoundHandler);
app.use(errorHandler_1.errorHandler);
// Create HTTP server for both Express and WebSocket
const server = http_1.default.createServer(app);
// Setup WebSocket
(0, websocket_1.setupWebSocket)(server);
// Auto-expire sessions every 30 seconds
setInterval(async () => {
    try {
        await (0, attendanceService_1.autoExpireSessions)();
    }
    catch (error) {
        console.error('Auto-expire sessions error:', error);
    }
}, 30000);
// Start server
async function startServer() {
    try {
        await database_1.AppDataSource.initialize();
        console.log('📦 Database connected successfully');
        server.listen(config_1.config.server.port, () => {
            console.log(`🚀 Server running on port ${config_1.config.server.port}`);
            console.log(`📡 WebSocket available at ws://localhost:${config_1.config.server.port}/ws`);
            console.log(`🌍 Environment: ${config_1.config.server.nodeEnv}`);
        });
    }
    catch (error) {
        console.error('❌ Failed to start server:', error);
        process.exit(1);
    }
}
startServer();
exports.default = app;
//# sourceMappingURL=app.js.map