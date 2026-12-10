import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { verifyCsrf } from '../../middleware/csrf.middleware.js';
import { mutationRateLimiter } from '../../middleware/rateLimit.middleware.js';
import { create, join, leave, myTeam } from './teams.controller.js';

export const teamsRouter = Router();

teamsRouter.use(requireAuth);

teamsRouter.get('/my', myTeam);
teamsRouter.post('/', mutationRateLimiter, verifyCsrf, create);
teamsRouter.post('/join', mutationRateLimiter, verifyCsrf, join);
teamsRouter.post('/leave', mutationRateLimiter, verifyCsrf, leave);
