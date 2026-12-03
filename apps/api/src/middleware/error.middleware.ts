import type { ErrorRequestHandler, Request, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';
import type { ApiFailure } from '@directstay/shared';
import { currentContext } from '../platform/requestContext';
import { logger } from '../utils/logger';
import { metrics } from '../utils/metrics';

/** Throw this from routes and services; the error handler turns it into the standard failure response. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
  }
}

/** /api/v2 answers `{ success:false, error:{ code, message, requestId } }`. v1 routes keep their flat shape. */
export function isV2Request(req: Request): boolean {
  return String(req.originalUrl || req.url || '').startsWith('/api/v2');
}

/**
 * Sends a failure in the shape the caller expects. v1 screens read `error` as a string (`json.error || json.message`),
 * so v1 paths get `{ success:false, error:"…", code, requestId }`; v2 paths get the structured envelope.
 */
export function sendError(req: Request, res: Response, status: number, code: string, message: string, details?: unknown): void {
  if (res.headersSent) return;
  const requestId = currentContext()?.requestId || (req as any).requestId;
  if (isV2Request(req)) {
    const body: ApiFailure = { success: false, error: { code, message, requestId, ...(details !== undefined ? { details } : {}) } };
    res.status(status).json(body);
  } else {
    res.status(status).json({ success: false, error: message, code, requestId });
  }
}

export const notFound: RequestHandler = (req, _res, next) => next(new HttpError(404, 'not_found', `No route for ${req.method} ${req.path}`));

/** Translates any thrown error into a status + stable code. Unknown errors never leak their text to the client. */
export function classifyError(err: any): { status: number; code: string; message: string; details?: unknown; expected: boolean } {
  if (err instanceof HttpError) return { status: err.status, code: err.code, message: err.message, details: err.details, expected: err.status < 500 };
  if (err instanceof ZodError) {
    return {
      status: 400,
      code: 'validation_failed',
      message: 'Some fields are missing or invalid.',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      expected: true,
    };
  }
  if (err?.type === 'entity.too.large') return { status: 413, code: 'payload_too_large', message: 'The data sent is too large.', expected: true };
  if (err?.type === 'entity.parse.failed') return { status: 400, code: 'invalid_json', message: 'The request body is not valid JSON.', expected: true };
  if (err?.code === 11000) return { status: 409, code: 'duplicate', message: 'This record already exists.', expected: true };
  const name = String(err?.name || '');
  if (/MongoServerSelectionError|MongoNetworkError|MongoNetworkTimeoutError|MongoPoolClearedError|MongoWaitQueueTimeoutError/.test(name)) {
    return { status: 503, code: 'database_unavailable', message: 'The database is not reachable right now. Please try again in a moment.', expected: false };
  }
  if (name === 'StateConflictError') return { status: 409, code: 'state_conflict', message: String(err.message || 'Data changed elsewhere. Please reload.'), expected: true };
  if (name === 'IdempotencyConflictError') return { status: 409, code: 'request_in_progress', message: String(err.message), expected: true };
  return { status: 500, code: 'internal_error', message: 'Something went wrong on the server.', expected: false };
}

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  const c = classifyError(err);
  metrics.increment(`http.errors.${c.code}`);
  if (!c.expected) logger.error('request.failed', { status: c.status, code: c.code, err });
  if (res.headersSent) return next(err);
  sendError(req, res, c.status, c.code, c.message, c.details);
};

/** Lets async route handlers throw (Express 4 does not catch rejected promises by itself). */
export const asyncHandler =
  (fn: (...args: Parameters<RequestHandler>) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };
