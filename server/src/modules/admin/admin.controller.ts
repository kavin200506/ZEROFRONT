import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { BattleRoomModel } from '../../models/battleRoom.model.js';
import { ScenarioModel } from '../../models/scenario.model.js';
import { UserModel } from '../../models/user.model.js';
import { disconnectUserSockets } from '../../socket/index.js';
import { AppError } from '../../utils/appError.js';
import { revokeAllUserSessions, serializeUser } from '../auth/auth.service.js';
import { serializeBattleRoom } from '../rooms/rooms.service.js';
import { serializeScenario } from '../scenarios/scenarios.service.js';

const banSchema = z.object({
  isBanned: z.boolean()
});

export async function getOverview(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const [users, rooms, scenarios] = await Promise.all([
      UserModel.find().sort({ createdAt: -1 }).limit(100),
      BattleRoomModel.find({
        status: { $in: ['lobby', 'provisioning', 'active'] }
      }).sort({ createdAt: -1 }),
      ScenarioModel.find().sort({ createdAt: 1 })
    ]);

    res.json({
      maxConcurrentRooms: env.MAX_CONCURRENT_ROOMS,
      activeProvisionedRooms: rooms.filter((r) =>
        ['provisioning', 'active'].includes(r.status)
      ).length,
      users: users.map(serializeUser),
      rooms: await Promise.all(rooms.map(serializeBattleRoom)),
      scenarios: scenarios.map(serializeScenario)
    });
  } catch (err) {
    next(err);
  }
}

export async function setUserBan(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = banSchema.parse(req.body);
    const targetUserId = String(req.params.userId);
    if (targetUserId === req.auth!.user._id.toString()) {
      throw AppError.badRequest('Administrators cannot ban themselves');
    }

    const user = await UserModel.findByIdAndUpdate(
      targetUserId,
      { $set: { isBanned: parsed.isBanned } },
      { new: true }
    );
    if (!user) {
      throw AppError.notFound('User not found');
    }

    if (parsed.isBanned) {
      await revokeAllUserSessions(targetUserId);
      disconnectUserSockets(targetUserId);
    }

    res.json({ user: serializeUser(user) });
  } catch (err) {
    next(err);
  }
}
