import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import {
  ACCESS_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  authenticateTokenString
} from '../../middleware/auth.middleware.js';
import { disconnectUserSockets } from '../../socket/index.js';
import { randomHex } from '../../utils/crypto.js';
import {
  loginUser,
  registerStudent,
  revokeSession,
  serializeUser
} from './auth.service.js';

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(24, 'Username must be at most 24 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers, and _'),
  email: z.string().trim().email('Valid email required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters')
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Username or email is required'),
  password: z.string().min(1, 'Password is required')
});

function setAuthCookies(
  res: Response,
  token: string,
  csrfSecret: string,
  expiresAt: Date
): void {
  res.cookie(ACCESS_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    expires: expiresAt,
    path: '/'
  });

  res.cookie(CSRF_COOKIE_NAME, csrfSecret, {
    httpOnly: false,
    sameSite: 'lax',
    secure: env.COOKIE_SECURE,
    expires: expiresAt,
    path: '/'
  });
}

export async function getCsrfToken(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;
    if (token) {
      try {
        const auth = await authenticateTokenString(token);
        res.cookie(CSRF_COOKIE_NAME, auth.session.csrfSecret, {
          httpOnly: false,
          sameSite: 'lax',
          secure: env.COOKIE_SECURE,
          expires: auth.session.expiresAt,
          path: '/'
        });
        res.json({ csrfToken: auth.session.csrfSecret });
        return;
      } catch {
        // Fall through to pre-auth token when cookie is invalid or expired.
      }
    }

    const preAuthCsrf = randomHex(24);
    res.cookie(CSRF_COOKIE_NAME, preAuthCsrf, {
      httpOnly: false,
      sameSite: 'lax',
      secure: env.COOKIE_SECURE,
      path: '/'
    });
    res.json({ csrfToken: preAuthCsrf });
  } catch (err) {
    next(err);
  }
}

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = registerSchema.parse(req.body);
    const result = await registerStudent({
      ...parsed,
      userAgent: req.get('user-agent') ?? 'unknown'
    });

    setAuthCookies(res, result.token, result.csrfSecret, result.expiresAt);
    res.status(201).json({
      user: result.user,
      csrfToken: result.csrfSecret
    });
  } catch (err) {
    next(err);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = loginSchema.parse(req.body);
    const result = await loginUser({
      ...parsed,
      userAgent: req.get('user-agent') ?? 'unknown'
    });

    setAuthCookies(res, result.token, result.csrfSecret, result.expiresAt);
    res.json({
      user: result.user,
      csrfToken: result.csrfSecret
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (req.auth) {
      await revokeSession(req.auth.session.tokenId);
      disconnectUserSockets(req.auth.user._id.toString());
    }
    res.clearCookie(ACCESS_COOKIE_NAME, { path: '/' });
    res.clearCookie(CSRF_COOKIE_NAME, { path: '/' });
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
}

export function me(req: Request, res: Response): void {
  res.json({
    user: serializeUser(req.auth!.user),
    csrfToken: req.auth!.session.csrfSecret
  });
}
