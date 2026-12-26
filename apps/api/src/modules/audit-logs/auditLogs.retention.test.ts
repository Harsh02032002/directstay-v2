import test from 'node:test';
import assert from 'node:assert/strict';
import {
  auditLogCutoff,
  auditLogRetentionDays,
  deleteAuditLogsOlderThan,
  startAuditLogRetentionJob,
} from './auditLogs.repository';

test('retention days: default 3, env override, 0 turns it off, junk falls back to 3', () => {
  assert.equal(auditLogRetentionDays(undefined), 3);
  assert.equal(auditLogRetentionDays(''), 3);
  assert.equal(auditLogRetentionDays('7'), 7);
  assert.equal(auditLogRetentionDays('0'), 0);
  assert.equal(auditLogRetentionDays('-2'), 3);
  assert.equal(auditLogRetentionDays('abc'), 3);
});

test('cutoff is exactly N days before now', () => {
  const now = new Date('2026-12-26T18:00:00.000Z');
  assert.equal(auditLogCutoff(now, 3).toISOString(), '2026-12-23T18:00:00.000Z');
});

test('document store: deletes by dateTime (or timestamp when dateTime is missing) before the cutoff', async () => {
  let seenFilter: any = null;
  const fakeDb: any = {
    collection: (name: string) => {
      assert.equal(name, 'audit_logs');
      return {
        deleteMany: async (filter: any) => {
          seenFilter = filter;
          return { deletedCount: 4 };
        },
      };
    },
  };
  const n = await deleteAuditLogsOlderThan(fakeDb, new Date('2026-12-23T18:00:00.000Z'));
  assert.equal(n, 4);
  assert.deepEqual(seenFilter, {
    $or: [
      { dateTime: { $lt: '2026-12-23T18:00:00.000Z' } },
      { dateTime: { $exists: false }, timestamp: { $lt: '2026-12-23T18:00:00.000Z' } },
    ],
  });
});

test('job with 0 days never touches the database', async () => {
  let called = false;
  const job = startAuditLogRetentionJob({
    getDb: async () => {
      called = true;
      return {} as any;
    },
    days: 0,
  });
  assert.equal(await job.runOnce(), 0);
  job.stop();
  assert.equal(called, false);
});

test('job: a failing run is logged, not thrown', async () => {
  const logs: string[] = [];
  const job = startAuditLogRetentionJob({
    getDb: async () => {
      throw new Error('db down');
    },
    days: 3,
    firstRunDelayMs: 60_000,
    log: (m) => logs.push(m),
  });
  assert.equal(await job.runOnce(), 0);
  job.stop();
  assert.match(logs.join('\n'), /clean-up failed: db down/);
});
