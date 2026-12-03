import { loadEnv } from './config/env';
import { connectMongo, closeMongo, pingDb } from './db/mongo';
import { createApp } from './app';
import { mongoSessionStore } from './middleware/auth.middleware';
import { mongoIdempotencyStore } from './middleware/idempotency.middleware';
import { mongoGuestsRepository } from './modules/guests/guests.repository';
import { installProcessHandlers, onShutdown } from './platform/lifecycle';
import { logger } from './utils/logger';

/** Standalone v2 API process (the production server is still legacy/main.ts, which mounts the same v2 modules). */
async function main() {
  const env = loadEnv();
  const db = await connectMongo(env.mongodbUri, env.mongo, env.slowQueryMs);
  const app = createApp({
    // Same session collection as v1: a user logged in to v1 is logged in here too
    sessions: mongoSessionStore((token) => db.collection('pms_sessions').findOne({ _id: token as any })),
    guests: mongoGuestsRepository(db),
    idempotency: mongoIdempotencyStore(() => db),
    pingDb: () => pingDb(db),
  });
  const server = app.listen(env.port, () => logger.info('server.listening', { port: env.port, nodeEnv: env.nodeEnv }));
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.requestTimeout = 120_000;
  onShutdown({ name: 'close-mongo', run: () => closeMongo() });
  installProcessHandlers(() => server, env.shutdownDrainMs);
}

main().catch((err) => {
  logger.error('server.start_failed', { err });
  process.exit(1);
});
