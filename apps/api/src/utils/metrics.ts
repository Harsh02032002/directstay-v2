import { monitorEventLoopDelay, type IntervalHistogram } from 'node:perf_hooks';

/**
 * In-process metrics: request latency per route (p50 / p95 / p99), error counts, slow requests, MongoDB command
 * timings, background job runs, process memory / CPU / event-loop delay. Exposed (to SuperAdmin only) at
 * GET /api/v2/system/metrics. Kept in memory with fixed-size reservoirs, so it cannot grow without bound.
 */
const RESERVOIR = 512;
const r1 = (n: number) => Math.round(n * 10) / 10;

class Series {
  count = 0;
  errors = 0;
  slow = 0;
  totalMs = 0;
  maxMs = 0;
  private samples: number[] = [];
  private next = 0;
  record(ms: number, isError: boolean, isSlow: boolean): void {
    this.count++;
    this.totalMs += ms;
    if (ms > this.maxMs) this.maxMs = ms;
    if (isError) this.errors++;
    if (isSlow) this.slow++;
    if (this.samples.length < RESERVOIR) this.samples.push(ms);
    else {
      this.samples[this.next] = ms;
      this.next = (this.next + 1) % RESERVOIR;
    }
  }
  snapshot() {
    const sorted = [...this.samples].sort((a, b) => a - b);
    const q = (p: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : 0);
    return {
      count: this.count,
      errors: this.errors,
      slow: this.slow,
      avgMs: this.count ? Math.round(this.totalMs / this.count) : 0,
      p50Ms: r1(q(0.5)),
      p95Ms: r1(q(0.95)),
      p99Ms: r1(q(0.99)),
      maxMs: r1(this.maxMs),
    };
  }
}

const routes = new Map<string, Series>();
const dbCommands = new Map<string, Series>();
/** Internal phases of a write (lock queue wait, lock hold, DB transaction, COMMIT …) and sizes, see recordTiming. */
const internals = new Map<string, Series>();
const jobs = new Map<string, { runs: number; failures: number; lastRunAt?: string; lastError?: string; lastDurationMs?: number }>();
const counters = new Map<string, number>();
const startedAt = Date.now();
let loopDelay: IntervalHistogram | null = null;

function series(map: Map<string, Series>, key: string): Series {
  let s = map.get(key);
  if (!s) {
    if (map.size > 2000) return new Series(); // protect against unbounded route keys
    s = new Series();
    map.set(key, s);
  }
  return s;
}

export const metrics = {
  recordRequest(route: string, ms: number, status: number, slowMs: number): void {
    series(routes, route).record(ms, status >= 500, ms >= slowMs);
  },
  recordDbCommand(name: string, ms: number, failed: boolean, slowMs: number): void {
    series(dbCommands, name).record(ms, failed, ms >= slowMs);
  },
  recordJob(name: string, durationMs: number, error?: unknown): void {
    const j = jobs.get(name) || { runs: 0, failures: 0 };
    j.runs++;
    j.lastRunAt = new Date().toISOString();
    j.lastDurationMs = durationMs;
    if (error) {
      j.failures++;
      j.lastError = String((error as Error)?.message || error).slice(0, 300);
    }
    jobs.set(name, j);
  },
  /**
   * One sample of an internal phase or size (no customer data: only a fixed name and a number), e.g.
   * stateLock.queueWaitMs, mysql.persist.txMs, mysql.persist.records. Same bounded reservoirs as the routes.
   */
  recordTiming(name: string, value: number): void {
    if (Number.isFinite(value)) series(internals, name).record(value, false, false);
  },
  increment(name: string, by = 1): void {
    counters.set(name, (counters.get(name) || 0) + by);
  },
  startProcessMonitoring(): void {
    if (loopDelay) return;
    loopDelay = monitorEventLoopDelay({ resolution: 20 });
    loopDelay.enable();
  },
  snapshot(extra: Record<string, unknown> = {}) {
    const mem = process.memoryUsage();
    const cpu = process.cpuUsage();
    const toObj = (m: Map<string, Series>) =>
      Object.fromEntries([...m.entries()].sort((a, b) => b[1].count - a[1].count).map(([k, v]) => [k, v.snapshot()]));
    return {
      uptimeSec: Math.round((Date.now() - startedAt) / 1000),
      process: {
        pid: process.pid,
        node: process.version,
        rssMb: Math.round(mem.rss / 1048576),
        heapUsedMb: Math.round(mem.heapUsed / 1048576),
        heapTotalMb: Math.round(mem.heapTotal / 1048576),
        externalMb: Math.round(mem.external / 1048576),
        cpuUserSec: Math.round(cpu.user / 1e6),
        cpuSystemSec: Math.round(cpu.system / 1e6),
        eventLoopDelayMs: loopDelay
          ? { p50: Math.round(loopDelay.percentile(50) / 1e6), p99: Math.round(loopDelay.percentile(99) / 1e6), max: Math.round(loopDelay.max / 1e6) }
          : null,
      },
      requests: toObj(routes),
      db: toObj(dbCommands),
      internals: toObj(internals),
      jobs: Object.fromEntries(jobs),
      counters: Object.fromEntries(counters),
      ...extra,
    };
  },
  /** Tests only. */
  reset(): void {
    routes.clear();
    dbCommands.clear();
    internals.clear();
    jobs.clear();
    counters.clear();
  },
};
