import rateLimit from 'express-rate-limit';
import { ErrorCodes } from '@zerofront/shared';
import { env } from '../config/env.js';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: ErrorCodes.RATE_LIMITED,
      message: 'Too many authentication attempts. Please try again later.'
    }
  }
});

export const mutationRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: env.NODE_ENV === 'test' ? 1000 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: ErrorCodes.RATE_LIMITED,
      message: 'Too many requests. Please slow down.'
    }
  }
});
