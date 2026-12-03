import type { Request, RequestHandler } from 'express';
import { sendError } from './error.middleware';
import { metrics } from '../utils/metrics';

/**
 * Sliding-window counters kept in this process (one PM2 fork serves the PMS, so no Redis is needed; if the API is
 * ever scaled to several processes this store is the one thing to move to a shared store).
 * Memory is bounded: expired keys are swept every minute and the map is capped.
 */
export class SlidingWindowLimiter {
  private hits = new Map<string, number[]>();
  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly maxKeys = 50_000,
    private readonly now: () => number = Date.now
  ) {}

  /** Remaining attempts for the key, without counting a new one. */
  remaining(key: string): number {
    return Math.max(0, this.limit - this.recent(key).length);
  }

  /** Counts one attempt. Returns false (and does not count) when the key is over the limit. */
  take(key: string): boolean {
    const recent = this.recent(key);
    if (recent.length >= this.limit) return false;
    recent.push(this.now());
    this.hits.set(key, recent);
    if (this.hits.size > this.maxKeys) this.evictOldest();
    return true;
  }

  /** Counts one attempt even if already over the limit (used for failed logins). */
  record(key: string): void {
    const recent = this.recent(key);
    recent.push(this.now());
    this.hits.set(key, recent);
    if (this.hits.size > this.maxKeys) this.evictOldest();
  }

  retryAfterSec(key: string): number {
    const recent = this.recent(key);
    if (recent.length < this.limit) return 0;
    return Math.max(1, Math.ceil((recent[0] + this.windowMs - this.now()) / 1000));
  }

  sweep(): void {
    const cutoff = this.now() - this.windowMs;
    for (const [k, v] of this.hits) if (!v.length || v[v.length - 1] <= cutoff) this.hits.delete(k);
  }

  get size(): number {
    return this.hits.size;
  }

  private recent(key: string): number[] {
    const cutoff = this.now() - this.windowMs;
    const list = this.hits.get(key);
    if (!list) return [];
    let i = 0;
    while (i < list.length && list[i] <= cutoff) i++;
    return i ? list.slice(i) : list;
  }

  private evictOldest(): void {
    const drop = Math.ceil(this.maxKeys * 0.1);
    let n = 0;
    for (const k of this.hits.keys()) {
      this.hits.delete(k);
      if (++n >= drop) break;
    }
  }
}

/** Login, OTP and password-reset endpoints. Only FAILED attempts count, so a busy front desk is never locked out. */
export const AUTH_PATHS = ['/api/auth/login', '/api/auth/forgot-password/', '/api/auth/recover-password', '/api/auth/pos-handoff/redeem'];
const PUBLIC_PREFIX = '/api/public/';
/**
 * Not limited: probes; media (content-addressed, cached; <img> tags send no token, so all devices of a hotel would
 * share one IP bucket); server-to-server webhooks (they carry their own signature checks).
 */
const EXEMPT_PREFIXES = ['/api/health', '/api/ready', '/api/version', '/api/media/', '/api/finance/gateway/webhook', '/api/webhooks/'];

function sessionKey(req: Request): string {
  const h = String(req.headers['x-session-token'] || '').trim();
  if (h) return `t:${h}`;
  const auth = String(req.headers.authorization || '');
  if (auth.toLowerCase().startsWith('bearer ')) return `t:${auth.slice(7).trim()}`;
  return `ip:${req.ip || 'unknown'}`;
}

export interface RateLimitOptions {
  enabled: boolean;
  apiPerMin: number;
  authPer15Min: number;
  publicPerMin: number;
  now?: () => number;
}

export function createRateLimiter(opts: RateLimitOptions): { middleware: RequestHandler; stop: () => void; stats: () => Record<string, number> } {
  const auth = new SlidingWindowLimiter(opts.authPer15Min, 15 * 60_000, 50_000, opts.now);
  const pub = new SlidingWindowLimiter(opts.publicPerMin, 60_000, 50_000, opts.now);
  const api = new SlidingWindowLimiter(opts.apiPerMin, 60_000, 50_000, opts.now);
  const timer = setInterval(() => {
    auth.sweep();
    pub.sweep();
    api.sweep();
  }, 60_000);
  timer.unref?.();

  const refuse = (req: Request, res: any, limiter: SlidingWindowLimiter, key: string, bucket: string, message: string) => {
    metrics.increment(`http.rate_limited.${bucket}`);
    res.setHeader('Retry-After', String(limiter.retryAfterSec(key)));
    sendError(req, res, 429, 'rate_limited', message);
  };

  const middleware: RequestHandler = (req, res, next) => {
    if (!opts.enabled || req.method === 'OPTIONS' || !req.path.startsWith('/api/')) return next();
    if (EXEMPT_PREFIXES.some((p) => req.path.startsWith(p))) return next();

    if (AUTH_PATHS.some((p) => req.path.startsWith(p))) {
      const key = `auth:${req.ip || 'unknown'}`;
      if (auth.remaining(key) <= 0) {
        return refuse(req, res, auth, key, 'auth', 'Too many failed sign-in attempts. Please wait a few minutes and try again.');
      }
      res.on('finish', () => {
        if (res.statusCode === 400 || res.statusCode === 401 || res.statusCode === 403) auth.record(key);
      });
      return next();
    }

    if (req.path.startsWith(PUBLIC_PREFIX)) {
      const key = `pub:${req.ip || 'unknown'}`;
      if (!pub.take(key)) return refuse(req, res, pub, key, 'public', 'Too many requests. Please slow down.');
      return next();
    }

    const key = sessionKey(req);
    if (!api.take(key)) return refuse(req, res, api, key, 'api', 'Too many requests from this session. Please wait a moment.');
    next();
  };

  return {
    middleware,
    stop: () => clearInterval(timer),
    stats: () => ({ authKeys: auth.size, publicKeys: pub.size, apiKeys: api.size }),
  };
}
