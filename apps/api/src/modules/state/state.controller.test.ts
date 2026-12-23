import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MemoryDb } from '../../testing/memoryMongo';
import { createServerAuthAndAudit } from '../../legacy/serverAuthAudit';
import { createStateController } from './state.controller';

function makeRes() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: any = null;
  const res: any = {
    setHeader: (k: string, v: string) => { headers[k.toLowerCase()] = String(v); },
    status: (code: number) => { statusCode = code; return res; },
    json: (payload: any) => { body = payload; return res; },
    send: (raw: any) => { body = typeof raw === 'string' ? JSON.parse(raw) : raw; return res; },
    getResult: () => ({ statusCode, headers, body }),
  };
  return res;
}

test('GET /api/db/state filters to single hotel for SuperAdmin View mode and returns all hotels for Portal mode', async () => {
  const mem = new MemoryDb();
  const stateDoc = {
    _id: 'FULL_PMS_BACKUP',
    updatedAt: '2026-12-07T07:00:00.000Z',
    data: {
      _stateRevision: 12,
      superAdminPass: 'top-secret',
      packages: [{ id: 'pkg-1', name: 'Annual' }],
      customPages: [{ id: 'cp-1', slug: 'terms' }],
      systemWebsite: { businessName: 'DirectStay', razorpayKeySecret: 'secret-rzp' },
      hotels: [
        { id: 'hotel-1', name: 'Alpha', password: 'hash1', ownerPassword: 'oh1' },
        { id: 'hotel-7', name: 'Seven', password: 'hash7', ownerPassword: 'oh7' },
      ],
      rooms: [
        { id: 'r1', hotelId: 'hotel-1', number: '101' },
        { id: 'r7', hotelId: 'hotel-7', number: '701' },
      ],
      bookings: [
        { id: 'b1', hotelId: 'hotel-1', guestName: 'Alpha Guest' },
        { id: 'b7', hotelId: 'hotel-7', guestName: 'Seven Guest' },
      ],
      checkins: [
        { id: 'c1', hotelId: 'hotel-1', guestName: 'Alpha Guest' },
        { id: 'c7', hotelId: 'hotel-7', guestName: 'Seven Guest' },
      ],
      invoices: [
        { id: 'i1', hotelId: 'hotel-1', invoiceNumber: 'ALP-1' },
        { id: 'i7', hotelId: 'hotel-7', invoiceNumber: 'SEV-1' },
      ],
      staff: [
        { id: 's1', hotelId: 'hotel-1', username: 'u1', password: 'p1', plainPassword: 'pp1' },
        { id: 's7', hotelId: 'hotel-7', username: 'u7', password: 'p7', plainPassword: 'pp7' },
      ],
      notifications: [
        { id: 'n1', hotelId: 'hotel-1', title: 'Alpha Notif' },
        { id: 'nsa', hotelId: 'SUPERADMIN', title: 'SuperAdmin Notif' },
        { id: 'n7', hotelId: 'hotel-7', title: 'Seven Notif' },
      ],
      auditLogs: [
        { id: 'a1', hotelId: 'hotel-1', action: 'Login', dateTime: '2026-12-07T06:00:00.000Z' },
        { id: 'a7', hotelId: 'hotel-7', action: 'CheckIn', dateTime: '2026-12-07T06:05:00.000Z' },
      ],
    },
  };
  await mem.collection('pms_app_state').insertOne(stateDoc as any);
  await mem.collection('audit_logs').insertOne({ _id: 'a1', id: 'a1', hotelId: 'hotel-1', action: 'Login', dateTime: '2026-12-07T06:00:00.000Z' } as any);
  await mem.collection('audit_logs').insertOne({ _id: 'a7', id: 'a7', hotelId: 'hotel-7', action: 'CheckIn', dateTime: '2026-12-07T06:05:00.000Z' } as any);

  const authAudit = createServerAuthAndAudit();
  const controller = createStateController(
    {
      ...authAudit,
      offloadDataUrisToMediaUrls: (x: any) => x,
      resolveCallerIdentity: () => ({
        authenticated: true,
        fromSession: true,
        role: 'SuperAdmin',
        rawRole: 'SuperAdmin',
        hotelId: 'SUPERADMIN',
        username: 'superadmin',
        isSuperAdmin: true,
      }),
    } as any,
    { getDb: async () => mem }
  );

  // 1) View mode via x-hotel-id header (no query param)
  const viewRes = makeRes();
  await controller.getDbState(
    { query: {}, headers: { 'x-user-role': 'SuperAdmin', 'x-hotel-id': 'hotel-7' } } as any,
    viewRes
  );
  const viewOut = viewRes.getResult();
  assert.equal(viewOut.statusCode, 200);
  const vd = viewOut.body.data;
  assert.equal(vd.superAdminPass, undefined);
  assert.deepEqual(vd.hotels.map((h: any) => h.id), ['hotel-7']);
  assert.equal(vd.hotels[0].password, undefined);
  assert.deepEqual(vd.rooms.map((r: any) => r.id), ['r7']);
  assert.deepEqual(vd.bookings.map((b: any) => b.id), ['b7']);
  assert.deepEqual(vd.checkins.map((c: any) => c.id), ['c7']);
  assert.deepEqual(vd.invoices.map((i: any) => i.id), ['i7']);
  assert.deepEqual(vd.staff.map((s: any) => s.id), ['s7']);
  assert.equal(vd.staff[0].password, undefined);
  assert.deepEqual(vd.notifications.map((n: any) => n.id), ['n7']);
  assert.deepEqual(vd.auditLogs.map((a: any) => a.id), ['a7']);

  // 2) Portal mode (x-hotel-id: SUPERADMIN) returns ALL hotels and collections
  const portalRes = makeRes();
  await controller.getDbState(
    { query: {}, headers: { 'x-user-role': 'SuperAdmin', 'x-hotel-id': 'SUPERADMIN' } } as any,
    portalRes
  );
  const portalOut = portalRes.getResult();
  assert.equal(portalOut.statusCode, 200);
  const pd = portalOut.body.data;
  assert.deepEqual(pd.hotels.map((h: any) => h.id), ['hotel-1', 'hotel-7']);
  assert.deepEqual(pd.rooms.map((r: any) => r.id), ['r1', 'r7']);
  assert.deepEqual(pd.bookings.map((b: any) => b.id), ['b1', 'b7']);
  assert.deepEqual(pd.notifications.map((n: any) => n.id), ['n1', 'nsa', 'n7']);
  assert.deepEqual(pd.auditLogs.map((a: any) => a.id).sort(), ['a1', 'a7']);
});

