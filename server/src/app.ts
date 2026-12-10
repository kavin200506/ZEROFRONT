import http from 'node:http';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorMiddleware } from './middleware/error.middleware.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { roomsRouter } from './modules/rooms/rooms.routes.js';
import { scenariosRouter } from './modules/scenarios/scenarios.routes.js';
import { teamsRouter } from './modules/teams/teams.routes.js';
import { initSocketServer } from './socket/index.js';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'zerofront-server' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/teams', teamsRouter);
  app.use('/api/scenarios', scenariosRouter);
  app.use('/api/rooms', roomsRouter);
  app.use('/api/admin', adminRouter);

  app.use(errorMiddleware);
  return app;
}

export function createServerWithSockets() {
  const app = createApp();
  const httpServer = http.createServer(app);
  const io = initSocketServer(httpServer);
  return { app, httpServer, io };
}
