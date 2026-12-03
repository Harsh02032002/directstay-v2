import type { RequestHandler, Router } from 'express';
import { validate } from '../middleware/validation.middleware';
import { asyncHandler } from '../middleware/error.middleware';
import { registerRouteDoc, type RouteDoc } from './registry';

/**
 * Declares a v2 route once: the validation middleware and the OpenAPI entry come from the same schemas.
 * `mountPath` is where the router is mounted (e.g. /api/v2/guests); `path` is relative to it.
 */
export function defineRoute(
  router: Router,
  mountPath: string,
  doc: Omit<RouteDoc, 'path'> & { path: string; middleware?: RequestHandler[] },
  handler: Parameters<typeof asyncHandler>[0]
): void {
  const fullPath = `${mountPath}${doc.path === '/' ? '' : doc.path}`;
  const { middleware = [], ...rest } = doc;
  registerRouteDoc({ ...rest, path: fullPath });
  const chain: RequestHandler[] = [...middleware];
  if (doc.params || doc.query || doc.body) chain.push(validate({ params: doc.params, query: doc.query, body: doc.body }));
  router[doc.method](doc.path, ...chain, asyncHandler(handler));
}
