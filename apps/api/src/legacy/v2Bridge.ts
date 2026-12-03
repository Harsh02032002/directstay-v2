import express from 'express';
import type { Db } from 'mongodb';
import { requireAuth, mongoSessionStore } from '../middleware/auth';
import { errorHandler, notFound } from '../middleware/errors';
import { EventHub } from '../realtime/events';
import { guestsRouter } from '../modules/guests/guests.routes';
import { createGuestsService } from '../modules/guests/guests.service';
import { mongoGuestsRepository, memoryGuestsRepository, type GuestsRepository } from '../modules/guests/guests.repository';

/**
 * Mounts the new modular (routes → service → repository) API inside the legacy server under /api/v2, sharing its
 * MongoDB connection and its login sessions. New modules are added here as they are extracted from server.ts.
 */
export function createV2Router(getDb: () => Db | null) {
  const router = express.Router();
  const events = new EventHub();
  const memoryGuests = memoryGuestsRepository();
  const guests: GuestsRepository = new Proxy({} as GuestsRepository, {
    get(_t, prop) {
      const db = getDb();
      const repo: any = db ? mongoGuestsRepository(db) : memoryGuests;
      const v = repo[prop];
      return typeof v === 'function' ? v.bind(repo) : v;
    },
  });
  const sessions = mongoSessionStore(async (token) => {
    const db = getDb();
    return db ? db.collection('pms_sessions').findOne({ _id: token as any }) : null;
  });
  const auth = requireAuth(sessions);
  router.get('/events', auth, events.handler);
  router.use('/guests', auth, guestsRouter(createGuestsService(guests, events)));
  router.use(notFound);
  router.use(errorHandler);
  return router;
}
