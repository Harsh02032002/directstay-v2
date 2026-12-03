import type { RequestHandler } from 'express';
import { z, type ZodType } from 'zod';
import { HttpError } from './error.middleware';

export interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

declare module 'express-serve-static-core' {
  interface Request {
    /** The validated (and coerced) input. Routes read this, never the raw req.query / req.body. */
    valid?: { body?: any; query?: any; params?: any };
  }
}

function issues(err: z.ZodError, where: string) {
  return err.issues.map((i) => ({ in: where, path: i.path.join('.'), message: i.message }));
}

/**
 * Validates body / query / params against zod schemas before the handler runs. Unknown query parameters are not an
 * error (old clients may send extra ones) but only the declared ones reach the handler.
 */
export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req, _res, next) => {
    const valid: { body?: any; query?: any; params?: any } = {};
    const all: ReturnType<typeof issues> = [];
    for (const where of ['params', 'query', 'body'] as const) {
      const schema = schemas[where];
      if (!schema) continue;
      const raw = where === 'body' ? (req.body ?? {}) : where === 'query' ? req.query : req.params;
      const parsed = schema.safeParse(raw);
      if (parsed.success) valid[where] = parsed.data;
      else all.push(...issues(parsed.error, where));
    }
    if (all.length) return next(new HttpError(400, 'validation_failed', 'Some fields are missing or invalid.', all));
    req.valid = valid;
    if (valid.body !== undefined) req.body = valid.body;
    next();
  };
}
