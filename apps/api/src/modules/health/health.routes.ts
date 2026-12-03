import { Router } from 'express';
import { isShuttingDown } from '../../platform/lifecycle';

export interface HealthDeps {
  /** True when MongoDB answers a ping within a short deadline. */
  pingDb: () => Promise<boolean>;
  /** Extra readiness conditions (e.g. "state cache loaded"); all must be true. */
  checks?: Record<string, () => boolean | Promise<boolean>>;
  version?: string;
}

/**
 * Liveness and readiness, for PM2 / uptime monitors / a load balancer:
 *  - GET /api/health/live  → 200 while the process runs (restart it only when this fails);
 *  - GET /api/health/ready and /api/ready → 200 only when the database answers and the process is not shutting
 *    down, otherwise 503 (send traffic elsewhere / show "updating").
 * The v1 GET /api/health answer is unchanged (registered by the legacy server).
 */
export function healthRouter(deps: HealthDeps): Router {
  const r = Router();
  r.get('/health/live', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: { status: 'ok', uptimeSec: Math.round(process.uptime()), version: deps.version } });
  });
  const ready = async (_req: any, res: any) => {
    res.setHeader('Cache-Control', 'no-store');
    const results: Record<string, boolean> = { notShuttingDown: !isShuttingDown(), database: false };
    results.database = await deps.pingDb().catch(() => false);
    for (const [name, check] of Object.entries(deps.checks || {})) results[name] = await Promise.resolve(check()).catch(() => false);
    const ok = Object.values(results).every(Boolean);
    res.status(ok ? 200 : 503).json(
      ok ? { success: true, data: { status: 'ready', checks: results } } : { success: false, error: { code: 'not_ready', message: 'Service is not ready.' }, data: { checks: results } }
    );
  };
  r.get('/health/ready', ready);
  r.get('/ready', ready);
  return r;
}
