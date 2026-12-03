import type { Request, RequestHandler } from 'express';
import type { Role } from '@directstay/shared';
import { HttpError } from './error.middleware';
import { currentContext } from '../platform/requestContext';

export interface Session {
  username: string;
  role: Role | string;
  hotelId: string;
  isSuperAdmin?: boolean;
  expiresAt: number;
}

/**
 * Where sessions are looked up. Inside the running server this is the server's own session registry (the same one
 * v1 routes use), so logout and expiry take effect immediately for /api/v2 too.
 */
export interface SessionStore {
  find(token: string): Promise<Session | null>;
}

export interface AuthContext {
  session: Session;
  /** The hotel this request may act on (set by hotelScope()). */
  hotelId: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthContext;
  }
}

export function extractToken(req: Request): string {
  const header = String(req.headers['x-session-token'] || '').trim();
  if (header) return header;
  const bearer = String(req.headers.authorization || '');
  if (bearer.toLowerCase().startsWith('bearer ')) return bearer.slice(7).trim();
  // EventSource cannot send headers, so only the live-update stream accepts the token in the URL.
  if (req.path.endsWith('/events') || req.path.endsWith('/stream')) return String(req.query.token || '').trim();
  return '';
}

export function isSuperAdminSession(s: Session): boolean {
  return s.role === 'SuperAdmin' || Boolean(s.isSuperAdmin && s.hotelId === 'SUPERADMIN');
}

/** 401 unless the request carries a valid, unexpired session. Sets req.auth.session. */
export function requireAuth(store: SessionStore): RequestHandler {
  return async (req, _res, next) => {
    try {
      const token = extractToken(req);
      if (!token) throw new HttpError(401, 'unauthenticated', 'Please sign in.');
      const session = await store.find(token);
      if (!session || !session.expiresAt || session.expiresAt < Date.now()) {
        throw new HttpError(401, 'session_expired', 'Your session has expired. Please sign in again.');
      }
      req.auth = { session, hotelId: '' };
      const ctx = currentContext();
      if (ctx) {
        ctx.userRole = String(session.role);
        ctx.username = session.username;
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Mongo-backed store for the standalone API (src/index.ts). A short cache bounds the cost of a lookup per request. */
export function mongoSessionStore(find: (token: string) => Promise<any | null>, ttlMs = 5_000): SessionStore {
  const cache = new Map<string, { at: number; session: Session | null }>();
  return {
    async find(token) {
      const hit = cache.get(token);
      if (hit && Date.now() - hit.at < ttlMs) return hit.session;
      const doc = await find(token);
      const session: Session | null = doc
        ? { username: doc.username, role: doc.role, hotelId: String(doc.hotelId || ''), isSuperAdmin: doc.isSuperAdmin, expiresAt: Number(doc.expiresAt || 0) }
        : null;
      if (cache.size > 10_000) cache.clear();
      cache.set(token, { at: Date.now(), session });
      return session;
    },
  };
}
