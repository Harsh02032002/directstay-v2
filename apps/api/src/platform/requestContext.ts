import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Per-request context available anywhere in the call chain (services, repositories, the DB monitor, the logger)
 * without passing it through every function. Filled by the requestContext middleware.
 */
export interface RequestContext {
  requestId: string;
  method: string;
  path: string;
  startedAt: number;
  hotelId?: string;
  userRole?: string;
  username?: string;
  /** Set by route modules so logs name the module / operation (e.g. "payments.record"). */
  operation?: string;
  /** Business ids worth tracing (bookingId, invoiceId, paymentId, orderId …). */
  refs?: Record<string, string>;
  dbTimeMs: number;
  dbOps: number;
}

const storage = new AsyncLocalStorage<RequestContext>();

export function runWithContext<T>(ctx: RequestContext, fn: () => T): T {
  return storage.run(ctx, fn);
}

export function currentContext(): RequestContext | undefined {
  return storage.getStore();
}

/** Adds traceable ids (booking, invoice, payment …) to the current request's log line. */
export function addContextRefs(refs: Record<string, string | number | undefined | null>): void {
  const ctx = storage.getStore();
  if (!ctx) return;
  ctx.refs ||= {};
  for (const [k, v] of Object.entries(refs)) if (v !== undefined && v !== null && v !== '') ctx.refs[k] = String(v);
}

export function setContextOperation(operation: string): void {
  const ctx = storage.getStore();
  if (ctx) ctx.operation = operation;
}
