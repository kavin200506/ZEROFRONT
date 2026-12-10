import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { verifyCsrf } from '../../middleware/csrf.middleware.js';
import { requireRole } from '../../middleware/rbac.middleware.js';
import { getOverview, setUserBan } from './admin.controller.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get('/overview', getOverview);
adminRouter.patch('/users/:userId/ban', verifyCsrf, setUserBan);
