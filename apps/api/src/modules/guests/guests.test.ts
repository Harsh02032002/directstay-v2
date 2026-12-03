import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createApp } from '../../app';
import { memoryGuestsRepository } from './guests.repository';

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

const call = (base: string, path: string, token: string | null, init: RequestInit = {}) =>
  fetch(base + path, { ...init, headers: { 'Content-Type': 'application/json', ...(token ? { 'x-session-token': token } : {}) } }).then(async (r) => ({ status: r.status, body: await r.json() }));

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
    assert.equal(created.body.ok, true);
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
