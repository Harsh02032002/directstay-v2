import express from 'express';
import { requireAuth, type SessionStore } from './middleware/auth';
import { errorHandler, notFound } from './middleware/errors';
import { requestLog } from './middleware/requestLog';
import { EventHub } from './realtime/events';
import { healthRouter } from './modules/health/health.routes';
import { guestsRouter } from './modules/guests/guests.routes';
import { createGuestsService } from './modules/guests/guests.service';
import type { GuestsRepository } from './modules/guests/guests.repository';

/** Everything the app needs from the outside world — swapped for in-memory fakes in tests. */
export interface AppDeps {
  sessions: SessionStore;
  guests: GuestsRepository;
  events?: EventHub;
  pingDb?: () => Promise<boolean>;
  corsOrigins?: string[];
}

/** Builds the Express app. Adding a feature = adding one module folder and one `app.use` line here. */
export function createApp(deps: AppDeps) {
  const app = express();
  const events = deps.events || new EventHub();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '8mb' }));
  app.use(requestLog);
  app.use((req, res, next) => {
    const origin = String(req.headers.origin || '');
    if (origin && deps.corsOrigins?.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-session-token, x-hotel-id');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.use('/api/health', healthRouter(deps.pingDb || (async () => true)));

  const auth = requireAuth(deps.sessions);
  app.get('/api/events', auth, events.handler);
  app.use('/api/v2/guests', auth, guestsRouter(createGuestsService(deps.guests, events)));

  app.use('/api', notFound);
  app.use(errorHandler);
  return app;
}
