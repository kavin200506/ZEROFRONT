import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { verifyCsrf } from '../../middleware/csrf.middleware.js';
import { requireRole } from '../../middleware/rbac.middleware.js';
import { getBySlug, list, update } from './scenarios.controller.js';

export const scenariosRouter = Router();

scenariosRouter.use(requireAuth);

scenariosRouter.get('/', list);
scenariosRouter.get('/:slug', getBySlug);
scenariosRouter.patch('/:id', requireRole('admin'), verifyCsrf, update);
