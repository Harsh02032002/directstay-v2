import type { ErrorRequestHandler, RequestHandler } from 'express';

/** Throw this from routes/services; the error handler turns it into `{ ok:false, error }` with the right status. */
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

export const notFound: RequestHandler = (req, _res, next) => next(new HttpError(404, 'not_found', `No route for ${req.method} ${req.path}`));

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const status = err instanceof HttpError ? err.status : err?.type === 'entity.too.large' ? 413 : 500;
  const code = err instanceof HttpError ? err.code : status === 413 ? 'payload_too_large' : 'internal_error';
  if (status >= 500) console.error(`[error] ${req.method} ${req.path}`, err);
  res.status(status).json({
    ok: false,
    error: { code, message: status >= 500 ? 'Something went wrong on the server.' : err.message, details: err.details },
  });
};

/** Lets async route handlers throw (Express 4 does not catch rejected promises by itself). */
export const asyncHandler =
  (fn: (...args: Parameters<RequestHandler>) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };
