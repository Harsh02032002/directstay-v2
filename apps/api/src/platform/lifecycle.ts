import type { Server } from 'node:http';
import { logger } from '../utils/logger';
import { metrics } from '../utils/metrics';

/**
 * Graceful shutdown for PM2 reloads / restarts / deploys:
 *  1. readiness turns 503 at once (a load balancer stops sending new work);
 *  2. the server stops accepting connections; idle keep-alive sockets are closed;
 *  3. running requests get up to `drainMs` to finish;
 *  4. hooks run in order: close live-update streams (before the drain), wait for pending database writes, close
 *     MongoDB;
 *  5. the process exits (code 0, or 1 after a crash).
 * A second SIGINT/SIGTERM exits immediately. PM2's kill_timeout must be longer than drainMs + hook time.
 */
export type ShutdownHook = {
  name: string;
  run: () => Promise<unknown> | unknown;
  timeoutMs?: number;
  /** 'beforeDrain' hooks run first (e.g. ending live-update streams, which would otherwise hold the drain open). */
  phase?: 'beforeDrain' | 'afterDrain';
};

let shuttingDown = false;
const hooks: ShutdownHook[] = [];

export function isShuttingDown(): boolean {
  return shuttingDown;
}

/** Hooks run in registration order. */
export function onShutdown(hook: ShutdownHook): void {
  hooks.push(hook);
}

async function withTimeout(p: Promise<unknown>, ms: number): Promise<'done' | 'timeout'> {
  let t: NodeJS.Timeout | undefined;
  const r = await Promise.race([p.then(() => 'done' as const), new Promise<'timeout'>((res) => (t = setTimeout(() => res('timeout'), ms)))]);
  if (t) clearTimeout(t);
  return r;
}

async function runHooks(phase: 'beforeDrain' | 'afterDrain'): Promise<void> {
  for (const h of hooks) {
    if ((h.phase || 'afterDrain') !== phase) continue;
    try {
      const r = await withTimeout(Promise.resolve().then(h.run), h.timeoutMs ?? 10_000);
      if (r === 'timeout') logger.warn('process.shutdown_hook_timeout', { hook: h.name });
    } catch (err) {
      logger.error('process.shutdown_hook_failed', { hook: h.name, err });
    }
  }
}

export async function shutdown(server: Server | null, opts: { reason: string; drainMs: number; exitCode?: number; exit?: (code: number) => void }): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  const exit = opts.exit || ((code: number) => process.exit(code));
  const started = Date.now();
  logger.warn('process.shutdown_started', { reason: opts.reason, drainMs: opts.drainMs });
  await runHooks('beforeDrain');
  if (server) {
    const closed = new Promise<void>((resolve) => server.close(() => resolve()));
    (server as any).closeIdleConnections?.();
    const drained = await withTimeout(closed, opts.drainMs);
    if (drained === 'timeout') {
      logger.warn('process.drain_timeout', { openRequestsClosed: true });
      (server as any).closeAllConnections?.();
    }
  }
  await runHooks('afterDrain');
  logger.warn('process.shutdown_complete', { ms: Date.now() - started });
  exit(opts.exitCode ?? 0);
}

/** During shutdown every response asks the client to reconnect elsewhere instead of reusing this socket. */
export function connectionCloseDuringShutdown() {
  return (_req: unknown, res: { setHeader(n: string, v: string): void }, next: () => void) => {
    if (shuttingDown) res.setHeader('Connection', 'close');
    next();
  };
}

let installed = false;
/**
 * SIGTERM / SIGINT → graceful shutdown. An uncaught exception leaves the process in an unknown state, so it is
 * logged and the process shuts down gracefully with exit code 1 (PM2 starts a fresh one). Unhandled promise
 * rejections are logged and counted; async route errors are already turned into HTTP 500 (legacy/asyncErrors.ts).
 */
export function installProcessHandlers(getServer: () => Server | null, drainMs: number): void {
  if (installed) return;
  installed = true;
  let signals = 0;
  const onSignal = (sig: string) => {
    signals++;
    if (signals > 1) {
      logger.warn('process.forced_exit', { signal: sig });
      process.exit(1);
    }
    void shutdown(getServer(), { reason: sig, drainMs });
  };
  process.on('SIGTERM', () => onSignal('SIGTERM'));
  process.on('SIGINT', () => onSignal('SIGINT'));
  process.on('unhandledRejection', (reason) => {
    metrics.increment('process.unhandled_rejections');
    logger.error('process.unhandled_rejection', { err: reason instanceof Error ? reason : { message: String(reason) } });
  });
  process.on('uncaughtException', (err) => {
    metrics.increment('process.uncaught_exceptions');
    logger.error('process.uncaught_exception', { err });
    void shutdown(getServer(), { reason: 'uncaughtException', drainMs: Math.min(drainMs, 10_000), exitCode: 1 });
  });
}

/** Tests only. */
export function resetLifecycleForTests(): void {
  shuttingDown = false;
  hooks.length = 0;
}
