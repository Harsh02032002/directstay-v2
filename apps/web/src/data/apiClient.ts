import type { ApiFailure } from '@directstay/shared';
import { getHotelId, getSessionToken } from './session';

export class ApiRequestError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
    /** Quote this when reporting a problem; the server logs carry the same id. */
    public requestId?: string
  ) {
    super(message);
  }
}

export interface ApiInit {
  method?: string;
  body?: unknown;
  /** Query parameters; undefined / empty values are left out. */
  query?: Record<string, string | number | boolean | undefined | null>;
  /** React Query passes this so a newer search cancels the older request. */
  signal?: AbortSignal;
  /** For writes that must never run twice (payments, checkout …): one new key per user action. */
  idempotencyKey?: string;
}

export function newIdempotencyKey(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `k-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function withQuery(path: string, query?: ApiInit['query']): string {
  if (!query) return path;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  const s = qs.toString();
  return s ? `${path}${path.includes('?') ? '&' : '?'}${s}` : path;
}

/**
 * The ONLY place that talks to the v2 API: adds the session and hotel, parses the standard envelope
 * (`{ success, data, pagination }` / `{ success:false, error }`) and throws readable errors.
 */
export async function api<T>(path: string, init: ApiInit = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  const token = getSessionToken();
  if (token) headers['x-session-token'] = token;
  const hotelId = getHotelId();
  if (hotelId) headers['x-hotel-id'] = hotelId;
  if (init.idempotencyKey) headers['Idempotency-Key'] = init.idempotencyKey;
  const res = await fetch(withQuery(path, init.query), {
    method: init.method || 'GET',
    headers,
    signal: init.signal,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || json?.success === false) {
    const err = (json as ApiFailure | null)?.error;
    throw new ApiRequestError(
      res.status,
      err?.code || 'http_error',
      err?.message || `Request failed (${res.status})`,
      err?.details,
      err?.requestId || res.headers.get('x-request-id') || undefined
    );
  }
  return json as T;
}
