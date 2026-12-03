#!/usr/bin/env node
/**
 * Seeds an EMPTY test database with the minimum the v1 regression tests expect (a state document with a
 * Super Admin password). Never overwrites: if the state document already exists nothing is changed.
 *
 *   TEST_MONGODB_URI=mongodb://127.0.0.1:27017/directstay_ci_test node tests/fixtures/seed-test-db.mjs
 *
 * Refuses to run unless the database name looks like a test database AND the host is local.
 */
import crypto from 'node:crypto';
import { MongoClient } from 'mongodb';

const uri = process.env.TEST_MONGODB_URI || '';
const m = uri.match(/^mongodb:\/\/([^/]+)\/([^?]+)/);
if (!m) {
  console.error('[seed] TEST_MONGODB_URI must be a mongodb:// URI with a database name');
  process.exit(1);
}
const [, hosts, dbName] = m;
const local = hosts.split(',').every((h) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(h.replace(/^.*@/, '')));
if (!local || !/(test|local|sandbox|qa|e2e|ci)/i.test(dbName)) {
  console.error(`[seed] Refusing: only a local test database can be seeded (got ${dbName})`);
  process.exit(1);
}

const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
await client.connect();
try {
  const col = client.db(dbName).collection('pms_app_state');
  const now = new Date().toISOString();
  const res = await col.updateOne(
    { _id: 'FULL_PMS_BACKUP' },
    {
      $setOnInsert: {
        _id: 'FULL_PMS_BACKUP',
        data: {
          superAdminPass: crypto.createHash('sha256').update(process.env.TEST_SUPERADMIN_PASSWORD || 'admin123').digest('hex'),
          hotels: [],
          _stateRevision: 1,
        },
        updatedAt: now,
      },
    },
    { upsert: true }
  );
  console.log(res.upsertedCount ? `[seed] Seeded ${dbName}` : `[seed] ${dbName} already has state, left unchanged`);
} finally {
  await client.close();
}
