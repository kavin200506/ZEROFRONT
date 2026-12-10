import mongoose, { Schema, type Document, type Types } from 'mongoose';
import type { RoomMode, RoomStatus, TeamSide } from '@zerofront/shared';

export interface BattleRoomParticipantDoc {
  userId: Types.ObjectId;
  username: string;
  side: TeamSide;
  isReady: boolean;
  joinedAt: Date;
}

export interface BattleRoomDockerState {
  networkId?: string;
  subnet?: string;
  redContainerId?: string;
  targetContainerId?: string;
  suricataContainerId?: string;
  judgeContainerId?: string;
  redIp?: string;
  targetIp?: string;
  judgeIp?: string;
}

export interface BattleRoomDynamicFlag {
  objectiveKey: string;
  flagHash: string;
  points: number;
  capturedByUserId?: Types.ObjectId;
  capturedAt?: Date;
}

export interface BattleRoomDocument extends Document {
  _id: Types.ObjectId;
  roomCode: string;
  title: string;
  scenarioId: Types.ObjectId;
  createdBy: Types.ObjectId;
  mode: RoomMode;
  isOfficial: boolean;
  status: RoomStatus;
  participants: BattleRoomParticipantDoc[];
  dockerState: BattleRoomDockerState;
  dynamicFlags: BattleRoomDynamicFlag[];
  mitigationStates: Array<{
    mitigationKey: string;
    verified: boolean;
    verifiedAt?: Date;
    points: number;
  }>;
  scores: {
    red: number;
    blue: number;
    slaUptimePercent: number;
    slaChecksTotal: number;
    slaChecksPassed: number;
  };
  winner: TeamSide | 'draw' | null;
  durationMinutes: number;
  startedAt: Date | null;
  expiresAt: Date | null;
  endedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const battleRoomSchema = new Schema<BattleRoomDocument>(
  {
    roomCode: { type: String, required: true, unique: true, uppercase: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 64 },
    scenarioId: { type: Schema.Types.ObjectId, ref: 'Scenario', required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    mode: {
      type: String,
      enum: ['team_vs_team', 'solo_blue_bot'],
      default: 'team_vs_team'
    },
    isOfficial: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['lobby', 'provisioning', 'active', 'ended', 'terminated', 'error'],
      default: 'lobby'
    },
    participants: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        username: { type: String, required: true },
        side: { type: String, enum: ['red', 'blue'], required: true },
        isReady: { type: Boolean, default: false },
        joinedAt: { type: Date, default: Date.now }
      }
    ],
    dockerState: {
      networkId: String,
      subnet: String,
      redContainerId: String,
      targetContainerId: String,
      suricataContainerId: String,
      judgeContainerId: String,
      redIp: String,
      targetIp: String,
      judgeIp: String
    },
    dynamicFlags: {
      type: [
        {
          objectiveKey: { type: String, required: true },
          flagHash: { type: String, required: true },
          points: { type: Number, required: true },
          capturedByUserId: { type: Schema.Types.ObjectId, ref: 'User' },
          capturedAt: Date
        }
      ],
      select: false
    },
    mitigationStates: [
      {
        mitigationKey: { type: String, required: true },
        verified: { type: Boolean, default: false },
        verifiedAt: Date,
        points: { type: Number, required: true }
      }
    ],
    scores: {
      red: { type: Number, default: 0 },
      blue: { type: Number, default: 0 },
      slaUptimePercent: { type: Number, default: 100 },
      slaChecksTotal: { type: Number, default: 0 },
      slaChecksPassed: { type: Number, default: 0 }
    },
    winner: {
      type: String,
      enum: ['red', 'blue', 'draw', null],
      default: null
    },
    durationMinutes: { type: Number, default: 20, min: 5, max: 180 },
    startedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    endedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

battleRoomSchema.index({ status: 1, expiresAt: 1 });
battleRoomSchema.index({ 'participants.userId': 1 });

export const BattleRoomModel = mongoose.model<BattleRoomDocument>(
  'BattleRoom',
  battleRoomSchema
);
