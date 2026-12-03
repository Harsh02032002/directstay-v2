import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import zlib from 'node:zlib';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import express, { type Express } from 'express';
import { SlidingWindowLimiter, createRateLimiter } from '../middleware/rateLimit.middleware';
import { requestTimeout } from '../middleware/timeout.middleware';
import { resolveCorsOrigin, securityHeaders, hasOperatorKeys } from '../middleware/security.middleware';
import { HttpError, classifyError, errorHandler } from '../middleware/error.middleware';
import { jsonCompression } from '../middleware/compression.middleware';
import { requestContext, requestLogger, routeKey, newRequestId } from '../middleware/requestLogger.middleware';
import { normalizeLimit, offsetMeta, encodeCursor, decodeCursor, cursorFilter, cursorPage, normalizePage } from '../utils/pagination';
import { escapeRegex, normalizeSearch, resolveSort, dateRangeFilter, searchFilter } from '../utils/search';
import { redact } from '../utils/redact';
import { configureLogger, logger } from '../utils/logger';
import { metrics } from '../utils/metrics';
import { loadEnv } from '../config/env';
import { attachMongoMonitoring } from '../db/mongo';
import { runWithContext, currentContext, type RequestContext } from './requestContext';
import { shutdown, onShutdown, isShuttingDown, resetLifecycleForTests } from './lifecycle';
import { healthRouter } from '../modules/health/health.routes';

configureLogger({ level: 'error' });

async function serve(app: Express, fn: (base: string) => Promise<void>) {
  const server = app.listen(0);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    await fn(base);
  } finally {
    server.close();
  }
}

// ---------------------------------------------------------------- rate limits

test('sliding window: allows the limit, refuses the next, recovers after the window', () => {
  let now = 1_000_000;
  const l = new SlidingWindowLimiter(3, 60_000, 100, () => now);
  assert.equal(l.take('a'), true);
  assert.equal(l.take('a'), true);
  assert.equal(l.take('a'), true);
  assert.equal(l.take('a'), false);
  assert.equal(l.take('b'), true, 'keys are independent');
  assert.equal(l.retryAfterSec('a'), 60);
  now += 30_000;
  assert.equal(l.take('a'), false);
  now += 30_001;
  assert.equal(l.take('a'), true, 'oldest hit left the window');
  now += 120_000;
  l.sweep();
  assert.equal(l.size, 0, 'expired keys are swept');
});

test('sliding window: memory is capped', () => {
  const l = new SlidingWindowLimiter(5, 60_000, 100);
  for (let i = 0; i < 1000; i++) l.take(`k${i}`);
  assert.ok(l.size <= 100);
});

test('login limit counts only FAILED attempts; public and API buckets are separate', async () => {
  const limiter = createRateLimiter({ enabled: true, apiPerMin: 5, authPer15Min: 3, publicPerMin: 2 });
  const app = express();
  app.use(express.json());
  app.use(limiter.middleware);
  app.post('/api/auth/login', (req, res) => (req.body.ok ? res.json({ success: true }) : res.status(401).json({ success: false, error: 'Wrong password' })));
  app.get('/api/public/menu', (_req, res) => res.json({ ok: 1 }));
  app.get('/api/thing', (_req, res) => res.json({ ok: 1 }));
  app.post('/api/finance/gateway/webhook', (_req, res) => res.json({ ok: 1 }));
  app.get('/api/media/:hash', (_req, res) => res.send('img'));
  await serve(app, async (base) => {
    const login = (ok: boolean) =>
      fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ok }) });
    for (let i = 0; i < 10; i++) assert.equal((await login(true)).status, 200, 'successful logins never lock out');
    for (let i = 0; i < 3; i++) assert.equal((await login(false)).status, 401);
    const blocked = await login(true);
    assert.equal(blocked.status, 429);
    assert.ok(Number(blocked.headers.get('retry-after')) > 0);
    const body = await blocked.json();
    assert.equal(body.code, 'rate_limited');
    assert.equal(typeof body.error, 'string', 'v1 screens read error as a string');

    assert.equal((await fetch(`${base}/api/public/menu`)).status, 200);
    assert.equal((await fetch(`${base}/api/public/menu`)).status, 200);
    assert.equal((await fetch(`${base}/api/public/menu`)).status, 429);

    const withToken = () => fetch(`${base}/api/thing`, { headers: { 'x-session-token': 'abc' } });
    for (let i = 0; i < 5; i++) assert.equal((await withToken()).status, 200);
    assert.equal((await withToken()).status, 429);
    assert.equal((await fetch(`${base}/api/thing`, { headers: { 'x-session-token': 'other' } })).status, 200, 'per session');
    for (let i = 0; i < 10; i++) assert.equal((await fetch(`${base}/api/finance/gateway/webhook`, { method: 'POST' })).status, 200, 'webhooks are exempt');
    for (let i = 0; i < 10; i++) assert.equal((await fetch(`${base}/api/media/abc123`)).status, 200, 'images (no token) are exempt');
  });
  limiter.stop();
});

