import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import type {
  BattleRoomSummary,
  ClientToServerEvents,
  ServerToClientEvents
} from '@zerofront/shared';
import { env } from '../config/env.js';
import {
  ACCESS_COOKIE_NAME,
  authenticateTokenString
} from '../middleware/auth.middleware.js';
import { isAllowedOrigin } from '../middleware/csrf.middleware.js';
import type { SessionDocument } from '../models/session.model.js';
import type { UserDocument } from '../models/user.model.js';
import {
  registerRoomSocketHandlers,
  type TypedIoServer
} from './room.handler.js';

export interface SocketAuthData {
  user: UserDocument;
  session: SessionDocument;
}

let ioInstance: TypedIoServer | null = null;

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export function initSocketServer(httpServer: HttpServer): TypedIoServer {
  const io: TypedIoServer = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    Record<string, never>,
    SocketAuthData
  >(httpServer, {
    cors: {
      origin: env.FRONTEND_URL,
      credentials: true
    }
  });

  io.use(async (socket, next) => {
    try {
      const origin = socket.handshake.headers.origin;
      if (origin && !isAllowedOrigin(origin)) {
        next(new Error('Origin not allowed'));
        return;
      }
      if (!origin && env.NODE_ENV === 'production') {
        next(new Error('Missing Origin header'));
        return;
      }

      const cookies = parseCookieHeader(socket.handshake.headers.cookie);
      const token = cookies[ACCESS_COOKIE_NAME];
      if (!token) {
        next(new Error('Authentication required'));
        return;
      }

      const auth = await authenticateTokenString(token);
      socket.data.user = auth.user;
      socket.data.session = auth.session;
      next();
    } catch {
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.data.user._id.toString();
    await socket.join(`user:${userId}`);
    registerRoomSocketHandlers(io, socket);
  });

  ioInstance = io;
  return io;
}

export function emitRoomState(room: BattleRoomSummary): void {
  if (!ioInstance) return;
  ioInstance.to(`room:${room.id}:shared`).emit('room:state', room);
}

export function disconnectUserSockets(userId: string): void {
  if (!ioInstance) return;
  ioInstance.in(`user:${userId}`).disconnectSockets(true);
}
