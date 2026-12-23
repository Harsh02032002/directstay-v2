/**
 * POST /api/db/sync audit logs: entries the client only echoes back (their id is already in audit_logs) are left
 * out of the merge, so they are not put back into the state and rewritten on every save. Everything else (new
 * entries, the cross-hotel refusal, ids still in prevData.auditLogs) is merged exactly as before.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MemoryDb } from '../../testing/memoryMongo';
import { createServerAuthAndAudit } from '../../legacy/serverAuthAudit';
import { findStoredAuditLogIds } from '../audit-logs/auditLogs.repository';
import { auditLogIdsToLookUp, enforceSyncTenantAndValidation } from './state.sync.tenant.service';

const { mergeAuditLogsAppendOnly } = createServerAuthAndAudit();
const legacyCtx: any = { mergeAuditLogsAppendOnly };

const log = (id: string, hotelId: string, action: string, dateTime = '2026-12-01T10:00:00.000Z') => ({
  id, hotelId, action, details: `${action} details`, performedBy: 'someone (Admin)', dateTime,
});

function run(opts: {
  incoming: any[];
  prevLogs?: any[];
  stored?: Set<string> | null;
  role?: string;
  hotelId?: string;
  headers?: Record<string, string>;
}) {
  const role = opts.role || 'Admin';
  const hotelId = opts.hotelId || 'h1';
  const data: Record<string, any> = { auditLogs: opts.incoming.map((l) => ({ ...l })) };
  const prevData: Record<string, any> = { auditLogs: opts.prevLogs || [] };
  const changedKeys = new Set(Object.keys(data));
  const out = enforceSyncTenantAndValidation({
    req: { headers: opts.headers || {} } as any,
    data,
    prevData,
    changedKeys,
    caller: { authenticated: true, username: 'u1', role, rawRole: role, hotelId },
    callerRole: role,
    callerHotelId: hotelId,
    legacyCtx,
    storedAuditLogIds: opts.stored,
  });
  return { out, data, changedKeys };
}

const strip = (logs: any[]) =>
  logs.map((l: any) => Object.fromEntries(Object.entries(l).filter(([k]) => k !== 'persistedAt')));

test('echoed stored entries are left out; new entries come out exactly as without the lookup', () => {
  const incoming = [log('N1', 'h1', 'Check-in', '2026-12-05T10:00:00.000Z'), log('S1', 'h1', 'Old A'), log('S2', 'h1', 'Old B')];
  const stored = new Set(['S1', 'S2']);
  const before = run({ incoming, stored: null });
  const after = run({ incoming, stored });
  assert.equal(after.out.errorResponse, undefined);
  assert.deepEqual(after.data.auditLogs.map((l: any) => l.id), ['N1']);
  assert.deepEqual(
    strip(after.data.auditLogs),
    strip(before.data.auditLogs.filter((l: any) => !stored.has(l.id))),
    'the new entry is normalised exactly as before'
  );
  assert.equal(after.changedKeys.has('auditLogs'), true);
});

test('a save that only echoes stored entries changes no audit logs', () => {
  const window = [log('W1', 'h1', 'Pending')];
  const r = run({ incoming: [log('S1', 'h1', 'Old A'), log('S2', 'h1', 'Old B')], prevLogs: window, stored: new Set(['S1', 'S2']) });
  assert.equal(r.out.errorResponse, undefined);
  assert.equal(r.changedKeys.has('auditLogs'), false);
  assert.deepEqual(r.data.auditLogs, window);
});

test('another hotel\'s stored entry is still refused for a hotel user; a super admin echo is left out', () => {
  const foreign = log('S3', 'h2', 'Other hotel');
  for (const stored of [null, new Set(['S3'])]) {
    const r = run({ incoming: [log('N1', 'h1', 'Mine'), foreign], stored });
    assert.equal(r.out.errorResponse?.status, 403, `stored=${stored ? 'yes' : 'no'}`);
  }
  const sa = run({ incoming: [foreign], role: 'SuperAdmin', hotelId: 'SUPERADMIN', stored: new Set(['S3']) });
  assert.equal(sa.out.errorResponse, undefined);
  assert.equal(sa.changedKeys.has('auditLogs'), false);
});

test('ids in prevData.auditLogs are not looked up, so the immutability check still sees them', () => {
  const window = [log('W1', 'h1', 'Pending')];
  const incoming = [{ ...window[0], details: 'tampered' }, log('S1', 'h1', 'Old'), log('N1', 'h1', 'New', '2026-12-05T10:00:00.000Z')];
  assert.deepEqual(auditLogIdsToLookUp({ auditLogs: incoming }, { auditLogs: window }), ['S1', 'N1']);
  const r = run({ incoming, prevLogs: window, stored: new Set(['S1']), headers: { 'x-strict-audit-immutability': 'true' } });
  assert.equal(r.out.errorResponse?.status, 403);
  assert.match(String(r.out.errorResponse?.body?.error), /W1/);
});

test('findStoredAuditLogIds returns the stored ids, and null when the lookup fails', async () => {
  const db = new MemoryDb();
  await db.collection('audit_logs').insertOne({ _id: 'S1', id: 'S1', hotelId: 'h1' } as any);
  await db.collection('audit_logs').insertOne({ _id: 'S2', id: 'S2', hotelId: 'h2' } as any);
  assert.deepEqual([...((await findStoredAuditLogIds(db as any, ['S1', 'N1', 'S2', 'S1'])) || [])].sort(), ['S1', 'S2']);
  assert.deepEqual([...((await findStoredAuditLogIds(db as any, [])) || [])], []);
  const broken: any = { collection: () => ({ find: () => { throw new Error('down'); } }) };
  assert.equal(await findStoredAuditLogIds(broken, ['S1']), null);
});

function makeMultiHotelPrevData() {
  return {
    packages: [{ id: 'pkg-1', name: 'Annual Pro', price: 5999 }],
    customPages: [{ id: 'cp-1', slug: 'privacy', title: 'Privacy Policy' }],
    systemWebsite: { businessName: 'DirectStay', heroBgImageUrl: '/hero-resort.webp', razorpayKeySecret: 'rzp_live_secret_1' },
    hotels: [
      {
        id: 'hotel-1',
        name: 'Alpha Palace',
        status: 'Approved',
        password: 'sha256:alpha-admin-hash',
        ownerPassword: 'sha256:alpha-owner-hash',
        emailSettings: { user: 'a@alpha.in', pass: 'alpha-smtp-secret' },
      },
      {
        id: 'hotel-7',
        name: 'Seven Resort',
        status: 'Approved',
        password: 'sha256:seven-admin-hash',
        ownerPassword: 'sha256:seven-owner-hash',
        emailSettings: { user: 's@seven.in', pass: 'seven-smtp-secret' },
      },
    ],
    rooms: [
      { id: 'r-101', hotelId: 'hotel-1', number: '101', rate: 3000, status: 'Occupied' },
      { id: 'r-701', hotelId: 'hotel-7', number: '701', rate: 4500, status: 'Available' },
    ],
    bookings: [
      { id: 'bk-1', hotelId: 'hotel-1', guestName: 'Alpha Guest', mobile: '9876500001', roomNumber: '101' },
      { id: 'bk-7', hotelId: 'hotel-7', guestName: 'Seven Guest', mobile: '9876500007', roomNumber: '701' },
    ],
    checkins: [
      { id: 'ci-1', hotelId: 'hotel-1', guestName: 'Alpha Guest', mobile: '9876500001', roomNumber: '101' },
      { id: 'ci-7', hotelId: 'hotel-7', guestName: 'Seven Guest', mobile: '9876500007', roomNumber: '701' },
    ],
    invoices: [
      { id: 'inv-1', hotelId: 'hotel-1', invoiceNumber: 'ALP-1', finalAmount: 3000 },
      { id: 'inv-7', hotelId: 'hotel-7', invoiceNumber: 'SEV-1', finalAmount: 4500 },
    ],
    staff: [
      {
        id: 'st-1',
        hotelId: 'hotel-1',
        name: 'Alpha Reception',
        username: 'alpha_rec',
        password: 'sha256:alpha-staff-hash',
        plainPassword: 'alpha-plain-secret',
      },
      {
        id: 'st-7',
        hotelId: 'hotel-7',
        name: 'Seven Reception',
        username: 'seven_rec',
        password: 'sha256:seven-staff-hash',
        plainPassword: 'seven-plain-secret',
      },
    ],
    notifications: [
      { id: 'ntf-1', hotelId: 'hotel-1', title: 'Alpha Alert' },
      { id: 'ntf-sa', hotelId: 'SUPERADMIN', title: 'Global Alert' },
      { id: 'ntf-7', hotelId: 'hotel-7', title: 'Seven Alert' },
    ],
  };
}

test('scoped SuperAdmin sync (x-hotel-id=<real hotel>) merges per hotel and keeps other hotels and global keys byte-for-byte unchanged', () => {
  const prevData = makeMultiHotelPrevData();
  const prevSnapshot = JSON.parse(JSON.stringify(prevData));

  // View-mode tab holds ONLY hotel-7 records (plus tries to send modified globals and a stray hotel-1 record)
  const data: Record<string, any> = {
    packages: [{ id: 'pkg-evil', name: 'Tampered', price: 0 }],
    customPages: [],
    systemWebsite: { businessName: 'Tampered' },
    hotels: [
      { id: 'hotel-7', name: 'Seven Resort Renamed', status: 'Approved', password: '[REDACTED]', ownerPassword: '[REDACTED]' },
    ],
    rooms: [
      { id: 'r-701', hotelId: 'hotel-7', number: '701', rate: 5200, status: 'Occupied' },
      { id: 'r-702', hotelId: 'hotel-7', number: '702', rate: 6000, status: 'Available' },
    ],
    bookings: [
      { id: 'bk-7', hotelId: 'hotel-7', guestName: 'Seven Updated', mobile: '9876500007', roomNumber: '701' },
      { id: 'bk-1', hotelId: 'hotel-1', guestName: 'SHOULD BE IGNORED', mobile: '9999999999', roomNumber: '101' },
    ],
    checkins: [
      { id: 'ci-7', hotelId: 'hotel-7', guestName: 'Seven Updated', mobile: '9876500007', roomNumber: '701' },
    ],
    invoices: [
      { id: 'inv-7', hotelId: 'hotel-7', invoiceNumber: 'SEV-1', finalAmount: 5200 },
    ],
    staff: [
      { id: 'st-7', hotelId: 'hotel-7', name: 'Seven Reception Updated', username: 'seven_rec', password: '[REDACTED]' },
    ],
    notifications: [
      { id: 'ntf-7-new', hotelId: 'hotel-7', title: 'Seven New Alert' },
    ],
  };
  const changedKeys = new Set(Object.keys(data));

  const out = enforceSyncTenantAndValidation({
    req: { headers: { 'x-user-role': 'SuperAdmin', 'x-hotel-id': 'hotel-7' } } as any,
    data,
    prevData,
    changedKeys,
    caller: { authenticated: true, username: 'superadmin', role: 'SuperAdmin', rawRole: 'SuperAdmin', hotelId: 'SUPERADMIN', isSuperAdmin: true },
    callerRole: 'SuperAdmin',
    callerHotelId: 'SUPERADMIN',
    legacyCtx,
  });

  assert.equal(out.errorResponse, undefined);
  assert.equal(out.scopedSuperAdminHotelId, 'hotel-7');

  // Global keys stay byte-for-byte unchanged and removed from changedKeys
  assert.equal(JSON.stringify(data.packages), JSON.stringify(prevSnapshot.packages));
  assert.equal(JSON.stringify(data.customPages), JSON.stringify(prevSnapshot.customPages));
  assert.equal(JSON.stringify(data.systemWebsite), JSON.stringify(prevSnapshot.systemWebsite));
  assert.equal(changedKeys.has('packages'), false);
  assert.equal(changedKeys.has('customPages'), false);
  assert.equal(changedKeys.has('systemWebsite'), false);

  // hotel-1 entry & all hotel-1 collections (including staff password hashes) stay byte-for-byte unchanged
  assert.equal(JSON.stringify(data.hotels.find((h: any) => h.id === 'hotel-1')), JSON.stringify(prevSnapshot.hotels[0]));
  assert.equal(JSON.stringify(data.rooms.filter((r: any) => r.hotelId === 'hotel-1')), JSON.stringify([prevSnapshot.rooms[0]]));
  assert.equal(JSON.stringify(data.bookings.filter((b: any) => b.hotelId === 'hotel-1')), JSON.stringify([prevSnapshot.bookings[0]]));
  assert.equal(JSON.stringify(data.checkins.filter((c: any) => c.hotelId === 'hotel-1')), JSON.stringify([prevSnapshot.checkins[0]]));
  assert.equal(JSON.stringify(data.invoices.filter((i: any) => i.hotelId === 'hotel-1')), JSON.stringify([prevSnapshot.invoices[0]]));
  assert.equal(JSON.stringify(data.staff.filter((s: any) => s.hotelId === 'hotel-1')), JSON.stringify([prevSnapshot.staff[0]]));
  assert.equal(
    JSON.stringify(data.notifications.filter((n: any) => n.hotelId !== 'hotel-7')),
    JSON.stringify([prevSnapshot.notifications[0], prevSnapshot.notifications[1]])
  );

  // hotel-7 updates applied AND redacted secrets/passwords preserved
  const h7 = data.hotels.find((h: any) => h.id === 'hotel-7');
  assert.equal(h7.name, 'Seven Resort Renamed');
  assert.equal(h7.password, 'sha256:seven-admin-hash');
  assert.equal(h7.ownerPassword, 'sha256:seven-owner-hash');
  assert.equal(h7.emailSettings.pass, 'seven-smtp-secret');

  const st7 = data.staff.find((s: any) => s.id === 'st-7');
  assert.equal(st7.name, 'Seven Reception Updated');
  assert.equal(st7.password, 'sha256:seven-staff-hash');
  assert.equal(st7.plainPassword, 'seven-plain-secret');

  assert.equal(data.rooms.filter((r: any) => r.hotelId === 'hotel-7').length, 2);
  assert.equal(data.bookings.find((b: any) => b.id === 'bk-7').guestName, 'Seven Updated');
  assert.equal(data.invoices.find((i: any) => i.id === 'inv-7').finalAmount, 5200);
});

test('portal SuperAdmin sync (x-hotel-id=SUPERADMIN) keeps full global save behaviour', () => {
  const prevData = makeMultiHotelPrevData();
  const data: Record<string, any> = {
    packages: [{ id: 'pkg-1', name: 'Annual Pro', price: 6999 }, { id: 'pkg-2', name: 'Enterprise', price: 14999 }],
    customPages: [{ id: 'cp-1', slug: 'privacy', title: 'Updated Privacy' }],
    systemWebsite: { businessName: 'DirectStay Cloud', heroBgImageUrl: '/hero-new.webp' },
    hotels: [
      { id: 'hotel-1', name: 'Alpha Palace', status: 'Suspended', password: '[REDACTED]', ownerPassword: '[REDACTED]' },
      { id: 'hotel-7', name: 'Seven Resort', status: 'Approved', password: '[REDACTED]', ownerPassword: '[REDACTED]' },
      { id: 'hotel-9', name: 'Nine Villa', status: 'Approved', password: 'sha256:new-hotel-hash' },
    ],
  };
  const changedKeys = new Set(Object.keys(data));

  const out = enforceSyncTenantAndValidation({
    req: { headers: { 'x-user-role': 'SuperAdmin', 'x-hotel-id': 'SUPERADMIN' } } as any,
    data,
    prevData,
    changedKeys,
    caller: { authenticated: true, username: 'superadmin', role: 'SuperAdmin', rawRole: 'SuperAdmin', hotelId: 'SUPERADMIN', isSuperAdmin: true },
    callerRole: 'SuperAdmin',
    callerHotelId: 'SUPERADMIN',
    legacyCtx,
  });

  assert.equal(out.errorResponse, undefined);
  assert.equal(out.scopedSuperAdminHotelId, undefined);
  assert.equal(data.packages.length, 2);
  assert.equal(data.customPages[0].title, 'Updated Privacy');
  assert.equal(data.systemWebsite.businessName, 'DirectStay Cloud');
  assert.equal(data.systemWebsite.razorpayKeySecret, 'rzp_live_secret_1', 'preserves gateway secrets on portal save');
  assert.equal(data.hotels.length, 3);
  assert.equal(data.hotels[0].status, 'Suspended');
  assert.equal(data.hotels[0].password, 'sha256:alpha-admin-hash');
});

test('explicitDeletedRoomIds permanently deletes authorized hotel rooms while preserving additive guard, tenant isolation, and RBAC', () => {
  // 1. Additive protection WITHOUT explicitDeletedRoomIds still keeps omitted room
  const prev1 = makeMultiHotelPrevData();
  prev1.rooms.push({ id: 'r-702', hotelId: 'hotel-7', number: '702', rate: 6000, status: 'Available' });
  const data1: Record<string, any> = {
    rooms: [{ id: 'r-701', hotelId: 'hotel-7', number: '701', rate: 5000, status: 'Available' }],
  };
  const out1 = enforceSyncTenantAndValidation({
    req: { headers: { 'x-user-role': 'Admin', 'x-hotel-id': 'hotel-7' } } as any,
    data: data1,
    prevData: prev1,
    changedKeys: new Set(['rooms']),
    caller: { authenticated: true, username: 'admin7', role: 'Admin', rawRole: 'Admin', hotelId: 'hotel-7', isSuperAdmin: false },
    callerRole: 'Admin',
    callerHotelId: 'hotel-7',
    legacyCtx,
  });
  assert.equal(out1.errorResponse, undefined);
  assert.deepEqual(
    data1.rooms.filter((r: any) => r.hotelId === 'hotel-7').map((r: any) => r.id).sort(),
    ['r-701', 'r-702']
  );

  // 2. Hotel Admin WITH explicitDeletedRoomIds deletes own room r-702, cannot delete hotel-1's r-101, and strips transient key
  const prev2 = makeMultiHotelPrevData();
  prev2.rooms.push({ id: 'r-702', hotelId: 'hotel-7', number: '702', rate: 6000, status: 'Available' });
  const data2: Record<string, any> = {
    rooms: [{ id: 'r-701', hotelId: 'hotel-7', number: '701', rate: 5000, status: 'Available' }],
    explicitDeletedRoomIds: ['r-702', 'r-101'],
  };
  const keys2 = new Set(['rooms', 'explicitDeletedRoomIds']);
  const out2 = enforceSyncTenantAndValidation({
    req: { headers: { 'x-user-role': 'Admin', 'x-hotel-id': 'hotel-7' } } as any,
    data: data2,
    prevData: prev2,
    changedKeys: keys2,
    caller: { authenticated: true, username: 'admin7', role: 'Admin', rawRole: 'Admin', hotelId: 'hotel-7', isSuperAdmin: false },
    callerRole: 'Admin',
    callerHotelId: 'hotel-7',
    legacyCtx,
  });
  assert.equal(out2.errorResponse, undefined);
  assert.equal('explicitDeletedRoomIds' in data2, false);
  assert.equal(keys2.has('explicitDeletedRoomIds'), false);
  assert.deepEqual(
    data2.rooms.filter((r: any) => r.hotelId === 'hotel-7').map((r: any) => r.id),
    ['r-701']
  );
  assert.deepEqual(
    data2.rooms.filter((r: any) => r.hotelId === 'hotel-1').map((r: any) => r.id),
    ['r-101'],
    'hotel-7 admin must never delete hotel-1 room via explicitDeletedRoomIds'
  );

  // 3. Unauthorized role (Reception without rooms.deleteCancel) cannot delete rooms
  const prev3 = makeMultiHotelPrevData();
  prev3.rooms.push({ id: 'r-702', hotelId: 'hotel-7', number: '702', rate: 6000, status: 'Available' });
  const data3: Record<string, any> = {
    rooms: [{ id: 'r-701', hotelId: 'hotel-7', number: '701', rate: 5000, status: 'Available' }],
    explicitDeletedRoomIds: ['r-702'],
  };
  const out3 = enforceSyncTenantAndValidation({
    req: { headers: { 'x-user-role': 'Reception', 'x-hotel-id': 'hotel-7' } } as any,
    data: data3,
    prevData: prev3,
    changedKeys: new Set(['rooms', 'explicitDeletedRoomIds']),
    caller: { authenticated: true, username: 'rec7', role: 'Reception', rawRole: 'Reception', hotelId: 'hotel-7', isSuperAdmin: false },
    callerRole: 'Reception',
    callerHotelId: 'hotel-7',
    legacyCtx,
  });
  assert.equal(out3.errorResponse, undefined);
  assert.deepEqual(
    data3.rooms.filter((r: any) => r.hotelId === 'hotel-7').map((r: any) => r.id).sort(),
    ['r-701', 'r-702'],
    'Reception without rooms.deleteCancel must not delete rooms'
  );

  // 4. Scoped SuperAdmin View-mode can delete room for the viewed hotel only
  const prev4 = makeMultiHotelPrevData();
  prev4.rooms.push({ id: 'r-702', hotelId: 'hotel-7', number: '702', rate: 6000, status: 'Available' });
  const data4: Record<string, any> = {
    rooms: [{ id: 'r-701', hotelId: 'hotel-7', number: '701A', rate: 5000, status: 'Available' }],
    explicitDeletedRoomIds: ['r-702'],
  };
  const out4 = enforceSyncTenantAndValidation({
    req: { headers: { 'x-user-role': 'SuperAdmin', 'x-hotel-id': 'hotel-7' } } as any,
    data: data4,
    prevData: prev4,
    changedKeys: new Set(['rooms', 'explicitDeletedRoomIds']),
    caller: { authenticated: true, username: 'superadmin', role: 'SuperAdmin', rawRole: 'SuperAdmin', hotelId: 'SUPERADMIN', isSuperAdmin: true },
    callerRole: 'SuperAdmin',
    callerHotelId: 'SUPERADMIN',
    legacyCtx,
  });
  assert.equal(out4.errorResponse, undefined);
  const h7Rooms4 = data4.rooms.filter((r: any) => r.hotelId === 'hotel-7');
  assert.equal(h7Rooms4.length, 1, 'r-702 deleted and r-701 renamed to 701A without duplicating 701');
  assert.equal(h7Rooms4[0].number, '701A');

  // 5. Editing a legacy hotels[0] room (missing hotelId) with new category & bedType deduplicates cleanly without resurrecting stale values
  const prev5 = makeMultiHotelPrevData();
  prev5.rooms = [
    { id: 'legacy-101', number: '101', category: 'Standard', bedType: 'King Bed', rate: 1800, status: 'Available' } as any,
    { id: 'r-701', hotelId: 'hotel-7', number: '701', category: 'Deluxe', bedType: 'King Size Bed', rate: 5000, status: 'Available' },
  ];
  const data5: Record<string, any> = {
    rooms: [
      { id: 'legacy-101', hotelId: 'hotel-1', number: '101', category: 'Super Deluxe', bedType: 'Twin Beds', rate: 3200, status: 'Available' },
    ],
  };
  const out5 = enforceSyncTenantAndValidation({
    req: { headers: { 'x-user-role': 'Admin', 'x-hotel-id': 'hotel-1' } } as any,
    data: data5,
    prevData: prev5,
    changedKeys: new Set(['rooms']),
    caller: { authenticated: true, username: 'admin1', role: 'Admin', rawRole: 'Admin', hotelId: 'hotel-1', isSuperAdmin: false },
    callerRole: 'Admin',
    callerHotelId: 'hotel-1',
    legacyCtx,
  });
  assert.equal(out5.errorResponse, undefined);
  const h1Rooms5 = data5.rooms.filter((r: any) => !r.hotelId || r.hotelId === 'hotel-1');
  assert.equal(h1Rooms5.length, 1, 'Legacy room without hotelId must merge into single hotel-1 room rather than duplicating');
  assert.equal(h1Rooms5[0].category, 'Super Deluxe');
  assert.equal(h1Rooms5[0].bedType, 'Twin Beds');
  assert.equal(h1Rooms5[0].rate, 3200);
});

test('a hotel login can only change its own tax settings and lost & found rows', () => {
  const prev: Record<string, any> = makeMultiHotelPrevData();
  prev.taxSettings = [
    { id: 'tax-hotel-1', hotelId: 'hotel-1', roomCgst: 6 },
    { id: 'tax-hotel-7', hotelId: 'hotel-7', roomCgst: 2.5 },
  ];
  prev.lostAndFound = [{ id: 'lf-1', hotelId: 'hotel-1', item: 'Phone' }];
  const data: Record<string, any> = {
    taxSettings: [
      { id: 'tax-hotel-7', hotelId: 'hotel-7', roomCgst: 9 },
      { id: 'tax-hotel-1', hotelId: 'hotel-1', roomCgst: 0 },
    ],
    lostAndFound: [{ id: 'lf-7', item: 'Charger' }],
  };
  const out = enforceSyncTenantAndValidation({
    req: { headers: { 'x-user-role': 'Admin', 'x-hotel-id': 'hotel-7' } } as any,
    data,
    prevData: prev,
    changedKeys: new Set(['taxSettings', 'lostAndFound']),
    caller: { authenticated: true, username: 'admin7', role: 'Admin', rawRole: 'Admin', hotelId: 'hotel-7', isSuperAdmin: false },
    callerRole: 'Admin',
    callerHotelId: 'hotel-7',
    legacyCtx,
  });
  assert.equal(out.errorResponse, undefined);
  const byId = new Map<string, any>(data.taxSettings.map((t: any) => [t.id, t]));
  assert.equal(byId.get('tax-hotel-1').roomCgst, 6, "another hotel's tax settings are kept");
  assert.equal(byId.get('tax-hotel-7').roomCgst, 9, 'own tax settings are saved');
  assert.deepEqual(data.lostAndFound.map((l: any) => `${l.id}:${l.hotelId}`).sort(), ['lf-1:hotel-1', 'lf-7:hotel-7']);
});
