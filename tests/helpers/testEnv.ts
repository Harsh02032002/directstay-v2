/**
 * Shared helpers for tests that need a running API and a TEST database. They refuse to run against anything that
 * does not look like a throw-away test database, so they can never touch production data.
 */
import crypto from 'node:crypto';
import type { Db } from 'mongodb';
import { readCollectionState } from '../../apps/api/src/db/collectionStateStore';
import { storedStorageMode } from '../../apps/api/src/db/storageMode';
import { openTestDb, testStorage } from './testDb';

export const API_BASE = process.env.TEST_API_BASE_URL || 'http://127.0.0.1:3000';
const TEST_DB_RE = /(test|local|sandbox|staging|dev|qa|e2e|ci)/i;

export function testDbName(uri?: string): string {
  const u = uri ?? (testStorage() === 'mysql' ? process.env.MYSQL_TEST_URL || '' : process.env.TEST_MONGODB_URI || '');
  const my = u.match(/^mysql:\/\/[^/]+\/([^?]+)/);
  if (my) return decodeURIComponent(my[1]);
  const m = u.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/);
  return m ? decodeURIComponent(m[1]) : '';
}

/** Why the DB-backed tests cannot run here, or '' when they can. */
export function skipReason(): string {
  const uri = testStorage() === 'mysql' ? process.env.MYSQL_TEST_URL || '' : process.env.TEST_MONGODB_URI || '';
  if (!uri) return testStorage() === 'mysql' ? 'MYSQL_TEST_URL is not set' : 'TEST_MONGODB_URI is not set (runs in CI job db-tests)';
  if (!TEST_DB_RE.test(testDbName(uri))) return `refusing non-test database "${testDbName(uri)}"`;
  return '';
}

/** Fixture-creating tests only run on a CI database (name contains "ci") unless explicitly allowed. */
export function fixtureSkipReason(): string {
  const base = skipReason();
  if (base) return base;
  if (/ci/i.test(testDbName()) || process.env.ALLOW_TEST_FIXTURES === '1') return '';
  return 'creates fixture hotels: only on a CI database or with ALLOW_TEST_FIXTURES=1';
}

export async function withTestDb<T>(fn: (db: Db) => Promise<T>): Promise<T> {
  const handle = await openTestDb(process.env.TEST_MONGODB_URI || '', testDbName());
  try {
    return await fn(handle.db);
  } finally {
    await handle.close();
  }
}

/**
 * Reads the persisted PMS state directly from the database using whichever storage mode it is in:
 * `pms_app_state` (`FULL_PMS_BACKUP`) in document mode, the per-entity collections in collections mode, or the
 * MySQL state tables with TEST_STORAGE=mysql.
 * Does not hit the API or any in-memory cache, so assertions verify real MongoDB durability in both modes.
 */
export async function readPersistedStateDoc(
  db: Db
): Promise<{ _id: string; data: Record<string, any>; updatedAt: string } | null> {
  // MySQL: the handle from openTestDb reads the state from the MySQL state tables (tests/helpers/testDb.ts).
  if (testStorage() === 'mysql') return (await db.collection('pms_app_state').findOne({ _id: 'FULL_PMS_BACKUP' as any })) as any;
  if ((await storedStorageMode(db)) === 'collections') {
    const stored = await readCollectionState(db);
    return stored ? stored.doc : null;
  }
  return (await db.collection('pms_app_state').findOne({ _id: 'FULL_PMS_BACKUP' as any })) as any;
}

export const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');

export async function api(
  path: string,
  opts: { method?: string; token?: string; headers?: Record<string, string>; body?: unknown } = {}
): Promise<{ status: number; data: any; headers: Headers }> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: opts.method || 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(opts.token ? { 'x-session-token': opts.token, Authorization: `Bearer ${opts.token}` } : {}),
      ...(opts.headers || {}),
    },
    ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
  });
  const text = await res.text();
  let data: any = text;
  try {
    data = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, data, headers: res.headers };
}

export async function login(username: string, password: string, extra: Record<string, unknown> = {}) {
  const r = await api('/api/auth/login', { method: 'POST', body: { username, password, recordAuditLog: false, ...extra } });
  return { ...r, token: String(r.data?.token || r.data?.sessionToken || '') };
}

export async function superAdminToken(): Promise<string> {
  const r = await login('superadmin', process.env.TEST_SUPERADMIN_PASSWORD || 'admin123', { role: 'SuperAdmin' });
  if (r.status !== 200 || !r.token) throw new Error(`SuperAdmin login failed (${r.status}): ${JSON.stringify(r.data)}`);
  return r.token;
}
