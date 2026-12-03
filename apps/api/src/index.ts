import { loadEnv } from './config/env';
import { connectMongo, closeMongo } from './db/mongo';
import { createApp } from './app';
import { mongoSessionStore } from './middleware/auth';
import { mongoGuestsRepository } from './modules/guests/guests.repository';

async function main() {
  const env = loadEnv();
  const db = await connectMongo(env.mongodbUri);
  const app = createApp({
    // Same session collection as v1: a user logged in to v1 is logged in here too
    sessions: mongoSessionStore((token) => db.collection('pms_sessions').findOne({ _id: token as any })),
    guests: mongoGuestsRepository(db),
    pingDb: async () => (await db.command({ ping: 1 })).ok === 1,
    corsOrigins: env.corsOrigins,
  });
  const server = app.listen(env.port, () => console.log(`DirectStay API v2 listening on :${env.port} (${env.nodeEnv})`));
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  const shutdown = () => {
    server.close(() => void closeMongo().finally(() => process.exit(0)));
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
