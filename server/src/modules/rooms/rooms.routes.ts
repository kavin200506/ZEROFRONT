import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { verifyCsrf } from '../../middleware/csrf.middleware.js';
import { mutationRateLimiter } from '../../middleware/rateLimit.middleware.js';
import { create, getById, join, list, toggleReady } from './rooms.controller.js';

export const roomsRouter = Router();

roomsRouter.use(requireAuth);

roomsRouter.get('/', list);
roomsRouter.post('/', mutationRateLimiter, verifyCsrf, create);
roomsRouter.post('/join', mutationRateLimiter, verifyCsrf, join);
roomsRouter.get('/:roomId', getById);
roomsRouter.patch('/:roomId/ready', mutationRateLimiter, verifyCsrf, toggleReady);
