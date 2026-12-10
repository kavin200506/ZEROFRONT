import type { Server, Socket } from 'socket.io';
import type {
  ClientToServerEvents,
  ServerToClientEvents
} from '@zerofront/shared';
import { BattleRoomModel } from '../models/battleRoom.model.js';
import { serializeBattleRoom } from '../modules/rooms/rooms.service.js';
import type { SocketAuthData } from './index.js';

export type TypedSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketAuthData
>;

export type TypedIoServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketAuthData
>;

export function registerRoomSocketHandlers(
  _io: TypedIoServer,
  socket: TypedSocket
): void {
  socket.on('room:join', async ({ roomId }, ack) => {
    try {
      const room = await BattleRoomModel.findById(roomId);
      if (!room) {
        ack?.({ ok: false, error: 'Battle room not found' });
        return;
      }

      const userId = socket.data.user._id.toString();
      const participant = room.participants.find(
        (p) => p.userId.toString() === userId
      );

      if (!participant && socket.data.user.role !== 'admin') {
        ack?.({ ok: false, error: 'Not a participant in this battle room' });
        return;
      }

      await socket.join(`room:${roomId}:shared`);
      if (participant) {
        await socket.join(`room:${roomId}:${participant.side}`);
      }

      const summary = await serializeBattleRoom(room);
      socket.emit('room:state', summary);
      ack?.({ ok: true });
    } catch {
      ack?.({ ok: false, error: 'Failed to join room channel' });
    }
  });

  socket.on('room:leave', async ({ roomId }) => {
    await socket.leave(`room:${roomId}:shared`);
    await socket.leave(`room:${roomId}:red`);
    await socket.leave(`room:${roomId}:blue`);
  });
}
