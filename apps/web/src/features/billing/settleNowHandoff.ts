/**
 * "Settle Now" from a screen that has no Record Payment drawer (the In House Guest roster) hands the booking over to
 * the integrated hub, which opens the same Record Payment drawer as Reports > Settlement Pending (same save code,
 * same idempotent /api/payments/record call). When the drawer closes the user is sent back to `returnTo`.
 */
const KEY = 'pms_settle_now_request';
const MAX_AGE_MS = 60_000;

export type SettleNowRequest = { bookingIds: string[]; returnTo?: 'inhouse'; at: number };

export function requestSettleNow(bookingIds: string[], returnTo?: SettleNowRequest['returnTo']): void {
  const ids = Array.from(new Set(bookingIds.map((x) => String(x || '').trim()).filter(Boolean)));
  if (ids.length === 0) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ bookingIds: ids, returnTo, at: Date.now() } satisfies SettleNowRequest));
  } catch {
    /* storage blocked: the user can still settle from Settlement Pending */
  }
}

/** The pending request (expired ones are dropped), without removing it. */
export function peekSettleNowRequest(now: number = Date.now()): SettleNowRequest | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const req = JSON.parse(raw) as SettleNowRequest;
    if (!Array.isArray(req?.bookingIds) || req.bookingIds.length === 0 || now - Number(req.at || 0) > MAX_AGE_MS) {
      sessionStorage.removeItem(KEY);
      return null;
    }
    return req;
  } catch {
    return null;
  }
}

export function clearSettleNowRequest(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
