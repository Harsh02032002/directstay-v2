import type { RequestHandler } from 'express';
import { HttpError } from './error.middleware';
import { isSuperAdminSession } from './auth.middleware';

/**
 * Role groups, matching how v1 normalises roles on the server (legacy/server.ts normalizeRole): reception,
 * accounts, housekeeping and managers all act as hotel "Admin" users; screen-level permissions are enforced by the
 * UI permission matrix. Server-side checks here protect the actions that must never depend on the UI alone.
 */
const ROLE_ALIASES: Record<string, string> = {
  superadmin: 'SuperAdmin',
  super_admin: 'SuperAdmin',
  owner: 'Owner',
  hotel_owner: 'Owner',
  hotelowner: 'Owner',
};

export function normalizeRole(raw: unknown): string {
  const r = String(raw || '').trim();
  return ROLE_ALIASES[r.toLowerCase()] || r;
}

/** Allows only the listed roles. SuperAdmin is allowed everywhere. */
export function requireRole(...roles: string[]): RequestHandler {
  const allowed = new Set(roles.map(normalizeRole));
  return (req, _res, next) => {
    const s = req.auth?.session;
    if (!s) return next(new HttpError(401, 'unauthenticated', 'Please sign in.'));
    if (isSuperAdminSession(s) || allowed.has(normalizeRole(s.role))) return next();
    next(new HttpError(403, 'forbidden_role', 'Your role is not allowed to do this.'));
  };
}

export const requireSuperAdmin = (): RequestHandler => requireRole('SuperAdmin');
