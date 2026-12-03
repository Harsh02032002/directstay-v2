import express from 'express';
import { requireAuth, type SessionStore } from './middleware/auth.middleware';
import { hotelScope } from './middleware/hotelScope.middleware';
import { errorHandler, notFound } from './middleware/error.middleware';
import { idempotent, memoryIdempotencyStore, type IdempotencyStore } from './middleware/idempotency.middleware';
import { installPlatform } from './platform/install';
import { EventHub } from './realtime/events';
import { buildOpenApiDocument } from './openapi/registry';
import { guestsRouter } from './modules/guests/guests.routes';
import { createGuestsService } from './modules/guests/guests.service';
import type { GuestsRepository } from './modules/guests/guests.repository';

/** Everything the app needs from the outside world — swapped for in-memory fakes in tests. */
export interface AppDeps {
  sessions: SessionStore;
  guests: GuestsRepository;
  events?: EventHub;
  idempotency?: IdempotencyStore;
  pingDb?: () => Promise<boolean>;
}

/**
 * The standalone v2 API (src/index.ts): the same platform layer and modules as /api/v2 inside the legacy server.
 * Adding a feature = adding one module folder and one `app.use` line here and in legacy/v2Bridge.ts.
 */
export function createApp(deps: AppDeps) {
  const app = express();
  const events = deps.events || new EventHub();
  const platform = installPlatform(app, { pingDb: deps.pingDb || (async () => true) });
  app.use(express.json({ limit: '8mb' }));
  platform.afterBodyParser();

  const scoped = [requireAuth(deps.sessions), hotelScope()];
  app.get('/api/v2/openapi.json', (_req, res) => res.json(buildOpenApiDocument({ version: '2.0.0' })));
  app.get('/api/v2/events', ...scoped, events.handler);
  app.use(
    '/api/v2/guests',
    ...scoped,
    guestsRouter(createGuestsService(deps.guests, events), { idempotency: idempotent(deps.idempotency || memoryIdempotencyStore(), { scope: 'guests.create' }) })
  );

  app.use('/api', notFound);
  app.use(errorHandler);
  return app;
}
