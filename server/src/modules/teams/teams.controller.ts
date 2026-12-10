import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  createTeam,
  getMyTeam,
  joinTeamByCode,
  leaveCurrentTeam
} from './teams.service.js';

const createTeamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Team name must be at least 3 characters')
    .max(32, 'Team name must be at most 32 characters')
});

const joinTeamSchema = z.object({
  inviteCode: z.string().trim().min(4).max(16)
});

export async function create(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = createTeamSchema.parse(req.body);
    const team = await createTeam(req.auth!.user._id.toString(), parsed.name);
    res.status(201).json({ team });
  } catch (err) {
    next(err);
  }
}

export async function join(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = joinTeamSchema.parse(req.body);
    const team = await joinTeamByCode(
      req.auth!.user._id.toString(),
      parsed.inviteCode
    );
    res.json({ team });
  } catch (err) {
    next(err);
  }
}

export async function myTeam(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const team = await getMyTeam(req.auth!.user._id.toString());
    res.json({ team });
  } catch (err) {
    next(err);
  }
}

export async function leave(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await leaveCurrentTeam(req.auth!.user._id.toString());
    res.json({ message: 'Left team successfully' });
  } catch (err) {
    next(err);
  }
}
