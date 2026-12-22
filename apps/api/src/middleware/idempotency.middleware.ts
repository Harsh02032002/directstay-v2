import { createHash } from 'node:crypto';
import type { RequestHandler } from 'express';
import type { Db } from 'mongodb';
import { HttpError } from './error.middleware';
import { IDEMPOTENCY_HEADER, LEGACY_IDEMPOTENCY_HEADER } from '../config/constants';
import { logger } from '../utils/logger';
import { metrics } from '../utils/metrics';
import { packIdempotencyResponse, unpackIdempotencyResponse } from '../db/idempotencyResponse';

export type ClaimResult =
  | { state: 'new' }
  | { state: 'replay'; response: { status: number; body: unknown } }
  | { state: 'in_progress' }
  | { state: 'mismatch' };

/** Durable record of each idempotency key: one per (hotel, operation, key). */
export interface IdempotencyStore {
  claim(id: string, fingerprint: string, meta: { hotelId: string; scope: string }): Promise<ClaimResult>;
  complete(id: string, response: { status: number; body: unknown }): Promise<void>;
  release(id: string): Promise<void>;
}

/**
 * A pending claim younger than this belongs to a request that may still be running (writes time out after
 * LONG_REQUEST_TIMEOUT_MS = 120 s), so a repeat is answered "in progress" instead of running twice.
 */
const PENDING_GRACE_MS = 150_000;
const KEEP_DAYS = 30;

/** Same `idempotency_keys` collection and id format as the v1 helpers (db/statePersistence.ts claimIdempotencyKey). */
export function mongoIdempotencyStore(getDb: () => Db | null): IdempotencyStore {
  let indexed = false;
  const col = () => {
    const db = getDb();
    if (!db) throw new HttpError(503, 'database_unavailable', 'The database is not reachable right now. Please try again in a moment.');
    const c = db.collection<any>('idempotency_keys');
    if (!indexed) {
      indexed = true;
      c.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0, name: 'ttl_expiresAt' }).catch(() => {});
    }
    return c;
  };
  const claim = async (id: string, fingerprint: string, meta: { hotelId: string; scope: string }, attempt = 0): Promise<ClaimResult> => {
      const now = new Date();
      const doc = { _id: id, hotelId: meta.hotelId, scope: meta.scope, fingerprint, status: 'pending', createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + KEEP_DAYS * 86_400_000) };
      try {
        await col().insertOne(doc);
        return { state: 'new' };
      } catch (err: any) {
        if (err?.code !== 11000) throw err;
      }
      const existing = await col().findOne({ _id: id });
      // Removed between our insert and read (TTL expiry): try once more.
      if (!existing) return attempt < 1 ? claim(id, fingerprint, meta, attempt + 1) : { state: 'in_progress' };
      if (existing.fingerprint && existing.fingerprint !== fingerprint) return { state: 'mismatch' };
      if (existing.status === 'completed' && existing.response) return { state: 'replay', response: unpackIdempotencyResponse(existing) };
      const age = Date.now() - Date.parse(existing.createdAt || '');
      if (Number.isFinite(age) && age < PENDING_GRACE_MS) return { state: 'in_progress' };
      // The original request died before finishing (crash / restart). Take the key over atomically.
      const taken = await col().findOneAndUpdate(
        { _id: id, status: 'pending', createdAt: existing.createdAt },
        { $set: { createdAt: now.toISOString(), fingerprint } },
        { returnDocument: 'after' }
      );
      return taken ? { state: 'new' } : { state: 'in_progress' };
  };
  return {
    claim: (id, fingerprint, meta) => claim(id, fingerprint, meta),
    async complete(id, response) {
      const packed: any = await packIdempotencyResponse(response).catch(() => ({ response }));
      if (packed.responseBytes) {
        metrics.recordTiming('idempotency.responseKB', packed.responseBytes / 1024);
        metrics.recordTiming('idempotency.storedKB', String(packed.responseGz || '').length / 1024);
      }
      await col().updateOne({ _id: id }, { $set: { status: 'completed', completedAt: new Date().toISOString(), ...packed } });
    },
    async release(id) {
      await col().deleteOne({ _id: id, status: 'pending' });
    },
  };
}

