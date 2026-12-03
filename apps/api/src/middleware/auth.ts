import type { Request, RequestHandler } from 'express';
import type { Role } from '@directstay/shared';
import { HttpError } from './errors';

export interface Session {
  username: string;
  role: Role | string;
  hotelId: string;
  isSuperAdmin?: boolean;
  expiresAt: number;
}

/** Where sessions are looked up. v2 reads the SAME `pms_sessions` collection v1 writes, so one login works in both. */
export interface SessionStore {
  find(token: string): Promise<Session | null>;
}

export interface AuthContext {
  session: Session;
  /** The hotel this request may act on (tenant isolation already enforced). */
  hotelId: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthContext;
  }
}

function extractToken(req: Request): string {
  const header = String(req.headers['x-session-token'] || '').trim();
  if (header) return header;
  const bearer = String(req.headers.authorization || '');
  if (bearer.toLowerCase().startsWith('bearer ')) return bearer.slice(7).trim();
  return String(req.query.token || '').trim(); // EventSource cannot send headers
}

export function requireAuth(store: SessionStore): RequestHandler {
  return async (req, _res, next) => {
    try {
      const token = extractToken(req);
      if (!token) throw new HttpError(401, 'unauthenticated', 'Please sign in.');
      const session = await store.find(token);
      if (!session || session.expiresAt < Date.now()) throw new HttpError(401, 'session_expired', 'Your session has expired. Please sign in again.');
      const isSuper = session.role === 'SuperAdmin' || Boolean(session.isSuperAdmin && session.hotelId === 'SUPERADMIN');
      const requested = String(req.query.hotelId || req.headers['x-hotel-id'] || '').trim();
      if (!isSuper && requested && requested !== session.hotelId) {
        throw new HttpError(403, 'forbidden_hotel', 'You cannot access another hotel.');
      }
      const hotelId = isSuper ? requested || session.hotelId : session.hotelId;
      if (!hotelId || hotelId === 'SUPERADMIN') throw new HttpError(400, 'hotel_required', 'Select a hotel first.');
      req.auth = { session, hotelId };
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Mongo-backed store with a short cache (sessions are read on every request). */
export function mongoSessionStore(find: (token: string) => Promise<any | null>, ttlMs = 30_000): SessionStore {
  const cache = new Map<string, { at: number; session: Session | null }>();
  return {
    async find(token) {
      const hit = cache.get(token);
      if (hit && Date.now() - hit.at < ttlMs) return hit.session;
      const doc = await find(token);
      const session: Session | null = doc
        ? { username: doc.username, role: doc.role, hotelId: doc.hotelId, isSuperAdmin: doc.isSuperAdmin, expiresAt: Number(doc.expiresAt || 0) }
        : null;
      cache.set(token, { at: Date.now(), session });
      return session;
    },
  };
}
