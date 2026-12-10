import {
  ErrorCodes,
  type BattleRoomSummary,
  type CreateRoomPayload,
  type TeamSide
} from '@zerofront/shared';
import { env } from '../../config/env.js';
import {
  BattleRoomModel,
  type BattleRoomDocument
} from '../../models/battleRoom.model.js';
import { ScenarioModel, type ScenarioDocument } from '../../models/scenario.model.js';
import type { UserDocument } from '../../models/user.model.js';
import { emitRoomState } from '../../socket/index.js';
import { AppError } from '../../utils/appError.js';
import { generateShortCode } from '../../utils/crypto.js';

const MAX_PLAYERS_PER_SIDE = 4;

export async function serializeBattleRoom(
  room: BattleRoomDocument
): Promise<BattleRoomSummary> {
  const scenario = (await ScenarioModel.findById(room.scenarioId).lean()) as
    | ScenarioDocument
    | null;

  return {
    id: room._id.toString(),
    roomCode: room.roomCode,
    title: room.title,
    scenarioId: room.scenarioId.toString(),
    scenarioTitle: scenario?.title ?? 'Unknown Scenario',
    scenarioSlug: scenario?.slug ?? 'unknown',
    createdBy: room.createdBy.toString(),
    mode: room.mode,
    isOfficial: room.isOfficial,
    status: room.status,
    participants: room.participants.map((p) => ({
      userId: p.userId.toString(),
      username: p.username,
      side: p.side,
      isReady: p.isReady,
      joinedAt: p.joinedAt.toISOString()
    })),
    scores: {
      red: room.scores?.red ?? 0,
      blue: room.scores?.blue ?? 0,
      slaUptimePercent: room.scores?.slaUptimePercent ?? 100,
      slaChecksTotal: room.scores?.slaChecksTotal ?? 0,
      slaChecksPassed: room.scores?.slaChecksPassed ?? 0
    },
    winner: room.winner ?? null,
    durationMinutes: room.durationMinutes,
    startedAt: room.startedAt ? room.startedAt.toISOString() : null,
    expiresAt: room.expiresAt ? room.expiresAt.toISOString() : null,
    endedAt: room.endedAt ? room.endedAt.toISOString() : null,
    createdAt: room.createdAt.toISOString()
  };
}

export async function listRooms(user: UserDocument): Promise<BattleRoomSummary[]> {
  const filter =
    user.role === 'admin'
      ? { status: { $in: ['lobby', 'provisioning', 'active'] } }
      : {
          $or: [
            { status: 'lobby' },
            { 'participants.userId': user._id }
          ]
        };

  const rooms = await BattleRoomModel.find(filter)
    .sort({ createdAt: -1 })
    .limit(50);
  return Promise.all(rooms.map(serializeBattleRoom));
}

export async function createBattleRoom(
  user: UserDocument,
  payload: CreateRoomPayload & { side?: TeamSide }
): Promise<BattleRoomSummary> {
  const scenario = await ScenarioModel.findById(payload.scenarioId);
  if (!scenario || (!scenario.isEnabled && user.role !== 'admin')) {
    throw AppError.notFound('Selected scenario is unavailable');
  }

  const activeCount = await BattleRoomModel.countDocuments({
    status: { $in: ['provisioning', 'active'] }
  });
  if (activeCount >= env.MAX_CONCURRENT_ROOMS) {
    throw new AppError(
      409,
      ErrorCodes.CAPACITY_REACHED,
      `Maximum concurrent active rooms (${env.MAX_CONCURRENT_ROOMS}) reached`
    );
  }

  let roomCode = generateShortCode(6);
  while (await BattleRoomModel.exists({ roomCode })) {
    roomCode = generateShortCode(6);
  }

  const initialSide: TeamSide =
    payload.mode === 'solo_blue_bot' ? 'blue' : (payload.side ?? 'red');

  const room = await BattleRoomModel.create({
    roomCode,
    title: payload.title.trim(),
    scenarioId: scenario._id,
    createdBy: user._id,
    mode: payload.mode,
    isOfficial: user.role === 'admin',
    status: 'lobby',
    durationMinutes: payload.durationMinutes ?? scenario.defaultDurationMinutes,
    participants: [
      {
        userId: user._id,
        username: user.username,
        side: initialSide,
        isReady: false,
        joinedAt: new Date()
      }
    ]
  });

  return serializeBattleRoom(room);
}

export async function joinBattleRoom(
  user: UserDocument,
  roomCode: string,
  side: TeamSide
): Promise<BattleRoomSummary> {
  const room = await BattleRoomModel.findOne({
    roomCode: roomCode.trim().toUpperCase()
  });
  if (!room) {
    throw AppError.notFound('Battle room not found');
  }
  if (room.status !== 'lobby') {
    throw new AppError(
      409,
      ErrorCodes.INVALID_STATE,
      'You can only join a battle room while it is in the lobby'
    );
  }
  if (room.mode === 'solo_blue_bot' && side === 'red') {
    throw AppError.badRequest(
      'Solo Blue Bot rooms only allow joining the Blue Team'
    );
  }

  const sideCount = room.participants.filter(
    (p) => p.side === side && !p.userId.equals(user._id)
  ).length;
  if (sideCount >= MAX_PLAYERS_PER_SIDE) {
    throw new AppError(
      409,
      ErrorCodes.ROOM_FULL,
      `${side.toUpperCase()} team is full (max ${MAX_PLAYERS_PER_SIDE} players)`
    );
  }

  const existing = room.participants.find((p) => p.userId.equals(user._id));
  if (existing) {
    existing.side = side;
    existing.isReady = false;
  } else {
    room.participants.push({
      userId: user._id,
      username: user.username,
      side,
      isReady: false,
      joinedAt: new Date()
    });
  }

  await room.save();
  const summary = await serializeBattleRoom(room);
  emitRoomState(summary);
  return summary;
}

export async function getBattleRoomForUser(
  user: UserDocument,
  roomId: string
): Promise<BattleRoomSummary> {
  const room = await BattleRoomModel.findById(roomId);
  if (!room) {
    throw AppError.notFound('Battle room not found');
  }

  const isMember = room.participants.some((p) => p.userId.equals(user._id));
  if (!isMember && user.role !== 'admin') {
    throw AppError.forbidden('You are not a participant in this battle room');
  }

  return serializeBattleRoom(room);
}

export async function setParticipantReady(
  user: UserDocument,
  roomId: string,
  isReady: boolean
): Promise<BattleRoomSummary> {
  const room = await BattleRoomModel.findById(roomId);
  if (!room) {
    throw AppError.notFound('Battle room not found');
  }
  if (room.status !== 'lobby') {
    throw new AppError(
      409,
      ErrorCodes.INVALID_STATE,
      'Ready status can only be changed while in the lobby'
    );
  }

  const participant = room.participants.find((p) => p.userId.equals(user._id));
  if (!participant) {
    throw AppError.forbidden('You are not a participant in this battle room');
  }

  participant.isReady = isReady;
  await room.save();

  const summary = await serializeBattleRoom(room);
  emitRoomState(summary);
  return summary;
}
