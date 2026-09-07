import 'reflect-metadata';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import http from 'http';
import { config } from './config';
import { AppDataSource } from './config/database';
import { globalLimiter } from './middleware/rateLimiter';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { authenticate } from './middleware/auth';
import { setupWebSocket } from './websocket';
import { autoExpireSessions } from './services/attendanceService';
import { ensureClassSchedules } from './seeds/seedSchedules';

// Routes
import authRoutes from './routes/auth';
import attendanceRoutes from './routes/attendance';
import studentRoutes from './routes/students';
import facultyRoutes from './routes/faculty';
import crudRoutes from './routes/crud';

const app = express();

// Security middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));
app.use(cors({
  origin: config.cors.origin,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(globalLimiter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Auth routes (no auth middleware)
app.use('/api/auth', authRoutes);

// Protected routes
app.use('/api/attendance', authenticate, attendanceRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/faculty', facultyRoutes);
app.use('/api', authenticate, crudRoutes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Create HTTP server for both Express and WebSocket
const server = http.createServer(app);

// Setup WebSocket
setupWebSocket(server);

// Auto-expire sessions every 30 seconds
setInterval(async () => {
  try {
    await autoExpireSessions();
  } catch (error) {
    console.error('Auto-expire sessions error:', error);
  }
}, 30000);

// Start server
async function startServer() {
  try {
    await AppDataSource.initialize();
    console.log('📦 Database connected successfully');

    // Auto-seed class schedules if missing
    await ensureClassSchedules();

    server.listen(config.server.port, () => {
      console.log(`🚀 Server running on port ${config.server.port}`);
      console.log(`📡 WebSocket available at ws://localhost:${config.server.port}/ws`);
      console.log(`🌍 Environment: ${config.server.nodeEnv}`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

startServer();

export default app;
