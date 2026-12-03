import zlib from 'node:zlib';
import type { RequestHandler } from 'express';

/**
 * gzip for JSON API answers above 1 KB (lists, reports). Responses that set their own encoding (the state payload,
 * static assets) and event streams are left alone. Runs in the libuv thread pool, so the event loop is not blocked.
 */
export function jsonCompression(opts: { thresholdBytes?: number; level?: number } = {}): RequestHandler {
  const threshold = opts.thresholdBytes ?? 1024;
  const level = opts.level ?? 5;
  return (req, res, next) => {
    if (!req.path.startsWith('/api/') || !/\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) return next();
    const originalJson = res.json.bind(res);
    res.json = ((body: unknown) => {
      if (res.getHeader('Content-Encoding') || req.method === 'HEAD') return originalJson(body);
      const text = JSON.stringify(body);
      if (text === undefined || Buffer.byteLength(text) < threshold) return originalJson(body);
      zlib.gzip(Buffer.from(text, 'utf8'), { level }, (err, buf) => {
        if (err || res.headersSent) return void (res.headersSent ? undefined : originalJson(body));
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(buf.length));
        res.end(buf);
      });
      return res;
    }) as any;
    next();
  };
}
