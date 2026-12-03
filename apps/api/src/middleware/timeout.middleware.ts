import type { RequestHandler } from 'express';
import { sendError } from './error.middleware';
import { logger } from '../utils/logger';
import { metrics } from '../utils/metrics';

/**
 * No request may leave a screen spinning forever. Reads get the normal timeout; writes and the long routes (state
 * sync, exports, reports, e-mail) get the long one. A write that times out may still finish, so the message tells
 * the user to check before repeating it (idempotency keys make the repeat safe on the financial routes).
 * Anything the handler tries to send after the timeout is dropped (and logged), never sent twice.
 */
export function requestTimeout(opts: { readMs: number; longMs: number; longPrefixes: string[] }): RequestHandler {
  return (req, res, next) => {
    if (!req.path.startsWith('/api/') || String(req.headers.accept || '').includes('text/event-stream')) return next();
    if (req.path.endsWith('/stream') || req.path.endsWith('/events')) return next();
    const isRead = req.method === 'GET' || req.method === 'HEAD';
    const isLong = !isRead || opts.longPrefixes.some((p) => req.path.startsWith(p));
    const ms = isLong ? opts.longMs : opts.readMs;
    const timer = setTimeout(() => {
      if (res.headersSent || res.writableEnded) return;
      metrics.increment('http.timeouts');
      logger.warn('api.timeout', { route: `${req.method} ${req.path}`, ms });
      // Sent uncompressed and synchronously, before late writes are switched off below.
      res.setHeader('Content-Encoding', 'identity');
      sendError(
        req,
        res,
        503,
        'request_timeout',
        isRead
          ? 'The server took too long to answer. Please try again.'
          : 'This is taking longer than usual. Please check whether it was saved before trying again.'
      );
      const swallow = function (this: unknown) {
        logger.warn('api.late_response_dropped', { route: `${req.method} ${req.path}` });
        return res;
      };
      res.json = swallow as any;
      res.send = swallow as any;
      res.end = swallow as any;
      res.status = (() => res) as any;
      res.setHeader = (() => res) as any;
      res.writeHead = (() => res) as any;
    }, ms);
    timer.unref?.();
    const clear = () => clearTimeout(timer);
    res.on('finish', clear);
    res.on('close', clear);
    next();
  };
}
