import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createApp } from '../../app';
import { memoryGuestsRepository } from './guests.repository';

process.env.LOG_LEVEL ||= 'warn';

const future = Date.now() + 3_600_000;
const sessions = {
  async find(token: string) {
    if (token === 'tok-h1') return { username: 'admin', role: 'Admin', hotelId: 'H1', expiresAt: future };
    if (token === 'tok-h2') return { username: 'admin2', role: 'Admin', hotelId: 'H2', expiresAt: future };
    if (token === 'tok-old') return { username: 'x', role: 'Admin', hotelId: 'H1', expiresAt: Date.now() - 1 };
    return null;
  },
};

async function withServer(fn: (base: string, repo: ReturnType<typeof memoryGuestsRepository>, published: string[]) => Promise<void>) {
  const repo = memoryGuestsRepository();
  const published: string[] = [];
  const events = { publish: (h: string, c: string[]) => { published.push(`${h}:${c.join(',')}`); return { hotelId: h, collections: c as any, at: '' }; }, handler: (_q: any, r: any) => r.end() } as any;
  const server = createApp({ sessions, guests: repo, events }).listen(0);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try { await fn(base, repo, published); } finally { server.close(); }
}

const call = (base: string, path: string, token: string | null, init: RequestInit & { headers?: Record<string, string> } = {}) =>
  fetch(base + path, { ...init, headers: { 'Content-Type': 'application/json', ...(token ? { 'x-session-token': token } : {}), ...(init.headers || {}) } }).then(async (r) => ({
    status: r.status,
    body: await r.json(),
    headers: r.headers,
  }));

test('requires a valid, unexpired session', async () => {
  await withServer(async (base) => {
    assert.equal((await call(base, '/api/v2/guests', null)).status, 401);
    assert.equal((await call(base, '/api/v2/guests', 'tok-old')).body.error.code, 'session_expired');
  });
});

test('create → list → update → delete, with the standard write result and a change event', async () => {
  await withServer(async (base, _repo, published) => {
    const created = await call(base, '/api/v2/guests', 'tok-h1', { method: 'POST', body: JSON.stringify({ name: 'Ram', mobile: '+91 98765 43210', idType: 'Aadhaar', idNumber: '482977319012' }) });
    assert.equal(created.status, 201);
    assert.equal(created.body.success, true);
    assert.deepEqual(Object.keys(created.body.changes), ['guests']);
    const id = created.body.data.id;
    assert.equal((await call(base, '/api/v2/guests', 'tok-h1')).body.data.length, 1);
    const updated = await call(base, `/api/v2/guests/${id}`, 'tok-h1', { method: 'PATCH', body: JSON.stringify({ city: 'Raipur', email: '' }) });
    assert.equal(updated.body.data.city, 'Raipur');
    assert.equal((await call(base, `/api/v2/guests/${id}`, 'tok-h1', { method: 'DELETE' })).body.changes.guests.deletedIds[0], id);
    assert.equal((await call(base, '/api/v2/guests', 'tok-h1')).body.data.length, 0);
    assert.deepEqual(published, ['H1:guests', 'H1:guests', 'H1:guests']);
  });
});

test('same mobile in the same hotel updates the existing profile instead of duplicating it', async () => {
  await withServer(async (base, repo) => {
    await call(base, '/api/v2/guests', 'tok-h1', { method: 'POST', body: JSON.stringify({ name: 'Ram', mobile: '9876543210' }) });
    await call(base, '/api/v2/guests', 'tok-h1', { method: 'POST', body: JSON.stringify({ name: 'Ram Kumar', mobile: '+91 98765-43210', idType: 'PAN', idNumber: 'ABCDE1234F' }) });
    assert.equal(repo.all().length, 1);
    assert.equal(repo.all()[0].idNumber, 'ABCDE1234F');
  });
});

test('validation errors are 400 with a clear message', async () => {
  await withServer(async (base) => {
    const res = await call(base, '/api/v2/guests', 'tok-h1', { method: 'POST', body: JSON.stringify({ name: '', mobile: '123', idType: 'Aadhaar', idNumber: '12' }) });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'validation_failed');
    assert.equal(res.body.error.details.problems.length, 3);
  });
});

test('tenant isolation: hotel H2 cannot read or edit H1 guests', async () => {
  await withServer(async (base) => {
    const g = await call(base, '/api/v2/guests', 'tok-h1', { method: 'POST', body: JSON.stringify({ name: 'Ram', mobile: '9876543210' }) });
    assert.equal((await call(base, '/api/v2/guests', 'tok-h2')).body.data.length, 0);
    assert.equal((await call(base, '/api/v2/guests?hotelId=H1', 'tok-h2')).status, 403);
    assert.equal((await call(base, `/api/v2/guests/${g.body.data.id}`, 'tok-h2', { method: 'PATCH', body: '{"city":"X"}' })).status, 404);
  });
});

const post = (base: string, body: object, headers: Record<string, string> = {}) =>
  call(base, '/api/v2/guests', 'tok-h1', { method: 'POST', body: JSON.stringify(body), headers });

