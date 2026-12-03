/**
 * API platform against the real server and a throw-away test database (CI job db-tests):
 * readiness with a live MongoDB, request ids, the v2 envelope, tenant scoping, durable idempotency keys,
 * immediate logout for /api/v2, SuperAdmin-only metrics and NoSQL-injection refusal.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, login, skipReason, superAdminToken, withTestDb } from '../helpers/testEnv';

const skip = skipReason();
const ADMIN_USER = process.env.TEST_HOTEL_ADMIN_USER || 'Harsh';
const ADMIN_PASS = process.env.TEST_HOTEL_ADMIN_PASSWORD || '123456';

async function adminSession() {
  const r = await login(ADMIN_USER, ADMIN_PASS);
  assert.equal(r.status, 200, `hotel admin login failed: ${JSON.stringify(r.data)}`);
  const hotelId = String(r.data?.hotelId || r.data?.user?.hotelId || r.data?.hotel?.id || '');
  return { token: r.token, hotelId };
}

test('readiness is green with a live database; liveness and request ids work', { skip: skip || false }, async () => {
  const ready = await api('/api/ready');
  assert.equal(ready.status, 200, JSON.stringify(ready.data));
  assert.equal(ready.data.data.checks.database, true);
  assert.equal((await api('/api/health/live')).status, 200);
  const legacy = await api('/api/health');
  assert.deepEqual(legacy.data, { status: 'ok', database: 'connected' }, 'v1 health answer is unchanged');
  const traced = await api('/api/health', { headers: { 'x-request-id': 'ci-trace-000001' } });
  assert.equal(traced.headers.get('x-request-id'), 'ci-trace-000001');
});

test('v2 guests: paged envelope, own hotel only, durable Idempotency-Key', { skip: skip || false }, async () => {
  const { token, hotelId } = await adminSession();
  const list = await api('/api/v2/guests?limit=10', { token });
  assert.equal(list.status, 200, JSON.stringify(list.data));
  assert.equal(list.data.success, true);
  assert.equal(list.data.pagination.limit, 10);

  const other = await api('/api/v2/guests', { token, headers: { 'x-hotel-id': 'some-other-hotel' } });
  assert.equal(other.status, 403);
  assert.equal(other.data.error.code, 'forbidden_hotel');

  const key = `ci-guest-${Date.now()}`;
  const body = { name: 'CI Idempotent Guest', mobile: `98${String(Date.now()).slice(-8)}` };
  const first = await api('/api/v2/guests', { method: 'POST', token, body, headers: { 'Idempotency-Key': key } });
  const again = await api('/api/v2/guests', { method: 'POST', token, body, headers: { 'Idempotency-Key': key } });
  assert.equal(first.status, 201, JSON.stringify(first.data));
  assert.equal(again.status, 201);
  assert.equal(again.headers.get('idempotent-replayed'), 'true');
  assert.equal(again.data.data.id, first.data.data.id);

  await withTestDb(async (db) => {
    const scope = hotelId || first.data.data.hotelId;
    const rec: any = await db.collection('idempotency_keys').findOne({ _id: `${scope}:guests.create:${key}` as any });
    assert.ok(rec, 'idempotency record stored in MongoDB');
    assert.equal(rec.status, 'completed', 'completed BEFORE the answer was sent');
    const guests = await db.collection('custom_guests').countDocuments({ hotelId: scope, name: 'CI Idempotent Guest', mobile: body.mobile });
    assert.equal(guests, 1, 'the guest was created once');
    await db.collection('custom_guests').deleteMany({ hotelId: scope, name: 'CI Idempotent Guest' });
    await db.collection('idempotency_keys').deleteOne({ _id: `${scope}:guests.create:${key}` as any });
  });
});

test('logout takes effect immediately on /api/v2 (no session cache window)', { skip: skip || false }, async () => {
  const { token } = await adminSession();
  assert.equal((await api('/api/v2/guests', { token })).status, 200);
  const out = await api('/api/auth/logout', { method: 'POST', token, body: { recordAuditLog: false } });
  assert.equal(out.status, 200);
  const after = await api('/api/v2/guests', { token });
  assert.equal(after.status, 401);
  assert.equal(after.data.error.code, 'session_expired');
});

test('metrics are for SuperAdmin only', { skip: skip || false }, async () => {
  const { token } = await adminSession();
  const denied = await api('/api/v2/system/metrics', { token });
  assert.equal(denied.status, 403);
  const sa = await superAdminToken();
  const m = await api('/api/v2/system/metrics', { token: sa });
  assert.equal(m.status, 200, JSON.stringify(m.data));
  assert.ok(m.data.data.process.heapUsedMb > 0);
  assert.ok(Object.keys(m.data.data.requests).length > 0, 'request latency is recorded');
  assert.ok(m.data.data.mongoPool, 'pool stats are reported');
});

test('MongoDB operators are refused on login and in query strings', { skip: skip || false }, async () => {
  const r = await api('/api/auth/login', { method: 'POST', body: { username: { $gt: '' }, password: { $gt: '' } } });
  assert.equal(r.status, 400);
  assert.equal(r.data.code, 'invalid_input');
  const q = await fetch(`${process.env.TEST_API_BASE_URL || 'http://127.0.0.1:3000'}/api/db/state?hotelId[$ne]=x`);
  assert.equal(q.status, 400);
});
