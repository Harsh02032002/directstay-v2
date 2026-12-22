/**
 * MySQL 8.4 (InnoDB) connection pool for STATE_STORAGE=mysql.
 *
 * One pool per process, bounded (MYSQL_POOL_SIZE), UTC, utf8mb4. JSON documents are read as text (`jsonStrings`) and
 * decoded by ejson.ts so dates and binary data keep their JavaScript types.
 */
import { metrics } from '../../utils/metrics';
import mysql, { type Pool, type PoolConnection } from 'mysql2/promise';

export type { Pool, PoolConnection };

export interface MySqlPoolOptions {
  connectionLimit?: number;
  connectTimeoutMs?: number;
}

/** Database name in mysql://user:pass@host:port/<db>?... */
export function mysqlDatabaseName(url: string): string {
  try {
    return decodeURIComponent(new URL(url).pathname.replace(/^\//, '')) || '';
  } catch {
    return '';
  }
}

/** The URL without its password, for logs. */
export function maskMySqlUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.password) u.password = '****';
    return u.toString();
  } catch {
    return 'mysql://(invalid url)';
  }
}

/**
 * MySQL 8.4 accounts use caching_sha2_password. Without TLS the first login needs the server's RSA key, which mysql2
 * does not fetch unless the URL allows it. Adds the fix to that error message (docs/MYSQL_MIGRATION.md §2).
 */
export function explainMySqlConnectError(err: any): Error {
  const message = String(err?.message || err);
  if (!/caching_sha2_password|allowPublicKeyRetrieval/i.test(message)) return err instanceof Error ? err : new Error(message);
  const out: any = new Error(
    `${message}\nFix: add ?ssl={"rejectUnauthorized":true} to MYSQL_URL (TLS; for a database on another machine), or ` +
      `?allowPublicKeyRetrieval=true when MySQL runs on the same machine / private network. See docs/MYSQL_MIGRATION.md.`
  );
  out.code = err?.code;
  return out;
}

export function createMySqlPool(url: string, opts: MySqlPoolOptions = {}): Pool {
  if (!/^mysql:\/\//i.test(url)) throw new Error('MYSQL_URL must start with mysql://');
  if (!mysqlDatabaseName(url)) throw new Error('MYSQL_URL must name a database (mysql://user:pass@host:3306/<database>)');
  return mysql.createPool({
    uri: url,
    connectionLimit: opts.connectionLimit ?? 10,
    waitForConnections: true,
    queueLimit: 0,
    maxIdle: Math.min(opts.connectionLimit ?? 10, 10),
    idleTimeout: 60_000,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10_000,
    connectTimeout: opts.connectTimeoutMs ?? 10_000,
    charset: 'utf8mb4',
    timezone: 'Z',
    dateStrings: true,
    supportBigNumbers: true,
    jsonStrings: true,
    multipleStatements: false,
  });
}

/** Runs `fn` in one InnoDB transaction (READ COMMITTED), committing on success and rolling back on error. */
export async function withTransaction<T>(pool: Pool, fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    await conn.beginTransaction();
    try {
      const out = await fn(conn);
      const commitStarted = performance.now();
      await conn.commit();
      metrics.recordTiming('mysql.commitMs', performance.now() - commitStarted);
      return out;
    } catch (err) {
      await conn.rollback().catch(() => undefined);
      throw err;
    }
  } finally {
    conn.release();
  }
}

/** True for MySQL deadlock / lock-wait errors that are safe to retry. */
export function isRetryableMySqlError(err: any): boolean {
  return err?.errno === 1213 || err?.errno === 1205 || err?.code === 'ER_LOCK_DEADLOCK' || err?.code === 'ER_LOCK_WAIT_TIMEOUT';
}

export async function retryOnDeadlock<T>(fn: () => Promise<T>, attempts = 4): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i >= attempts || !isRetryableMySqlError(err)) throw err;
      await new Promise((r) => setTimeout(r, 20 * i + Math.floor(Math.random() * 30)));
    }
  }
}

export const q = (name: string) => '`' + name.replace(/`/g, '``') + '`';
