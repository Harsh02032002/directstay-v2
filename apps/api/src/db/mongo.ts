import { MongoClient, type Db, type MongoClientOptions } from 'mongodb';
import { currentContext, type RequestContext } from '../platform/requestContext';
import { logger } from '../utils/logger';
import { metrics } from '../utils/metrics';

export interface MongoSettings {
  maxPoolSize: number;
  minPoolSize: number;
  serverSelectionTimeoutMS: number;
  socketTimeoutMS: number;
  waitQueueTimeoutMS: number;
}

export const DEFAULT_MONGO_SETTINGS: MongoSettings = {
  maxPoolSize: 50,
  minPoolSize: 0,
  serverSelectionTimeoutMS: 8_000,
  socketTimeoutMS: 120_000,
  waitQueueTimeoutMS: 10_000,
};

/** One place for connection options: bounded pool, timeouts everywhere, compression, retryable reads / writes. */
export function mongoClientOptions(s: Partial<MongoSettings> = {}): MongoClientOptions {
  const o = { ...DEFAULT_MONGO_SETTINGS, ...s };
  return {
    appName: 'directstay-api',
    maxPoolSize: o.maxPoolSize,
    minPoolSize: o.minPoolSize,
    maxIdleTimeMS: 300_000,
    waitQueueTimeoutMS: o.waitQueueTimeoutMS,
    serverSelectionTimeoutMS: o.serverSelectionTimeoutMS,
    connectTimeoutMS: Math.min(o.serverSelectionTimeoutMS, 10_000),
    socketTimeoutMS: o.socketTimeoutMS,
    retryReads: true,
    retryWrites: true,
    compressors: ['zlib'],
    monitorCommands: true,
  };
}

const IGNORED_COMMANDS = new Set(['hello', 'isMaster', 'ismaster', 'ping', 'saslStart', 'saslContinue', 'buildInfo', 'endSessions', 'killCursors']);
const poolState = { inUse: 0, created: 0, closed: 0, checkoutFailed: 0, cleared: 0, heartbeatFailures: 0 };

export function mongoPoolStats() {
  return { ...poolState };
}

/**
 * Times every MongoDB command: per-command metrics, slow-query warnings (command and collection only, never filter
 * values, which can hold guest data), DB time per request (so a slow API shows whether the time went to MongoDB),
 * plus pool health (connections in use, checkout failures, pool resets, failed heartbeats).
 */
export function attachMongoMonitoring(client: MongoClient, opts: { slowQueryMs: number }): void {
  if ((client as any).__dsMonitored) return;
  (client as any).__dsMonitored = true;
  // commandStarted runs inside the caller's async context; the matching succeeded/failed event does not.
  const started = new Map<number, { ctx?: RequestContext; collection?: string }>();
  const finish = (ev: any, failed: boolean) => {
    const s = started.get(ev.requestId);
    started.delete(ev.requestId);
    if (IGNORED_COMMANDS.has(ev.commandName)) return;
    const ms = Number(ev.duration) || 0;
    metrics.recordDbCommand(ev.commandName, ms, failed, opts.slowQueryMs);
    if (s?.ctx) {
      s.ctx.dbTimeMs += ms;
      s.ctx.dbOps += 1;
    }
    if (ms >= opts.slowQueryMs || failed) {
      logger.warn(failed ? 'db.command_failed' : 'db.slow_query', {
        requestId: s?.ctx?.requestId,
        hotelId: s?.ctx?.hotelId,
        command: ev.commandName,
        collection: s?.collection,
        ms: Math.round(ms),
        ...(failed ? { error: String(ev.failure?.codeName || ev.failure?.message || 'failed').slice(0, 200) } : {}),
      });
    }
  };
  client.on('commandStarted', (ev: any) => {
    if (IGNORED_COMMANDS.has(ev.commandName)) return;
    const target = ev.command?.[ev.commandName];
    if (started.size > 20_000) started.clear();
    started.set(ev.requestId, { ctx: currentContext(), collection: typeof target === 'string' ? target : undefined });
  });
  client.on('commandSucceeded', (ev: any) => finish(ev, false));
  client.on('commandFailed', (ev: any) => finish(ev, true));
  client.on('connectionCheckedOut', () => void poolState.inUse++);
  client.on('connectionCheckedIn', () => void (poolState.inUse = Math.max(0, poolState.inUse - 1)));
  client.on('connectionCreated', () => void poolState.created++);
  client.on('connectionClosed', () => void poolState.closed++);
  client.on('connectionCheckOutFailed', (ev: any) => {
    poolState.checkoutFailed++;
    metrics.increment('db.pool.checkout_failed');
    logger.warn('db.pool_checkout_failed', { reason: String(ev?.reason || '') });
  });
  client.on('connectionPoolCleared', () => {
    poolState.cleared++;
    metrics.increment('db.pool.cleared');
    logger.warn('db.pool_cleared');
  });
  let lastHeartbeatLog = 0;
  client.on('serverHeartbeatFailed', (ev: any) => {
    poolState.heartbeatFailures++;
    if (Date.now() - lastHeartbeatLog > 60_000) {
      lastHeartbeatLog = Date.now();
      logger.warn('db.heartbeat_failed', { error: String(ev?.failure?.message || '').slice(0, 200) });
    }
  });
}

/** Ping with a deadline (readiness checks must answer fast even when the database hangs). */
export async function pingDb(db: Db | null, timeoutMs = 2_000): Promise<boolean> {
  if (!db) return false;
  let timer: NodeJS.Timeout | undefined;
  try {
    const result = await Promise.race([
      db.command({ ping: 1 }).then((r) => r?.ok === 1),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      }),
    ]);
    return result;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

let client: MongoClient | null = null;
let connecting: Promise<Db> | null = null;

/** One shared connection for the standalone API process (src/index.ts). Concurrent callers share one connect. */
export async function connectMongo(uri: string, settings: Partial<MongoSettings> = {}, slowQueryMs = 200): Promise<Db> {
  if (client) return client.db();
  if (!connecting) {
    connecting = (async () => {
      const c = new MongoClient(uri, mongoClientOptions(settings));
      attachMongoMonitoring(c, { slowQueryMs });
      await c.connect();
      client = c;
      return c.db();
    })().finally(() => {
      connecting = null;
    });
  }
  return connecting;
}

export async function closeMongo(): Promise<void> {
  await client?.close();
  client = null;
}
