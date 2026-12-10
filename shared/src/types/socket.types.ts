import type { BattleRoomSummary, RoomScores } from './room.types.js';

export interface ClientToServerEvents {
  'room:join': (
    payload: { roomId: string },
    ack?: (res: { ok: boolean; error?: string }) => void
  ) => void;
  'room:leave': (payload: { roomId: string }) => void;
}

export interface ServerToClientEvents {
  'room:state': (room: BattleRoomSummary) => void;
  'room:countdown': (payload: { remainingSeconds: number }) => void;
  'room:ended': (payload: {
    winner: 'red' | 'blue' | 'draw';
    finalScores: RoomScores;
    reportUrl: string;
  }) => void;
  'admin:broadcast': (payload: { message: string; sentAt: string }) => void;
}
