import { createServerWithSockets } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { seedScenariosFromDisk } from './modules/scenarios/scenarios.service.js';

async function bootstrap() {
  await connectDatabase(env.MONGO_URI);
  await seedScenariosFromDisk();

  const { httpServer } = createServerWithSockets();

  httpServer.listen(env.PORT, () => {
    console.log(`[ZEROFRONT] Server listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async () => {
    console.log('[ZEROFRONT] Shutting down gracefully...');
    httpServer.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[ZEROFRONT] Failed to start server:', err);
  process.exit(1);
});