export function memoryIdempotencyStore(): IdempotencyStore & { size(): number } {
  const rows = new Map<string, { fingerprint: string; status: 'pending' | 'completed'; response?: { status: number; body: unknown } }>();
  return {
    async claim(id, fingerprint) {
      const r = rows.get(id);
      if (!r) {
        rows.set(id, { fingerprint, status: 'pending' });
        return { state: 'new' };
      }
      if (r.fingerprint !== fingerprint) return { state: 'mismatch' };
      if (r.status === 'completed' && r.response) return { state: 'replay', response: r.response };
      return { state: 'in_progress' };
    },
    async complete(id, response) {
      const r = rows.get(id);
      if (r) Object.assign(r, { status: 'completed', response });
    },
    async release(id) {
      if (rows.get(id)?.status === 'pending') rows.delete(id);
    },
    size: () => rows.size,
  };
}

export function requestFingerprint(method: string, path: string, body: unknown): string {
  return createHash('sha256').update(`${method} ${path}\n${JSON.stringify(body ?? null)}`).digest('hex');
}

/**
 * Makes a write safe to repeat. The browser sends an `Idempotency-Key` header (a new random key per user action,
 * reused for automatic retries of that action). The first request runs; a repeat with the same key gets the first
 * answer back (header `Idempotent-Replayed: true`) instead of running again; a repeat while the first is still
 * running gets 409; the same key with different data gets 422.
 * The key is marked completed BEFORE the answer is sent, so a retry can never slip in between.
 * Failed requests (4xx/5xx) release the key, so the user can correct the data and try again.
 */
export function idempotent(store: IdempotencyStore, opts: { scope: string; required?: boolean }): RequestHandler {
  return async (req, res, next) => {
    try {
      const key = String(req.headers[IDEMPOTENCY_HEADER] || req.headers[LEGACY_IDEMPOTENCY_HEADER] || '').trim();
      if (!key) {
        if (opts.required) throw new HttpError(428, 'idempotency_key_required', 'This action needs an Idempotency-Key header.');
        return next();
      }
      if (!/^[A-Za-z0-9._:-]{8,128}$/.test(key)) throw new HttpError(400, 'invalid_idempotency_key', 'The Idempotency-Key header is not valid.');
      const hotelId = req.auth?.hotelId || 'none';
      const id = `${hotelId}:${opts.scope}:${key}`;
      const fingerprint = requestFingerprint(req.method, req.baseUrl + req.path, req.body);
      const claim = await store.claim(id, fingerprint, { hotelId, scope: opts.scope });
      if (claim.state === 'replay') {
        metrics.increment('idempotency.replayed');
        res.setHeader('Idempotent-Replayed', 'true');
        return res.status(claim.response.status).json(claim.response.body);
      }
      if (claim.state === 'in_progress') throw new HttpError(409, 'request_in_progress', 'This action is already being processed. Please wait a moment.');
      if (claim.state === 'mismatch') throw new HttpError(422, 'idempotency_key_reused', 'This request id was already used for different data.');

      const originalJson = res.json.bind(res);
      res.json = ((body: unknown) => {
        const status = res.statusCode;
        if (status >= 200 && status < 300) {
          store
            .complete(id, { status, body })
            .catch((err) => {
              // The business change is already committed; a missing completion only means a later retry gets 409.
              metrics.increment('idempotency.complete_failed');
              logger.error('idempotency.complete_failed', { scope: opts.scope, err });
            })
            .finally(() => originalJson(body));
        } else {
          store
            .release(id)
            .catch(() => {})
            .finally(() => originalJson(body));
        }
        return res;
      }) as any;
      next();
    } catch (err) {
      next(err);
    }
  };
}
