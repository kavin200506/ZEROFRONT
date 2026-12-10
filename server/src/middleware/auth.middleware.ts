import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { SessionModel, type SessionDocument } from '../models/session.model.js';
import { UserModel, type UserDocument } from '../models/user.model.js';
import { AppError } from '../utils/appError.js';

export interface AccessTokenPayload {
  sub: string;
  jti: string;
  role: 'student' | 'admin';
}

export interface AuthContext {
  user: UserDocument;
  session: SessionDocument;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export const ACCESS_COOKIE_NAME = 'zf_access';
export const CSRF_COOKIE_NAME = 'zf_csrf';

export async function authenticateTokenString(token: string): Promise<AuthContext> {
  let payload: AccessTokenPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET) as AccessTokenPayload;
  } catch {
    throw AppError.unauthorized('Invalid or expired authentication token');
  }

  if (!payload?.sub || !payload?.jti) {
    throw AppError.unauthorized('Malformed authentication token');
  }

  const session = await SessionModel.findOne({
    tokenId: payload.jti,
    userId: payload.sub,
    isRevoked: false,
    expiresAt: { $gt: new Date() }
  });

  if (!session) {
    throw AppError.unauthorized('Session expired or revoked');
  }

  const user = await UserModel.findById(payload.sub);
  if (!user) {
    throw AppError.unauthorized('User account no longer exists');
  }
  if (user.isBanned) {
    throw AppError.forbidden('Account is suspended');
  }

  return { user, session };
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;
    if (!token) {
      throw AppError.unauthorized('Authentication cookie missing');
    }

    req.auth = await authenticateTokenString(token);
    next();
  } catch (err) {
    next(err);
  }
}
