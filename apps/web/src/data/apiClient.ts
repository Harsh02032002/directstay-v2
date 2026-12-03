import type { ApiError } from '@directstay/shared';
import { getHotelId, getSessionToken } from './session';

export class ApiRequestError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

/** The ONLY place that talks to the server: adds auth, parses `{ ok, error }`, throws readable errors. */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const token = getSessionToken();
  if (token) headers['x-session-token'] = token;
  const hotelId = getHotelId();
  if (hotelId) headers['x-hotel-id'] = hotelId;
  const res = await fetch(path, {
    method: init.method || 'GET',
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || json?.ok === false) {
    const err = (json as ApiError | null)?.error;
    throw new ApiRequestError(res.status, err?.code || 'http_error', err?.message || `Request failed (${res.status})`, err?.details);
  }
  return json as T;
}
