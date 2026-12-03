import express from 'express';
import type { Db } from 'mongodb';
import { requireAuth, type SessionStore } from '../middleware/auth.middleware';
import { hotelScope } from '../middleware/hotelScope.middleware';
import { requireSuperAdmin } from '../middleware/permission.middleware';
import { errorHandler, notFound } from '../middleware/error.middleware';
import { idempotent, mongoIdempotencyStore } from '../middleware/idempotency.middleware';
import { EventHub } from '../realtime/events';
import { buildOpenApiDocument } from '../openapi/registry';
import { metrics } from '../utils/metrics';
import { guestsRouter } from '../modules/guests/guests.routes';
import { createGuestsService } from '../modules/guests/guests.service';
import { mongoGuestsRepository, memoryGuestsRepository, type GuestsRepository } from '../modules/guests/guests.repository';

export interface V2BridgeDeps {
  getDb: () => Db | null;
  /** The legacy server's own session registry: logout / expiry apply to /api/v2 immediately. */
  sessions: SessionStore;
  /** Extra numbers for the metrics endpoint (pool, SSE clients, pending state writes …). */
  metricsExtra?: () => Record<string, unknown>;
  events?: EventHub;
}

/**
 * Mounts the new modular (routes → service → repository) API inside the legacy server under /api/v2, sharing its
 * MongoDB connection and its login sessions. New modules are added here as they are extracted from server.ts.
 */
export function createV2Router(deps: V2BridgeDeps) {
  const router = express.Router();
  const events = deps.events || new EventHub();
  const memoryGuests = memoryGuestsRepository();
  const guests: GuestsRepository = new Proxy({} as GuestsRepository, {
    get(_t, prop) {
      const db = deps.getDb();
      const repo: any = db ? mongoGuestsRepository(db) : memoryGuests;
      const v = repo[prop];
      return typeof v === 'function' ? v.bind(repo) : v;
    },
  });
  const idempotencyStore = mongoIdempotencyStore(deps.getDb);
  const auth = requireAuth(deps.sessions);
  const scoped = [auth, hotelScope()];

  router.get('/openapi.json', (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.json(buildOpenApiDocument({ version: '2.0.0' }));
  });
  router.get('/system/metrics', auth, requireSuperAdmin(), (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: metrics.snapshot({ ...(deps.metricsExtra?.() || {}), v2EventClients: events.clientCount() }) });
  });
  router.get('/events', ...scoped, events.handler);
  router.use('/guests', ...scoped, guestsRouter(createGuestsService(guests, events), { idempotency: idempotent(idempotencyStore, { scope: 'guests.create' }) }));
  router.use(notFound);
  router.use(errorHandler);
  return { router, events };
}
