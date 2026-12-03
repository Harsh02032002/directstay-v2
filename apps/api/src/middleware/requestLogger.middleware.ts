import { randomBytes } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { REQUEST_ID_HEADER } from '../config/constants';
import { currentContext, runWithContext, type RequestContext } from '../platform/requestContext';
import { logger } from '../utils/logger';
import { metrics } from '../utils/metrics';

const SAFE_REQUEST_ID = /^[A-Za-z0-9._:-]{6,100}$/;

/** Accepts the caller's request id only if it is harmless (it ends up in logs and headers). */
export function newRequestId(incoming?: unknown): string {
  const v = String(incoming || '').trim();
  return SAFE_REQUEST_ID.test(v) ? v : `req_${Date.now().toString(36)}_${randomBytes(4).toString('hex')}`;
}

/**
 * Gives every request an id (returned as X-Request-Id and present on every log line it causes) and opens the
 * request context that the logger, the DB monitor and the services read.
 */
export function requestContext(): RequestHandler {
  return (req, res, next) => {
    const requestId = newRequestId(req.headers[REQUEST_ID_HEADER]);
    (req as any).requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    const ctx: RequestContext = { requestId, method: req.method, path: req.path, startedAt: Date.now(), dbTimeMs: 0, dbOps: 0 };
    runWithContext(ctx, () => next());
  };
}

/** Long ids in paths (booking ids, hashes, tokens) are folded so metrics group by route, not by record. */
export function routeKey(req: Request): string {
  const routePath = (req as any).route?.path;
  if (typeof routePath === 'string') return `${req.method} ${req.baseUrl || ''}${routePath}`;
  const p = String(req.originalUrl || req.url || '').split('?')[0];
  if (!p.startsWith('/api/')) return `${req.method} (static)`;
  const folded = p
    .split('/')
    .map((seg) => (seg.length >= 6 && /\d/.test(seg) ? ':id' : seg.length > 40 ? ':id' : seg))
    .join('/');
  return `${req.method} ${folded}`;
}

/**
 * Measures every API call: latency per route (for p95 / p99), slow calls, errors, DB time and DB operation count
 * per request (a high count points at an N+1 query). Long-lived streams (SSE) are not timed. Must run after
 * requestContext().
 */
export function requestLogger(opts: { slowMs: number; manyDbOps?: number }): RequestHandler {
  const manyDbOps = opts.manyDbOps ?? 60;
  return (req, res, next) => {
    if (!req.path.startsWith('/api/')) return next();
    const started = process.hrtime.bigint();
    // 'finish' fires outside the request's async context, so keep a reference to it now.
    const ctx = currentContext();
    let finished = false;
    const done = (aborted: boolean) => {
      if (String(res.getHeader('Content-Type') || '').startsWith('text/event-stream')) return;
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      const status = aborted ? 499 : res.statusCode;
      const route = routeKey(req);
      metrics.recordRequest(route, ms, status, opts.slowMs);
      const fields = {
        requestId: ctx?.requestId,
        hotelId: ctx?.hotelId,
        op: ctx?.operation,
        refs: ctx?.refs,
        route,
        status,
        ms: Math.round(ms),
        dbMs: Math.round(ctx?.dbTimeMs || 0),
        dbOps: ctx?.dbOps || 0,
      };
      // probes poll every few seconds; their answers are visible in metrics, not worth a log line each
      if (req.path.startsWith('/api/health') || req.path === '/api/ready') return;
      if (aborted) logger.info('api.aborted', fields);
      else if (ms >= opts.slowMs) logger.warn('api.slow', fields);
      else if (status >= 500) logger.warn('api.server_error', fields);
      else logger.debug('api.request', fields);
      if ((ctx?.dbOps || 0) >= manyDbOps) {
        metrics.increment('http.many_db_ops');
        logger.warn('api.many_db_ops', fields);
      }
    };
    res.on('finish', () => {
      finished = true;
      done(false);
    });
    res.on('close', () => {
      if (!finished) done(true);
    });
    next();
  };
}
