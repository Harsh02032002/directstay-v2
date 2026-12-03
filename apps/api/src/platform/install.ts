import express, { type Express } from 'express';
import { env } from '../config/env';
import { LONG_RUNNING_ROUTE_PREFIXES } from '../config/constants';
import { configureLogger, logger } from '../utils/logger';
import { metrics } from '../utils/metrics';
import { requestContext, requestLogger } from '../middleware/requestLogger.middleware';
import { securityHeaders, rejectOperatorInjection } from '../middleware/security.middleware';
import { createRateLimiter } from '../middleware/rateLimit.middleware';
import { requestTimeout } from '../middleware/timeout.middleware';
import { jsonCompression } from '../middleware/compression.middleware';
import { connectionCloseDuringShutdown } from './lifecycle';
import { healthRouter, type HealthDeps } from '../modules/health/health.routes';

export interface PlatformHandles {
  /** Call right after the JSON body parser: checks parsed bodies for MongoDB operator injection. */
  afterBodyParser(): void;
  rateLimitStats(): Record<string, number>;
  stop(): void;
}

/**
 * The cross-cutting layer every request passes through, installed FIRST on the Express app (both the legacy server
 * and the standalone v2 app use it):
 *   request id + context → structured access log & metrics → security headers / CORS → rate limits → timeouts →
 *   gzip JSON → liveness / readiness probes.
 * Behaviour that clients see is unchanged except: 429 after abuse-level traffic, 503 after a timeout, and stricter
 * CORS when CORS_ORIGINS is configured.
 */
export function installPlatform(app: Express, deps: HealthDeps): PlatformHandles {
  const cfg = env();
  configureLogger({ level: cfg.logLevel, format: cfg.logFormat });
  if (cfg.metricsEnabled) metrics.startProcessMonitoring();
  app.disable('x-powered-by');
  app.set('trust proxy', cfg.trustProxy);

  app.use(requestContext());
  app.use(connectionCloseDuringShutdown());
  app.use(requestLogger({ slowMs: cfg.slowApiMs }));
  app.use(securityHeaders({ allowlist: cfg.corsOrigins, legacyAllowedOrigin: process.env.ALLOWED_ORIGIN || undefined }));
  const limiter = createRateLimiter(cfg.rateLimit);
  app.use(limiter.middleware);
  app.use(requestTimeout({ readMs: cfg.requestTimeoutMs, longMs: cfg.longRequestTimeoutMs, longPrefixes: LONG_RUNNING_ROUTE_PREFIXES }));
  app.use(jsonCompression());
  app.use('/api', healthRouter(deps));

  logger.info('platform.installed', {
    corsAllowlist: cfg.corsOrigins.length ? cfg.corsOrigins : 'legacy (CORS_ORIGINS not set)',
    rateLimit: cfg.rateLimit.enabled,
    trustProxy: cfg.trustProxy,
  });

  return {
    afterBodyParser() {
      app.use(rejectOperatorInjection(['/api/auth/', '/api/public/', '/api/v2/']));
    },
    rateLimitStats: limiter.stats,
    stop: limiter.stop,
  };
}

/** JSON body parser with the platform's error mapping (413 / invalid JSON are answered in the caller's format). */
export const jsonBody = (limit: string) => express.json({ limit });