test('GET /api/db/state gives a hotel login only its own tax settings and lost & found rows', async () => {
  const mem = new MemoryDb();
  await mem.collection('pms_app_state').insertOne({
    _id: 'FULL_PMS_BACKUP',
    updatedAt: '2026-12-23T07:00:00.000Z',
    data: {
      _stateRevision: 3,
      hotels: [{ id: 'hotel-1', name: 'Alpha' }, { id: 'hotel-7', name: 'Seven' }],
      taxSettings: [
        { id: 'tax-hotel-1', hotelId: 'hotel-1', invoicePrefix: 'ALP-' },
        { id: 'tax-hotel-7', hotelId: 'hotel-7', invoicePrefix: 'SEV-' },
      ],
      lostAndFound: [{ id: 'lf-1', hotelId: 'hotel-1', item: 'Phone' }],
    },
  } as any);
  const authAudit = createServerAuthAndAudit();
  const controller = createStateController(
    {
      ...authAudit,
      offloadDataUrisToMediaUrls: (x: any) => x,
      resolveCallerIdentity: () => ({
        authenticated: true,
        fromSession: true,
        role: 'Admin',
        rawRole: 'Admin',
        hotelId: 'hotel-7',
        username: 'admin7',
        isSuperAdmin: false,
      }),
    } as any,
    { getDb: async () => mem }
  );
  const res = makeRes();
  await controller.getDbState({ query: { hotelId: 'hotel-7' }, headers: {} } as any, res);
  const out = res.getResult();
  assert.equal(out.statusCode, 200);
  assert.deepEqual(out.body.data.taxSettings.map((t: any) => t.id), ['tax-hotel-7']);
  assert.deepEqual(out.body.data.lostAndFound, []);
});