// ---------------------------------------------------------------- timeouts

test('a request that never answers gets 503 request_timeout; the late answer is dropped, not sent twice', async () => {
  const app = express();
  app.use(requestContext());
  app.use(requestTimeout({ readMs: 80, longMs: 200, longPrefixes: ['/api/reports'] }));
  let lateSent = false;
  app.get('/api/slow', (_req, res) => {
    setTimeout(() => {
      res.status(200).json({ late: true });
      lateSent = true;
    }, 150);
  });
  app.get('/api/reports/x', (_req, res) => setTimeout(() => res.json({ ok: true }), 120));
  await serve(app, async (base) => {
    const r = await fetch(`${base}/api/slow`);
    assert.equal(r.status, 503);
    assert.equal((await r.json()).code, 'request_timeout');
    await new Promise((resolve) => setTimeout(resolve, 120));
    assert.equal(lateSent, true, 'handler finished without throwing');
    assert.equal((await fetch(`${base}/api/reports/x`)).status, 200, 'long routes get the long timeout');
  });
});

// ---------------------------------------------------------------- CORS / headers / injection

test('CORS: v1 behaviour without an allowlist; with one, unknown sites are refused except public endpoints', () => {
  assert.equal(resolveCorsOrigin('https://evil.example', '/api/db/state', { allowlist: [] }), 'https://evil.example');
  assert.equal(resolveCorsOrigin(undefined, '/api/x', { allowlist: [] }), '*');
  assert.equal(resolveCorsOrigin('https://x', '/api/x', { allowlist: [], legacyAllowedOrigin: 'https://directstay.online' }), 'https://directstay.online');
  const allowlist = ['https://directstay.online'];
  assert.equal(resolveCorsOrigin('https://directstay.online', '/api/db/state', { allowlist }), 'https://directstay.online');
  assert.equal(resolveCorsOrigin('https://evil.example', '/api/db/state', { allowlist }), null);
  assert.equal(resolveCorsOrigin('https://hotel-site.example', '/api/public/digital-menu', { allowlist }), 'https://hotel-site.example');
});

test('security headers are set and a disallowed preflight is refused', async () => {
  const app = express();
  app.use(securityHeaders({ allowlist: ['https://directstay.online'] }));
  app.get('/api/x', (_req, res) => res.json({}));
  await serve(app, async (base) => {
    const r = await fetch(`${base}/api/x`, { headers: { origin: 'https://directstay.online' } });
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('x-frame-options'), 'SAMEORIGIN');
    assert.ok(r.headers.get('permissions-policy')?.includes('camera=(self)'));
    assert.equal(r.headers.get('access-control-allow-origin'), 'https://directstay.online');
    const pre = await fetch(`${base}/api/x`, { method: 'OPTIONS', headers: { origin: 'https://evil.example' } });
    assert.equal(pre.status, 403);
    assert.equal(pre.headers.get('access-control-allow-origin'), null);
  });
});

