export type TeamSide = 'red' | 'blue';
export type RoomMode = 'team_vs_team' | 'solo_blue_bot';
export type RoomStatus =
  | 'lobby'
  | 'provisioning'
  | 'active'
  | 'ended'
  | 'terminated'
  | 'error';

export interface RoomParticipant {
  userId: string;
  username: string;
  side: TeamSide;
  isReady: boolean;
  joinedAt: string;
}

export interface RoomScores {
  red: number;
  blue: number;
  slaUptimePercent: number;
  slaChecksTotal: number;
  slaChecksPassed: number;
}

export interface BattleRoomSummary {
  id: string;
  roomCode: string;
  title: string;
  scenarioId: string;
  scenarioTitle: string;
  scenarioSlug: string;
  createdBy: string;
  mode: RoomMode;
  isOfficial: boolean;
  status: RoomStatus;
  participants: RoomParticipant[];
  scores: RoomScores;
  winner: TeamSide | 'draw' | null;
  durationMinutes: number;
  startedAt: string | null;
  expiresAt: string | null;
  endedAt: string | null;
  createdAt: string;
}

export interface CreateRoomPayload {
  title: string;
  scenarioId: string;
  mode: RoomMode;
  durationMinutes?: number;
}

export interface JoinRoomPayload {
  roomCode: string;
  side: TeamSide;
}
