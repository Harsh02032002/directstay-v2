import type { RequestHandler } from 'express';
import { HttpError } from './error.middleware';
import { isSuperAdminSession } from './auth.middleware';
import { currentContext } from '../platform/requestContext';

/**
 * Decides which hotel the request acts on. Staff, admins and owners can only ever act on the hotel of their own
 * session: asking for another hotel is refused (403), never silently switched. A SuperAdmin must name the hotel.
 * Every repository call then filters by req.auth.hotelId, so one hotel can never read or change another's data.
 */
export function hotelScope(): RequestHandler {
  return (req, _res, next) => {
    const session = req.auth?.session;
    if (!session) return next(new HttpError(401, 'unauthenticated', 'Please sign in.'));
    const requested = String(req.headers['x-hotel-id'] || (typeof req.query.hotelId === 'string' ? req.query.hotelId : '') || '').trim();
    const isSuper = isSuperAdminSession(session);
    if (!isSuper && requested && requested !== session.hotelId) {
      return next(new HttpError(403, 'forbidden_hotel', 'You cannot access another hotel.'));
    }
    const hotelId = isSuper ? requested : session.hotelId;
    if (!hotelId || hotelId === 'SUPERADMIN') return next(new HttpError(400, 'hotel_required', 'Select a hotel first.'));
    req.auth!.hotelId = hotelId;
    const ctx = currentContext();
    if (ctx) ctx.hotelId = hotelId;
    next();
  };
}
