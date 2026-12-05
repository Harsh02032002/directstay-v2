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