test('list is paged (default 25), searchable and sortable, and never carries ID photos', async () => {
  await withServer(async (base) => {
    for (let i = 0; i < 30; i++) {
      await post(base, { name: `Guest ${String(i).padStart(2, '0')}`, mobile: `98765${String(43200 + i)}`, idType: 'Other', idNumber: 'X', idProofFileData: i === 0 ? 'data:image/jpeg;base64,AAAA' : undefined });
    }
    const p1 = await call(base, '/api/v2/guests', 'tok-h1');
    assert.equal(p1.body.success, true);
    assert.equal(p1.body.data.length, 25);
    assert.deepEqual(p1.body.pagination, { page: 1, limit: 25, total: 30, totalPages: 2, hasNextPage: true, hasPrevPage: false });
    assert.equal(p1.body.data[0].name, 'Guest 00');
    assert.equal(p1.body.data[0].idProofFileData, undefined, 'photos are not sent in lists');
    assert.equal(p1.body.data[0].hasIdProof, true);
    const p2 = await call(base, '/api/v2/guests?page=2&limit=25', 'tok-h1');
    assert.equal(p2.body.data.length, 5);
    assert.equal(p2.body.pagination.hasNextPage, false);
    const desc = await call(base, '/api/v2/guests?sort=name&order=desc&limit=10', 'tok-h1');
    assert.equal(desc.body.data[0].name, 'Guest 29');
    const byName = await call(base, '/api/v2/guests?q=guest%201', 'tok-h1');
    assert.equal(byName.body.pagination.total, 10, 'Guest 10..19');
    const byMobile = await call(base, '/api/v2/guests?q=43205', 'tok-h1');
    assert.equal(byMobile.body.data.length, 1);
    assert.equal(byMobile.body.data[0].name, 'Guest 05');
    const one = await call(base, `/api/v2/guests/${p1.body.data[0].id}`, 'tok-h1');
    assert.equal(one.body.data.idProofFileData, 'data:image/jpeg;base64,AAAA', 'the detail endpoint returns the photo');
  });
});

test('bad list parameters are refused with a clear code, not silently changed', async () => {
  await withServer(async (base) => {
    const big = await call(base, '/api/v2/guests?limit=500', 'tok-h1');
    assert.equal(big.status, 400);
    assert.equal(big.body.error.code, 'validation_failed');
    assert.equal(big.body.success, false);
    assert.ok(big.body.error.requestId, 'errors carry the request id');
    assert.equal((await call(base, '/api/v2/guests?sort=password', 'tok-h1')).body.error.code, 'invalid_sort');
    assert.equal((await call(base, '/api/v2/guests?page=0', 'tok-h1')).status, 400);
    assert.equal((await call(base, '/api/v2/guests?q[$ne]=x', 'tok-h1')).status, 400, 'operator injection in the query string');
  });
});

test('unknown body fields (hotelId, _id) are dropped, never stored', async () => {
  await withServer(async (base, repo) => {
    const res = await post(base, { name: 'Sita', mobile: '9876500000', hotelId: 'H2', _id: 'evil', deletedAt: 'x' });
    assert.equal(res.status, 201);
    assert.equal(repo.all()[0].hotelId, 'H1');
    assert.equal((repo.all()[0] as any).deletedAt, undefined);
  });
});

test('Idempotency-Key: a repeated create returns the first answer and does not run twice', async () => {
  await withServer(async (base, repo, published) => {
    const key = 'create-guest-0001';
    const first = await post(base, { name: 'Ravi', mobile: '9876511111' }, { 'Idempotency-Key': key });
    const again = await post(base, { name: 'Ravi', mobile: '9876511111' }, { 'Idempotency-Key': key });
    assert.equal(first.status, 201);
    assert.equal(again.status, 201);
    assert.equal(again.headers.get('idempotent-replayed'), 'true');
    assert.deepEqual(again.body, first.body);
    assert.equal(published.length, 1, 'the service ran once');
    const reused = await post(base, { name: 'Someone Else', mobile: '9876522222' }, { 'Idempotency-Key': key });
    assert.equal(reused.status, 422);
    assert.equal(reused.body.error.code, 'idempotency_key_reused');
    assert.equal(repo.all().length, 1);
  });
});

test('a failed request releases its Idempotency-Key so the corrected request can run', async () => {
  await withServer(async (base, repo) => {
    const key = 'create-guest-0002';
    const bad = await post(base, { name: '', mobile: '1' }, { 'Idempotency-Key': key });
    assert.equal(bad.status, 400);
    // same key, same (bad) body: runs again (not replayed), still 400
    assert.equal((await post(base, { name: '', mobile: '1' }, { 'Idempotency-Key': key })).status, 400);
    assert.equal(repo.all().length, 0);
  });
});

test('responses carry X-Request-Id and the OpenAPI document lists the guest routes', async () => {
  await withServer(async (base) => {
    const res = await call(base, '/api/v2/guests', 'tok-h1', { headers: { 'x-request-id': 'test-req-123456' } });
    assert.equal(res.headers.get('x-request-id'), 'test-req-123456');
    const doc = (await call(base, '/api/v2/openapi.json', null)).body;
    assert.equal(doc.openapi, '3.1.0');
    assert.ok(doc.paths['/api/v2/guests'].get);
    assert.ok(doc.paths['/api/v2/guests'].post.requestBody);
    assert.ok(doc.paths['/api/v2/guests/{id}'].patch);
    const params = doc.paths['/api/v2/guests'].get.parameters.map((p: any) => p.name);
    for (const p of ['page', 'limit', 'q', 'sort', 'order']) assert.ok(params.includes(p), p);
  });
});
