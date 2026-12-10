import type { NextFunction, Request, Response } from 'express';
import { ErrorCodes } from '@zerofront/shared';
import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';
import { timingSafeEqualStrings } from '../utils/crypto.js';
import { CSRF_COOKIE_NAME } from './auth.middleware.js';

function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>();
  try {
    allowed.add(new URL(env.FRONTEND_URL).origin);
  } catch {
    allowed.add(env.FRONTEND_URL);
  }
  if (env.NODE_ENV !== 'production') {
    allowed.add(`http://localhost:${env.PORT}`);
    allowed.add(`http://127.0.0.1:${env.PORT}`);
  }
  return allowed;
}

export function isAllowedOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) {
    return false;
  }
  return getAllowedOrigins().has(originHeader);
}

export function verifyOrigin(req: Request, _res: Response, next: NextFunction): void {
  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');
  const allowed = getAllowedOrigins();

  if (originHeader) {
    if (!allowed.has(originHeader)) {
      next(AppError.forbidden('Request Origin is not allowed', ErrorCodes.ORIGIN_INVALID));
      return;
    }
    next();
    return;
  }

  if (refererHeader) {
    try {
      const refOrigin = new URL(refererHeader).origin;
      if (!allowed.has(refOrigin)) {
        next(AppError.forbidden('Request Referer is not allowed', ErrorCodes.ORIGIN_INVALID));
        return;
      }
    } catch {
      next(AppError.forbidden('Invalid Referer header', ErrorCodes.ORIGIN_INVALID));
      return;
    }
  }

  next();
}

export function verifyCsrf(req: Request, _res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  verifyOrigin(req, _res, (originErr) => {
    if (originErr) {
      next(originErr);
      return;
    }

    if (!req.auth) {
      next(AppError.unauthorized());
      return;
    }

    const headerToken = req.get('x-csrf-token');
    if (!headerToken) {
      next(AppError.forbidden('Missing X-CSRF-Token header', ErrorCodes.CSRF_INVALID));
      return;
    }

    const sessionSecret = req.auth.session.csrfSecret;
    if (!timingSafeEqualStrings(headerToken, sessionSecret)) {
      next(AppError.forbidden('Invalid CSRF token', ErrorCodes.CSRF_INVALID));
      return;
    }

    const cookieToken = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
    if (cookieToken && !timingSafeEqualStrings(cookieToken, sessionSecret)) {
      next(AppError.forbidden('CSRF cookie mismatch', ErrorCodes.CSRF_INVALID));
      return;
    }

    next();
  });
}
