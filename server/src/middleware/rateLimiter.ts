import rateLimit from 'express-rate-limit';
import { config } from '../config';

// Global rate limiter
export const globalLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  message: {
    error: 'Too many requests. Please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Auth endpoints rate limiter (stricter in production)
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: config.server.nodeEnv === 'development' ? 100 : 10,
  message: {
    error: 'Too many login attempts. Please try again after 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// OTP verification rate limiter (prevent brute force)
export const otpLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: config.server.nodeEnv === 'development' ? 50 : 5,
  message: {
    error: 'Too many OTP attempts. Please wait before trying again.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});
