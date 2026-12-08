/**
 * POST /api/db/sync rooms: the merge is additive (a tab with a partial room list never wipes rooms), so a room the
 * user deleted came back. A deletion named in explicitDeletedRoomIds is now applied, only inside the caller's hotel.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServerAuthAndAudit } from '../../legacy/serverAuthAudit';
import { enforceSyncTenantAndValidation } from './state.sync.tenant.service';

const { mergeAuditLogsAppendOnly } = createServerAuthAndAudit();
const legacyCtx: any = { mergeAuditLogsAppendOnly };

const room = (id: string, number: string, hotelId: string) => ({ id, number, hotelId, status: 'Available' });
const PREV = [room('r1', '101', 'h1'), room('r2', '102', 'h1'), room('r9', '101', 'h2')];

function sync(opts: { rooms: any[]; deleted?: string[]; role?: string; hotelId?: string; headers?: Record<string, string> }) {
  const role = opts.role || 'Admin';
  const hotelId = opts.hotelId || 'h1';
  const data: Record<string, any> = { rooms: opts.rooms.map((r) => ({ ...r })) };
  if (opts.deleted) data.explicitDeletedRoomIds = opts.deleted;
  const prevData: Record<string, any> = { rooms: PREV.map((r) => ({ ...r })), hotels: [{ id: 'h1' }, { id: 'h2' }] };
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
  });
  assert.equal(out.errorResponse, undefined);
  return { data, changedKeys, ids: (data.rooms as any[]).map((r) => r.id).sort() };
}

test('a partial room list still never deletes rooms', () => {
  const r = sync({ rooms: [room('r1', '101', 'h1')] });
  assert.deepEqual(r.ids, ['r1', 'r2', 'r9']);
});

test('a deliberately deleted room stays deleted, and the directive is not stored', () => {
  const r = sync({ rooms: [room('r1', '101', 'h1')], deleted: ['r2'] });
  assert.deepEqual(r.ids, ['r1', 'r9']);
  assert.equal('explicitDeletedRoomIds' in r.data, false);
  assert.equal(r.changedKeys.has('explicitDeletedRoomIds'), false);
});

test('a hotel user cannot delete another hotel\'s room', () => {
  const r = sync({ rooms: [room('r1', '101', 'h1'), room('r2', '102', 'h1')], deleted: ['r9'] });
  assert.deepEqual(r.ids, ['r1', 'r2', 'r9']);
});

test('a SuperAdmin "View" tab deletes only in the viewed hotel; the portal anywhere', () => {
  const view = sync({
    rooms: [room('r1', '101', 'h1')],
    deleted: ['r2', 'r9'],
    role: 'SuperAdmin',
    hotelId: 'SUPERADMIN',
    headers: { 'x-user-role': 'SuperAdmin', 'x-hotel-id': 'h1' },
  });
  assert.deepEqual(view.ids, ['r1', 'r9']);
  const portal = sync({
    rooms: PREV.filter((r) => r.id !== 'r9'),
    deleted: ['r9'],
    role: 'SuperAdmin',
    hotelId: 'SUPERADMIN',
    headers: { 'x-user-role': 'SuperAdmin', 'x-hotel-id': 'SUPERADMIN' },
  });
  assert.deepEqual(portal.ids, ['r1', 'r2']);
});
