import type { RequestHandler } from 'express';
import { sendError } from './error.middleware';

/**
 * Security headers and CORS for every response.
 *
 * CORS: with CORS_ORIGINS set, only those sites may call the API from a browser (public booking / menu endpoints
 * stay open to any site, because hotel websites embed them). Without CORS_ORIGINS the v1 behaviour is kept
 * (ALLOWED_ORIGIN or the caller's origin), so an existing deployment does not break; set it in production.
 */
export const CORS_ALLOW_HEADERS =
  'Content-Type, Authorization, x-request-id, idempotency-key, x-idempotency-key, x-session-token, x-user-role, x-hotel-id, x-user-name, x-target-hotel-id, x-pms-role, x-pms-hotel-id, x-pms-user';

const PUBLIC_PREFIXES = ['/api/public/', '/api/health', '/api/ready', '/api/version'];

export function resolveCorsOrigin(
  origin: string | undefined,
  path: string,
  opts: { allowlist: string[]; legacyAllowedOrigin?: string }
): string | null {
  const o = String(origin || '').trim();
  if (opts.allowlist.length === 0) return opts.legacyAllowedOrigin || o || '*';
  if (!o) return null;
  if (opts.allowlist.includes(o)) return o;
  if (PUBLIC_PREFIXES.some((p) => path.startsWith(p))) return o;
  return null;
}

export function securityHeaders(opts: { allowlist: string[]; legacyAllowedOrigin?: string }): RequestHandler {
  return (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    // The camera is used for ID / guest photos at check-in; nothing else needs device access.
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), payment=(self)');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    if (req.secure || String(req.headers['x-forwarded-proto'] || '').startsWith('https')) {
      res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
    }
    const allowed = resolveCorsOrigin(req.headers.origin, req.path, opts);
    if (allowed) {
      res.setHeader('Access-Control-Allow-Origin', allowed);
      if (allowed !== '*') res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', CORS_ALLOW_HEADERS);
      res.setHeader('Access-Control-Expose-Headers', 'X-Request-Id, Retry-After, Idempotent-Replayed');
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(allowed ? 204 : 403);
    next();
  };
}

/** Rejects MongoDB operators smuggled in as keys (`?id[$ne]=x`, `{ "username": { "$gt": "" } }`). */
export function hasOperatorKeys(value: unknown, depth = 0): boolean {
  if (!value || typeof value !== 'object' || depth > 8) return false;
  if (Array.isArray(value)) return value.some((v) => hasOperatorKeys(v, depth + 1));
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (k.startsWith('$')) return true;
    if (hasOperatorKeys(v, depth + 1)) return true;
  }
  return false;
}

/**
 * Query strings never legitimately carry `$` keys, so they are refused everywhere. Bodies are checked on the routes
 * that use them in lookups (login / password reset / public / v2); the v1 state sync body is data, not a filter.
 */
export function rejectOperatorInjection(bodyPrefixes: string[]): RequestHandler {
  return (req, res, next) => {
    const bad = hasOperatorKeys(req.query) || (bodyPrefixes.some((p) => req.path.startsWith(p)) && hasOperatorKeys(req.body));
    if (!bad) return next();
    sendError(req, res, 400, 'invalid_input', 'The request contains characters that are not allowed.');
  };
}