test('MongoDB operator keys are detected anywhere in a structure', () => {
  assert.equal(hasOperatorKeys({ username: { $ne: null } }), true);
  assert.equal(hasOperatorKeys({ a: [{ b: { $gt: '' } }] }), true);
  assert.equal(hasOperatorKeys({ name: 'Ram $ Sons', amount: 5, tags: ['$'] }), false, 'dollar signs in values are fine');
});

// ---------------------------------------------------------------- errors

test('errors: stable codes, no internal text leaks, v1 and v2 shapes', async () => {
  assert.equal(classifyError(new HttpError(404, 'nope', 'Not here')).code, 'nope');
  assert.equal(classifyError({ code: 11000 }).status, 409);
  assert.equal(classifyError({ name: 'MongoServerSelectionError' }).status, 503);
  assert.equal(classifyError({ type: 'entity.too.large' }).status, 413);
  const internal = classifyError(new Error('secret connection string mongodb://u:p@h'));
  assert.equal(internal.status, 500);
  assert.ok(!internal.message.includes('mongodb'));

  const app = express();
  app.use(requestContext());
  app.use(express.json());
  app.get('/api/v2/boom', () => {
    throw new Error('db password is hunter2');
  });
  app.get('/api/legacy/boom', () => {
    throw new HttpError(400, 'bad_thing', 'Bad thing');
  });
  app.post('/api/v2/json', (_req, res) => res.json({}));
  app.use(errorHandler);
  await serve(app, async (base) => {
    const v2 = await fetch(`${base}/api/v2/boom`);
    const b2 = await v2.json();
    assert.equal(v2.status, 500);
    assert.equal(b2.success, false);
    assert.equal(b2.error.code, 'internal_error');
    assert.ok(!JSON.stringify(b2).includes('hunter2'));
    assert.equal(b2.error.requestId, v2.headers.get('x-request-id'));
    const v1 = await (await fetch(`${base}/api/legacy/boom`)).json();
    assert.deepEqual([v1.success, v1.error, v1.code], [false, 'Bad thing', 'bad_thing']);
    const badJson = await fetch(`${base}/api/v2/json`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{nope' });
    assert.equal(badJson.status, 400);
    assert.equal((await badJson.json()).error.code, 'invalid_json');
  });
});

// ---------------------------------------------------------------- compression

test('JSON above 1 KB is gzipped when the client accepts it; small answers are not', async () => {
  const app = express();
  app.use(jsonCompression());
  app.get('/api/big', (_req, res) => res.json({ rows: Array.from({ length: 200 }, (_, i) => ({ i, name: `Guest ${i}` })) }));
  app.get('/api/small', (_req, res) => res.json({ ok: true }));
  await serve(app, async (base) => {
    const raw = await new Promise<{ enc: string | undefined; body: Buffer }>((resolve, reject) => {
      const u = new URL(`${base}/api/big`);
      http
        .get({ host: u.hostname, port: u.port, path: u.pathname, headers: { 'accept-encoding': 'gzip' } }, (res: any) => {
          const chunks: Buffer[] = [];
          res.on('data', (c: Buffer) => chunks.push(c));
          res.on('end', () => resolve({ enc: res.headers['content-encoding'], body: Buffer.concat(chunks) }));
        })
        .on('error', reject);
    });
    assert.equal(raw.enc, 'gzip');
    assert.equal(JSON.parse(zlib.gunzipSync(raw.body).toString()).rows.length, 200);
    const small = await fetch(`${base}/api/small`, { headers: { 'accept-encoding': 'gzip' } });
    assert.equal(small.headers.get('content-encoding'), null);
  });
});

// ---------------------------------------------------------------- request ids / metrics / logs

test('request ids: a safe incoming id is kept, anything else is replaced', () => {
  assert.equal(newRequestId('abc-123456'), 'abc-123456');
  assert.match(newRequestId('<script>alert(1)</script>'), /^req_/);
  assert.match(newRequestId(undefined), /^req_/);
});

test('route keys group by route, not by record id', () => {
  const req = (url: string) => ({ method: 'GET', originalUrl: url, url, baseUrl: '' }) as any;
  assert.equal(routeKey(req('/api/billing/checkout/BK-12345678?x=1')), 'GET /api/billing/checkout/:id');
  assert.equal(routeKey(req('/assets/index-abc123.js')), 'GET (static)');
});

test('request logger records latency per route and logs slow calls with the request id', async () => {
  metrics.reset();
  const lines: string[] = [];
  configureLogger({ level: 'info', format: 'json', sink: (l) => lines.push(l) });
  const app = express();
  app.use(requestContext());
  app.use(requestLogger({ slowMs: 30 }));
  app.get('/api/fast', (_req, res) => res.json({}));
  app.get('/api/slow/:id', (_req, res) => setTimeout(() => res.json({}), 50));
  await serve(app, async (base) => {
    await fetch(`${base}/api/fast`);
    const r = await fetch(`${base}/api/slow/BK-99999999`, { headers: { 'x-request-id': 'trace-me-123' } });
    assert.equal(r.status, 200);
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  configureLogger({ level: 'error', format: 'pretty', sink: (l) => process.stderr.write(l + '\n') });
  const snap = metrics.snapshot() as any;
  assert.ok(snap.requests['GET /api/fast'], JSON.stringify(Object.keys(snap.requests)));
  assert.ok(snap.requests['GET /api/slow/:id'].p95Ms >= 30, JSON.stringify(snap.requests));
  const slow = lines.map((l) => JSON.parse(l)).find((e) => e.msg === 'api.slow');
  assert.equal(slow.requestId, 'trace-me-123');
  assert.equal(slow.route, 'GET /api/slow/:id');
});

test('logs never contain passwords, tokens, ID numbers or credentials', () => {
  const out = JSON.stringify(
    redact({
      username: 'Harsh',
      password: 'secret',
      headers: { authorization: 'Bearer abc', 'x-session-token': 'tok' },
      guest: { name: 'Ram', aadhaarNumber: '482977319012', idNumber: 'ABCDE1234F', idProofFileData: 'data:image/png;base64,AAAA' },
      uri: 'mongodb+srv://user:pa55@cluster0.example.net/db',
    })
  );
  for (const leaked of ['secret', 'Bearer abc', '"tok"', '482977319012', 'ABCDE1234F', 'pa55', 'base64,AAAA']) assert.ok(!out.includes(leaked), leaked);
  assert.ok(out.includes('Harsh') && out.includes('Ram'));
});

test('log lines carry the request context', () => {
  const lines: string[] = [];
  configureLogger({ level: 'info', format: 'json', sink: (l) => lines.push(l) });
  const ctx: RequestContext = { requestId: 'r-1', method: 'GET', path: '/', startedAt: 0, hotelId: 'hotel-9', dbTimeMs: 0, dbOps: 0, operation: 'payments.record' };
  runWithContext(ctx, () => logger.info('payment.recorded', { amount: 500 }));
  configureLogger({ level: 'error', format: 'pretty', sink: (l) => process.stderr.write(l + '\n') });
  const e = JSON.parse(lines[0]);
  assert.deepEqual([e.requestId, e.hotelId, e.op, e.amount], ['r-1', 'hotel-9', 'payments.record', 500]);
});

// ---------------------------------------------------------------- MongoDB monitoring

test('MongoDB monitor: DB time is charged to the request that ran the command; slow queries are logged without filters', () => {
  metrics.reset();
  const lines: string[] = [];
  configureLogger({ level: 'info', format: 'json', sink: (l) => lines.push(l) });
  const client = new EventEmitter() as any;
  attachMongoMonitoring(client, { slowQueryMs: 100 });
  const ctx: RequestContext = { requestId: 'r-db', method: 'GET', path: '/', startedAt: 0, hotelId: 'h1', dbTimeMs: 0, dbOps: 0 };
  runWithContext(ctx, () => {
    client.emit('commandStarted', { requestId: 1, commandName: 'find', command: { find: 'bookings', filter: { guestName: 'Ram' } } });
    client.emit('commandStarted', { requestId: 2, commandName: 'aggregate', command: { aggregate: 'invoices' } });
  });
  // completion events arrive outside the request's async context
  client.emit('commandSucceeded', { requestId: 1, commandName: 'find', duration: 12 });
  client.emit('commandSucceeded', { requestId: 2, commandName: 'aggregate', duration: 250 });
  client.emit('commandStarted', { requestId: 3, commandName: 'ping', command: { ping: 1 } });
  client.emit('commandSucceeded', { requestId: 3, commandName: 'ping', duration: 1 });
  configureLogger({ level: 'error', format: 'pretty', sink: (l) => process.stderr.write(l + '\n') });
  assert.equal(ctx.dbOps, 2);
  assert.equal(ctx.dbTimeMs, 262);
  const snap = metrics.snapshot() as any;
  assert.equal(snap.db.find.count, 1);
  assert.equal(snap.db.ping, undefined, 'driver housekeeping is not counted');
  const slow = lines.map((l) => JSON.parse(l)).find((e) => e.msg === 'db.slow_query');
  assert.deepEqual([slow.requestId, slow.collection, slow.command], ['r-db', 'invoices', 'aggregate']);
  assert.ok(!lines.join('').includes('Ram'), 'query values are never logged');
});

// ---------------------------------------------------------------- pagination / search

test('pagination helpers', () => {
  assert.equal(normalizeLimit(undefined), 25);
  assert.equal(normalizeLimit('50'), 50);
  assert.throws(() => normalizeLimit('500'), /Page size/);
  assert.throws(() => normalizeLimit('7'), /Page size/);
  assert.throws(() => normalizePage('0'));
  assert.deepEqual(offsetMeta(2, 25, 60), { page: 2, limit: 25, total: 60, totalPages: 3, hasNextPage: true, hasPrevPage: true });
  assert.deepEqual(offsetMeta(1, 25, 0), { page: 1, limit: 25, total: 0, totalPages: 1, hasNextPage: false, hasPrevPage: false });
  const c = encodeCursor({ v: '2026-12-03T10:00:00Z', id: 'AUD-1' });
  assert.deepEqual(decodeCursor(c), { v: '2026-12-03T10:00:00Z', id: 'AUD-1' });
  assert.throws(() => decodeCursor('not-a-cursor'), /cursor/);
  assert.deepEqual(cursorFilter('at', 'desc', { v: 5, id: 'x' }), { $or: [{ at: { $lt: 5 } }, { at: 5, _id: { $lt: 'x' } }] });
  const page = cursorPage([{ _id: 'a', at: 3 }, { _id: 'b', at: 2 }, { _id: 'c', at: 1 }], 2, 'at');
  assert.equal(page.data.length, 2);
  assert.equal(page.pagination.hasNextPage, true);
  assert.deepEqual(decodeCursor(page.pagination.nextCursor), { v: 2, id: 'b' });
});

test('search helpers: regex-safe, whitelisted sort, inclusive date range', () => {
  assert.equal(escapeRegex('a.b*(c)'), 'a\\.b\\*\\(c\\)');
  assert.equal(new RegExp(`^${escapeRegex('(.*)+$')}`).test('(.*)+$'), true);
  assert.equal(normalizeSearch(' r '), null, 'shorter than 2 characters');
  assert.equal(normalizeSearch('  ram   kumar '), 'ram kumar');
  assert.throws(() => normalizeSearch('x'.repeat(101)), /at most/);
  assert.deepEqual(searchFilter('ra', ['name'], { lowercased: true }), { $or: [{ name: { $regex: '^ra' } }] });
  const s = resolveSort({ sort: 'date', order: 'asc' }, { date: 'checkInDate' }, { field: 'createdAt', order: 'desc' });
  assert.deepEqual(s.mongo, { checkInDate: 1, _id: 1 });
  assert.throws(() => resolveSort({ sort: 'password' }, { date: 'checkInDate' }, { field: 'createdAt', order: 'desc' }), /Cannot sort/);
  assert.deepEqual(dateRangeFilter('date', '2026-04-01', '2026-04-30'), { date: { $gte: '2026-04-01', $lte: '2026-04-30￿' } });
  assert.ok('2026-04-30T23:59:59Z' <= '2026-04-30￿', 'the whole last day is included');
  assert.throws(() => dateRangeFilter('date', '2026-05-01', '2026-04-01'), /after/);
});

// ---------------------------------------------------------------- config

test('config: defaults, validation errors, proxy trust', () => {
  const e = loadEnv({ MONGODB_URI: 'mongodb://127.0.0.1/hotel_test' } as any);
  assert.equal(e.port, 3000);
  assert.equal(e.trustProxy, 'loopback', 'only a proxy on the same machine may set the client IP');
  assert.equal(e.rateLimit.enabled, true);
  assert.equal(loadEnv({ MONGODB_URI: 'mongodb://h/db', TRUST_PROXY: '1' } as any).trustProxy, 1);
  assert.throws(() => loadEnv({ MONGODB_URI: 'mongodb://h/db', PORT: 'abc' } as any), /PORT/);
  assert.throws(() => loadEnv({ MONGODB_URI: 'http://nope' } as any), /MONGODB_URI/);
  assert.doesNotThrow(() => loadEnv({} as any, { requireMongo: false }));
});

// ---------------------------------------------------------------- lifecycle / health

test('graceful shutdown: readiness turns 503, streams close before the drain, pending writes are awaited, then exit', async () => {
  resetLifecycleForTests();
  const order: string[] = [];
  const app = express();
  app.use('/api', healthRouter({ pingDb: async () => true }));
  const server = app.listen(0);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  assert.equal((await fetch(`${base}/api/ready`)).status, 200);
  assert.equal((await fetch(`${base}/api/health/live`)).status, 200);
  onShutdown({ name: 'flush', run: async () => void order.push('flush') });
  onShutdown({ name: 'streams', phase: 'beforeDrain', run: () => void order.push('streams') });
  onShutdown({ name: 'hangs', run: () => new Promise(() => {}), timeoutMs: 30 });
  onShutdown({ name: 'mongo', run: () => void order.push('mongo') });
  const origClose = server.close.bind(server);
  (server as any).close = (cb: () => void) => {
    order.push('server.close');
    return origClose(cb);
  };
  let exitCode: number | null = null;
  const done = shutdown(server, { reason: 'test', drainMs: 500, exit: (c) => (exitCode = c) });
  assert.equal(isShuttingDown(), true);
  await done;
  assert.deepEqual(order, ['streams', 'server.close', 'flush', 'mongo'], 'a hanging hook does not block the rest');
  assert.equal(exitCode, 0);
  resetLifecycleForTests();
});

test('readiness is 503 when the database does not answer', async () => {
  resetLifecycleForTests();
  const app = express();
  app.use('/api', healthRouter({ pingDb: async () => false }));
  await serve(app, async (base) => {
    const r = await fetch(`${base}/api/health/ready`);
    assert.equal(r.status, 503);
    assert.equal((await r.json()).data.checks.database, false);
  });
});

test('request context is isolated between concurrent requests', async () => {
  const app = express();
  app.use(requestContext());
  app.get('/api/ctx', async (req, res) => {
    const before = currentContext()?.requestId;
    await new Promise((r) => setTimeout(r, Math.random() * 20));
    res.json({ same: before === currentContext()?.requestId && before === res.getHeader('x-request-id') });
  });
  await serve(app, async (base) => {
    const all = await Promise.all(Array.from({ length: 20 }, () => fetch(`${base}/api/ctx`).then((r) => r.json())));
    assert.ok(all.every((r) => r.same));
  });
});
