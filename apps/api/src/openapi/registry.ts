import { z, type ZodType } from 'zod';

/**
 * The v2 API describes itself: every route registered through defineRoute() lands here with its input schemas,
 * and GET /api/v2/openapi.json serves the OpenAPI 3.1 document built from them. The same list generates
 * docs/API_DOCUMENTATION.md (scripts/generate-api-docs.ts), so the documentation cannot drift from the code.
 */
export interface RouteDoc {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  /** Express style, e.g. /api/v2/guests/:id */
  path: string;
  summary: string;
  tag: string;
  /** false only for public endpoints. */
  auth?: boolean;
  /** Writes that accept / require an Idempotency-Key header. */
  idempotency?: 'optional' | 'required';
  params?: ZodType;
  query?: ZodType;
  body?: ZodType;
  /** Schema of `data` in a success response. */
  response?: ZodType;
  /** Response is a page: { success, data: [...], pagination }. */
  paginated?: boolean;
}

const routes: RouteDoc[] = [];

export function registerRouteDoc(doc: RouteDoc): void {
  const i = routes.findIndex((r) => r.method === doc.method && r.path === doc.path);
  if (i >= 0) routes[i] = doc;
  else routes.push(doc);
}

export function listRouteDocs(): readonly RouteDoc[] {
  return routes;
}

function schemaOf(s: ZodType | undefined): Record<string, unknown> | undefined {
  if (!s) return undefined;
  try {
    const out = z.toJSONSchema(s, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>;
    delete out.$schema;
    return out;
  } catch {
    return { description: 'schema not representable' };
  }
}

const toOpenApiPath = (p: string) => p.replace(/:([A-Za-z0-9_]+)/g, '{$1}');

const ERROR_SCHEMA = {
  type: 'object',
  required: ['success', 'error'],
  properties: {
    success: { const: false },
    error: {
      type: 'object',
      required: ['code', 'message'],
      properties: { code: { type: 'string' }, message: { type: 'string' }, requestId: { type: 'string' }, details: {} },
    },
  },
};

const PAGINATION_SCHEMA = {
  type: 'object',
  required: ['limit', 'hasNextPage', 'hasPrevPage'],
  properties: {
    page: { type: 'integer' },
    limit: { type: 'integer', enum: [10, 25, 50, 100] },
    total: { type: 'integer' },
    totalPages: { type: 'integer' },
    hasNextPage: { type: 'boolean' },
    hasPrevPage: { type: 'boolean' },
    nextCursor: { type: ['string', 'null'] },
  },
};

export function buildOpenApiDocument(info: { version: string; serverUrl?: string } = { version: '2.0.0' }) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const r of [...routes].sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method))) {
    const parameters: unknown[] = [];
    const params = schemaOf(r.params) as any;
    for (const [name, schema] of Object.entries(params?.properties || {})) parameters.push({ in: 'path', name, required: true, schema });
    const query = schemaOf(r.query) as any;
    for (const [name, schema] of Object.entries(query?.properties || {})) {
      parameters.push({ in: 'query', name, required: Array.isArray(query.required) && query.required.includes(name), schema });
    }
    if (r.idempotency) {
      parameters.push({ in: 'header', name: 'Idempotency-Key', required: r.idempotency === 'required', schema: { type: 'string', minLength: 8, maxLength: 128 } });
    }
    const data = schemaOf(r.response) || {};
    const success = r.paginated
      ? { type: 'object', required: ['success', 'data', 'pagination'], properties: { success: { const: true }, data: { type: 'array', items: data }, pagination: PAGINATION_SCHEMA } }
      : { type: 'object', required: ['success', 'data'], properties: { success: { const: true }, data } };
    const op: Record<string, unknown> = {
      summary: r.summary,
      tags: [r.tag],
      operationId: `${r.method}_${r.path.replace(/^\/api\/v2\//, '').replace(/[/:{}-]+/g, '_')}`,
      parameters,
      responses: {
        '200': { description: 'Success', content: { 'application/json': { schema: success } } },
        '400': { description: 'Invalid input', content: { 'application/json': { schema: ERROR_SCHEMA } } },
        ...(r.auth === false ? {} : { '401': { description: 'Not signed in / session expired' }, '403': { description: 'Other hotel or role not allowed' } }),
        '429': { description: 'Rate limited (see Retry-After)' },
      },
      ...(r.auth === false ? { security: [] } : {}),
    };
    const body = schemaOf(r.body);
    if (body) op.requestBody = { required: true, content: { 'application/json': { schema: body } } };
    (paths[toOpenApiPath(r.path)] ||= {})[r.method] = op;
  }
  return {
    openapi: '3.1.0',
    info: { title: 'DirectStay PMS API (v2)', version: info.version },
    ...(info.serverUrl ? { servers: [{ url: info.serverUrl }] } : {}),
    components: { securitySchemes: { session: { type: 'apiKey', in: 'header', name: 'x-session-token' } } },
    security: [{ session: [] }],
    paths,
  };
}
