import { z } from 'zod';

/**
 * All configuration, read and validated once at startup. A bad value stops the server with a clear message instead
 * of failing later in the middle of a request. Secrets (MongoDB URI, SMTP, payment keys) come only from the
 * environment / .env, never from the repository.
 */
const bool = (def: boolean) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === '' ? def : /^(1|true|yes|on)$/i.test(v)));
const int = (def: number, min: number, max: number) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === '' ? def : Number(v)))
    .pipe(z.number().int().min(min).max(max));

const EnvSchema = z.object({
  PORT: int(3000, 1, 65535),
  NODE_ENV: z.enum(['development', 'production', 'test']).optional().default('development'),
  /** Empty = sandbox (test databases only, no real e-mail / payments / OTA). "production" = live. */
  DIRECTSTAY_MODE: z.enum(['', 'production']).optional().default(''),
  MONGODB_URI: z.string().optional().default(''),
  /** Comma separated origins allowed to call the authenticated API from another site. Empty = legacy behaviour. */
  CORS_ORIGINS: z.string().optional().default(''),
  /**
   * Which reverse proxies may set X-Forwarded-For (needed for the real client IP in rate limits and logs). The
   * default trusts only a proxy on the same machine (Apache/Nginx on the VPS), so a client that reaches the Node
   * port directly cannot fake its IP. Accepts Express values: "loopback", "loopback, uniquelocal", an IP, or a hop
   * count such as "1".
   */
  TRUST_PROXY: z.string().optional().default('loopback'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).optional().default('info'),
  /** JSON lines (production) or readable lines (development). */
  LOG_FORMAT: z.enum(['json', 'pretty']).optional(),
  SLOW_API_MS: int(800, 50, 600_000),
  SLOW_QUERY_MS: int(200, 10, 600_000),
  REQUEST_TIMEOUT_MS: int(30_000, 1_000, 600_000),
  /** Long operations (state sync, exports, backups) get this instead. */
  LONG_REQUEST_TIMEOUT_MS: int(120_000, 5_000, 1_800_000),
  MONGO_MAX_POOL_SIZE: int(50, 1, 500),
  MONGO_MIN_POOL_SIZE: int(0, 0, 100),
  MONGO_SERVER_SELECTION_TIMEOUT_MS: int(8_000, 500, 60_000),
  /** 0 = no socket timeout. Must stay above the longest legitimate query (exports, backups). */
  MONGO_SOCKET_TIMEOUT_MS: int(120_000, 0, 600_000),
  /** How long a request waits for a free pooled connection before failing instead of hanging. */
  MONGO_WAIT_QUEUE_TIMEOUT_MS: int(10_000, 500, 120_000),
  /** Stop accepting work and wait this long for running requests on SIGTERM / PM2 reload. */
  SHUTDOWN_DRAIN_MS: int(20_000, 1_000, 120_000),
  /** Serve the built web app from this process (single-server setup). Off when Apache/Nginx serves apps/web/dist. */
  SERVE_WEB: bool(true),
  RATE_LIMIT_ENABLED: bool(true),
  /** Logged-in API calls per minute per session (generous: the PMS UI is chatty). */
  RATE_LIMIT_API_PER_MIN: int(1200, 10, 100_000),
  /** Login / OTP / password reset attempts per 15 minutes per IP. */
  RATE_LIMIT_AUTH_PER_15MIN: int(30, 3, 10_000),
  /** Public (no login) endpoints per minute per IP: booking engine, digital menu, website config. */
  RATE_LIMIT_PUBLIC_PER_MIN: int(300, 10, 100_000),
  METRICS_ENABLED: bool(true),
  /**
   * Where the PMS state lives. "document" = the v1 single FULL_PMS_BACKUP document (default). "collections" = one
   * MongoDB collection per entity (pms_rooms, pms_bookings, ...), created by the migrations in
   * apps/api/src/migrations. The server refuses to start when this does not match the database (see
   * docs/DATABASE_MIGRATION.md), so a migrated database is never written in the old format by mistake.
   */
  STATE_STORAGE: z.enum(['document', 'collections', 'mysql']).optional().default('document'),
  /**
   * STATE_STORAGE=mysql: MySQL 8.4 (InnoDB) database, mysql://user:password@host:3306/<database>. MongoDB is then not
   * used at all. The database must have been filled by `npm run migrate:mysql` (or MYSQL_ALLOW_EMPTY=true for a new,
   * empty installation): the server refuses to start on an empty MySQL database so no hotel ever sees an empty PMS.
   */
  MYSQL_URL: z.string().optional().default(''),
  MYSQL_POOL_SIZE: int(10, 1, 200),
  MYSQL_ALLOW_EMPTY: bool(false),
});

