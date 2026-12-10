import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@zerofront/shared';
import { AppError } from '../utils/appError.js';

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(AppError.unauthorized());
      return;
    }

    if (!allowedRoles.includes(req.auth.user.role)) {
      next(AppError.forbidden('You do not have permission to perform this action'));
      return;
    }

    next();
  };
}
