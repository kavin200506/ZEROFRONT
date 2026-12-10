import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { verifyCsrf, verifyOrigin } from '../../middleware/csrf.middleware.js';
import { authRateLimiter } from '../../middleware/rateLimit.middleware.js';
import { getCsrfToken, login, logout, me, register } from './auth.controller.js';

export const authRouter = Router();

authRouter.get('/csrf', getCsrfToken);
authRouter.post('/register', authRateLimiter, verifyOrigin, register);
authRouter.post('/login', authRateLimiter, verifyOrigin, login);
authRouter.post('/logout', requireAuth, verifyCsrf, logout);
authRouter.get('/me', requireAuth, me);
