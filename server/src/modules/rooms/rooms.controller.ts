import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  createBattleRoom,
  getBattleRoomForUser,
  joinBattleRoom,
  listRooms,
  setParticipantReady
} from './rooms.service.js';

const createRoomSchema = z.object({
  title: z.string().trim().min(3).max(64),
  scenarioId: z.string().min(1),
  mode: z.enum(['team_vs_team', 'solo_blue_bot']).default('team_vs_team'),
  side: z.enum(['red', 'blue']).optional(),
  durationMinutes: z.number().int().min(5).max(180).optional()
});

const joinRoomSchema = z.object({
  roomCode: z.string().trim().min(4).max(12),
  side: z.enum(['red', 'blue'])
});

const readySchema = z.object({
  isReady: z.boolean()
});

export async function list(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rooms = await listRooms(req.auth!.user);
    res.json({ rooms });
  } catch (err) {
    next(err);
  }
}

export async function create(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = createRoomSchema.parse(req.body);
    const room = await createBattleRoom(req.auth!.user, parsed);
    res.status(201).json({ room });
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
    const parsed = joinRoomSchema.parse(req.body);
    const room = await joinBattleRoom(
      req.auth!.user,
      parsed.roomCode,
      parsed.side
    );
    res.json({ room });
  } catch (err) {
    next(err);
  }
}

export async function getById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const room = await getBattleRoomForUser(
      req.auth!.user,
      String(req.params.roomId)
    );
    res.json({ room });
  } catch (err) {
    next(err);
  }
}

export async function toggleReady(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = readySchema.parse(req.body);
    const room = await setParticipantReady(
      req.auth!.user,
      String(req.params.roomId),
      parsed.isReady
    );
    res.json({ room });
  } catch (err) {
    next(err);
  }
}
