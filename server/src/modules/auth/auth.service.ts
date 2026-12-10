import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { AuthUser } from '@zerofront/shared';
import { env } from '../../config/env.js';
import { SessionModel } from '../../models/session.model.js';
import { UserModel, type UserDocument } from '../../models/user.model.js';
import { AppError } from '../../utils/appError.js';
import { randomHex } from '../../utils/crypto.js';

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 6 : 12;
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export function serializeUser(user: UserDocument): AuthUser {
  return {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
    role: user.role,
    teamId: user.teamId ? user.teamId.toString() : null,
    isBanned: user.isBanned,
    stats: {
      battlesPlayed: user.stats?.battlesPlayed ?? 0,
      wins: user.stats?.wins ?? 0,
      totalRedPoints: user.stats?.totalRedPoints ?? 0,
      totalBluePoints: user.stats?.totalBluePoints ?? 0
    }
  };
}

async function createSessionAndToken(
  user: UserDocument,
  userAgent: string
): Promise<{ token: string; csrfSecret: string; expiresAt: Date }> {
  const tokenId = crypto.randomUUID();
  const csrfSecret = randomHex(32);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await SessionModel.create({
    userId: user._id,
    tokenId,
    csrfSecret,
    isRevoked: false,
    userAgent: userAgent.slice(0, 200),
    expiresAt
  });

  const token = jwt.sign(
    {
      sub: user._id.toString(),
      jti: tokenId,
      role: user.role
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );

  return { token, csrfSecret, expiresAt };
}

export async function registerStudent(input: {
  username: string;
  email: string;
  password: string;
  userAgent: string;
}) {
  const normalizedUsername = input.username.trim().toLowerCase();
  const normalizedEmail = input.email.trim().toLowerCase();

  const existing = await UserModel.findOne({
    $or: [{ username: normalizedUsername }, { email: normalizedEmail }]
  });
  if (existing) {
    throw AppError.conflict('Username or email is already registered');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  // Role is hardcoded to 'student' to prevent privilege escalation via mass assignment.
  const user = await UserModel.create({
    username: normalizedUsername,
    email: normalizedEmail,
    passwordHash,
    role: 'student'
  });

  const sessionData = await createSessionAndToken(user, input.userAgent);
  return { user: serializeUser(user), ...sessionData };
}

export async function loginUser(input: {
  identifier: string;
  password: string;
  userAgent: string;
}) {
  const normalized = input.identifier.trim().toLowerCase();
  const user = await UserModel.findOne({
    $or: [{ email: normalized }, { username: normalized }]
  }).select('+passwordHash');

  if (!user) {
    throw AppError.unauthorized('Invalid credentials');
  }

  if (user.isBanned) {
    throw AppError.forbidden('Account is suspended');
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw AppError.unauthorized('Invalid credentials');
  }

  const sessionData = await createSessionAndToken(user, input.userAgent);
  return { user: serializeUser(user), ...sessionData };
}

export async function revokeSession(tokenId: string): Promise<void> {
  await SessionModel.updateOne({ tokenId }, { $set: { isRevoked: true } });
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await SessionModel.updateMany({ userId }, { $set: { isRevoked: true } });
}
