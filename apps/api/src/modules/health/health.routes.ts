import { Router } from 'express';

export function healthRouter(ping: () => Promise<boolean>): Router {
  const r = Router();
  r.get('/', async (_req, res) => {
    const db = await ping().catch(() => false);
    res.status(db ? 200 : 503).json({ ok: db, db, uptimeSec: Math.round(process.uptime()) });
  });
  return r;
}