export type Env = {
  port: number;
  nodeEnv: 'development' | 'production' | 'test';
  isProductionMode: boolean;
  mongodbUri: string;
  corsOrigins: string[];
  trustProxy: string | number;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  logFormat: 'json' | 'pretty';
  slowApiMs: number;
  slowQueryMs: number;
  requestTimeoutMs: number;
  longRequestTimeoutMs: number;
  mongo: { maxPoolSize: number; minPoolSize: number; serverSelectionTimeoutMS: number; socketTimeoutMS: number; waitQueueTimeoutMS: number };
  shutdownDrainMs: number;
  serveWeb: boolean;
  rateLimit: { enabled: boolean; apiPerMin: number; authPer15Min: number; publicPerMin: number };
  metricsEnabled: boolean;
  stateStorage: 'document' | 'collections' | 'mysql';
  mysql: { url: string; poolSize: number; allowEmpty: boolean };
};

export function loadEnv(source: NodeJS.ProcessEnv = process.env, opts: { requireMongo?: boolean } = {}): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => ` - ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid configuration:\n${lines.join('\n')}`);
  }
  const e = parsed.data;
  const mongodbUri = e.MONGODB_URI.trim();
  const mysqlUrl = e.MYSQL_URL.trim();
  if (e.STATE_STORAGE === 'mysql') {
    if ((opts.requireMongo ?? true) && !/^mysql:\/\/[^/]+\/[^/?]+/.test(mysqlUrl)) {
      throw new Error('Invalid configuration:\n - MYSQL_URL must look like mysql://user:password@host:3306/<database> when STATE_STORAGE=mysql');
    }
  } else if ((opts.requireMongo ?? true) && !/^mongodb(\+srv)?:\/\//.test(mongodbUri)) {
    throw new Error('Invalid configuration:\n - MONGODB_URI must start with mongodb:// or mongodb+srv://');
  }
  const isProductionMode = e.DIRECTSTAY_MODE === 'production';
  return {
    port: e.PORT,
    nodeEnv: e.NODE_ENV,
    isProductionMode,
    mongodbUri,
    corsOrigins: e.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean),
    trustProxy: /^\d+$/.test(e.TRUST_PROXY.trim()) ? Number(e.TRUST_PROXY.trim()) : e.TRUST_PROXY.trim() || 'loopback',
    logLevel: e.LOG_LEVEL,
    logFormat: e.LOG_FORMAT || (e.NODE_ENV === 'production' || isProductionMode ? 'json' : 'pretty'),
    slowApiMs: e.SLOW_API_MS,
    slowQueryMs: e.SLOW_QUERY_MS,
    requestTimeoutMs: e.REQUEST_TIMEOUT_MS,
    longRequestTimeoutMs: e.LONG_REQUEST_TIMEOUT_MS,
    mongo: {
      maxPoolSize: e.MONGO_MAX_POOL_SIZE,
      minPoolSize: e.MONGO_MIN_POOL_SIZE,
      serverSelectionTimeoutMS: e.MONGO_SERVER_SELECTION_TIMEOUT_MS,
      socketTimeoutMS: e.MONGO_SOCKET_TIMEOUT_MS,
      waitQueueTimeoutMS: e.MONGO_WAIT_QUEUE_TIMEOUT_MS,
    },
    shutdownDrainMs: e.SHUTDOWN_DRAIN_MS,
    serveWeb: e.SERVE_WEB,
    rateLimit: {
      enabled: e.RATE_LIMIT_ENABLED,
      apiPerMin: e.RATE_LIMIT_API_PER_MIN,
      authPer15Min: e.RATE_LIMIT_AUTH_PER_15MIN,
      publicPerMin: e.RATE_LIMIT_PUBLIC_PER_MIN,
    },
    metricsEnabled: e.METRICS_ENABLED,
    stateStorage: e.STATE_STORAGE,
    mysql: { url: mysqlUrl, poolSize: e.MYSQL_POOL_SIZE, allowEmpty: e.MYSQL_ALLOW_EMPTY },
  };
}

let cached: Env | null = null;
/** Process-wide config (validated on first use). */
export function env(): Env {
  if (!cached) cached = loadEnv(process.env, { requireMongo: false });
  return cached;
}
/** Tests only. */
export function resetEnvCache(): void {
  cached = null;
}
