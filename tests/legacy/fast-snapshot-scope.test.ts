/**
 * Fast boot snapshot (what the dashboard shows before /api/db/state answers):
 * - the SuperAdmin portal and a SuperAdmin "View" tab (one hotel) use different snapshots;
 * - when the full snapshot does not fit in browser storage, a minimal one (hotels, packages, ...) is kept instead of
 *   nothing, without a state revision.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

const store = (quota = Infinity) => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => {
      if (String(v).length > quota) throw new Error('QuotaExceededError');
      m.set(k, String(v));
    },
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
};
const g = globalThis as any;
g.window = { location: { pathname: '/superadmin/dashboard', search: '' } };
g.sessionStorage = store();
g.localStorage = store();

async function load() {
  return import('../../apps/web/src/app/app-shell/routingAndSnapshots');
}

function signInSuperAdmin() {
  g.sessionStorage.clear();
  g.localStorage.clear();
  for (const s of [g.sessionStorage, g.localStorage]) {
    s.setItem('pms_session_token', 'tok-1');
    s.setItem('pms_role', 'SuperAdmin');
  }
}

test('SuperAdmin portal and "View" tab keep separate snapshots', async () => {
  const { writeFastSessionSnapshot, readFastSessionSnapshot, getScopedSnapshotKey } = await load();
  signInSuperAdmin();

  g.window.location = { pathname: '/superadmin/dashboard', search: '' };
  assert.match(getScopedSnapshotKey(), /:SuperAdmin:SUPERADMIN$/);
  writeFastSessionSnapshot({ hotels: [{ id: 'hotel-1' }, { id: 'hotel-2' }, { id: 'hotel-7' }], _stateRevision: 10 });

  // View tab for hotel-7 (its own sessionStorage gets pms_hotel_id from ?hotelId)
  g.window.location = { pathname: '/admin/dashboard', search: '?hotelId=hotel-7&asAdmin=true' };
  g.sessionStorage.setItem('pms_hotel_id', 'hotel-7');
  assert.match(getScopedSnapshotKey(), /:SuperAdmin:VIEW:hotel-7$/);
  writeFastSessionSnapshot({ hotels: [{ id: 'hotel-7' }], _stateRevision: 11 });
  assert.deepEqual(readFastSessionSnapshot()?.hotels, [{ id: 'hotel-7' }]);
  // ...and keeps working after the URL loses ?hotelId (in-tab navigation)
  g.window.location = { pathname: '/admin/frontDesk', search: '' };
  assert.match(getScopedSnapshotKey(), /:SuperAdmin:VIEW:hotel-7$/);
  // View snapshots stay in this tab only
  assert.equal(g.localStorage.getItem(getScopedSnapshotKey()), null);

  // The portal still boots with all hotels
  g.window.location = { pathname: '/superadmin/dashboard', search: '' };
  assert.equal(readFastSessionSnapshot()?.hotels.length, 3);
});

test('a hotel user snapshot key is unchanged', async () => {
  const { getScopedSnapshotKey } = await load();
  g.sessionStorage.clear();
  g.localStorage.clear();
  g.sessionStorage.setItem('pms_role', 'Admin');
  g.sessionStorage.setItem('pms_hotel_id', 'hotel-3');
  g.window.location = { pathname: '/admin/dashboard', search: '' };
  assert.equal(getScopedSnapshotKey(), 'pms_fast_snapshot_v2:Admin:hotel-3');
});

test('a snapshot too big for storage falls back to the minimal one', async () => {
  const { writeFastSessionSnapshot, readFastSessionSnapshot } = await load();
  g.sessionStorage = store(2000);
  g.localStorage = store(2000);
  signInSuperAdmin();
  g.window.location = { pathname: '/superadmin/dashboard', search: '' };
  const hotels = [{ id: 'hotel-1', name: 'A' }, { id: 'hotel-2', name: 'B' }];
  writeFastSessionSnapshot({
    hotels,
    packages: [{ id: 'p1' }],
    bookings: Array.from({ length: 200 }, (_, i) => ({ id: `b${i}`, hotelId: 'hotel-1' })),
    _stateRevision: 42,
  });
  const snap = readFastSessionSnapshot();
  assert.deepEqual(snap?.hotels, hotels);
  assert.deepEqual(snap?.packages, [{ id: 'p1' }]);
  assert.equal(snap?.bookings, undefined);
  assert.equal(snap?._stateRevision, undefined, 'a partial snapshot never claims a state revision');
});
