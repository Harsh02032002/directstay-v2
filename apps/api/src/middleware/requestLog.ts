import type { RequestHandler } from 'express';

/** Logs every slow (>800 ms) or failed API call with its duration, so slowness is measurable per route. */
export const requestLog: RequestHandler = (req, res, next) => {
  const started = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - started;
    if (ms >= 800 || res.statusCode >= 400) {
      console.log(`[api] ${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode} ${ms}ms`);
    }
  });
  next();
};
