/**
 * Tenant isolation: a user can never reach another hotel's data by changing an id in the request.
 * Regression test for the v1 hole where a session whose hotel was "hotel-1" (or empty) was re-bound to whatever
 * hotel the browser sent in x-hotel-id. Runs against the API on TEST_API_BASE_URL with a CI test database.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, fixtureSkipReason, login, sha256, superAdminToken, withTestDb } from '../helpers/testEnv';

const skip = fixtureSkipReason();
const PASS = 'SecTest!2026';
const OTHER_HOTEL = 'hotel-ci-admin'; // seeded by tests/fixtures/seed-test-db.mjs

test('a "hotel-1" session cannot switch itself to another hotel', { skip: skip || false }, async (t) => {
  const base = await withTestDb(async (db) => ((await db.collection('pms_app_state').findOne({ _id: 'FULL_PMS_BACKUP' as any })) as any)?.data || {});
  const hotels: any[] = Array.isArray(base.hotels) ? base.hotels : [];
  if (!hotels.some((h) => h?.id === OTHER_HOTEL)) return t.skip(`seed hotel ${OTHER_HOTEL} missing`);
  const sa = await superAdminToken();

  if (!hotels.some((h) => h?.id === 'hotel-1')) {
    const seed = await api('/api/db/sync', {
      method: 'POST',
      token: sa,
      headers: { 'x-user-role': 'SuperAdmin' },
      body: {
        data: {
          hotels: [
            ...hotels,
            { id: 'hotel-1', name: 'Security Test Hotel One', username: 'sec_h1_admin', password: sha256(PASS), status: 'Approved', subscriptionPlan: 'Yearly', subscriptionStatus: 'Active', subscriptionStartDate: '2026-01-01', subscriptionEndDate: '2099-12-31' },
          ],
          staff: [
            ...(Array.isArray(base.staff) ? base.staff : []),
            { id: 'STF-SEC-NOHOTEL', name: 'Unlinked Staff', role: 'Reception', department: 'Front Office', username: 'sec_unlinked', password: sha256(PASS), status: 'Active' },
          ],
        },
      },
    });
    assert.equal(seed.status, 200, `seeding failed: ${JSON.stringify(seed.data)}`);
  }

  const h1 = await login('sec_h1_admin', PASS);
  assert.equal(h1.status, 200, `hotel-1 admin login failed: ${JSON.stringify(h1.data)}`);
  assert.equal(h1.data.hotelId, 'hotel-1');

  // Asking for the other hotel (header, query) must be refused …
  const viaHeader = await api('/api/db/state', { token: h1.token, headers: { 'x-hotel-id': OTHER_HOTEL, 'x-target-hotel-id': OTHER_HOTEL } });
  assert.equal(viaHeader.status, 403, `x-hotel-id switch must be 403, got ${viaHeader.status}`);
  const viaQuery = await api(`/api/db/state?hotelId=${OTHER_HOTEL}`, { token: h1.token, headers: { 'x-hotel-id': OTHER_HOTEL } });
  assert.equal(viaQuery.status, 403, `?hotelId switch must be 403, got ${viaQuery.status}`);

  // … and must not have changed the session: its own state still shows only hotel-1
  const own = await api('/api/db/state', { token: h1.token });
  assert.equal(own.status, 200);
  const visibleHotels = (own.data?.data?.hotels || []).map((h: any) => h.id);
  assert.deepEqual(visibleHotels, ['hotel-1']);
  const foreignRooms = (own.data?.data?.rooms || []).filter((r: any) => r?.hotelId && r.hotelId !== 'hotel-1');
  assert.equal(foreignRooms.length, 0, 'no rooms of another hotel may be returned');
});

test('a staff account without a hotel cannot sign in when several hotels exist', { skip: skip || false }, async (t) => {
  const stored = await withTestDb(async (db) => {
    const doc: any = await db.collection('pms_app_state').findOne({ _id: 'FULL_PMS_BACKUP' as any });
    return (doc?.data?.staff || []).some((s: any) => s?.id === 'STF-SEC-NOHOTEL' && !s.hotelId);
  });
  if (!stored) return t.skip('the sync did not store a staff record without a hotel, so there is nothing to test');
  const r = await login('sec_unlinked', PASS);
  assert.equal(r.status, 403, `unlinked staff login must be 403, got ${r.status}: ${JSON.stringify(r.data)}`);
});

test('requests without a session are rejected', { skip: skip || false }, async () => {
  assert.equal((await api('/api/db/state')).status, 401);
  assert.equal((await api('/api/db/sync', { method: 'POST', body: { data: {} } })).status, 401);
  assert.equal((await api('/api/payments/record', { method: 'POST', body: {} })).status, 401);
});
