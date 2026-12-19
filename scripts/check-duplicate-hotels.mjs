#!/usr/bin/env node
// Read-only check: lists hotel IDs that appear more than once in storage.
// Two records with one ID means someone used the old public onboarding hole.
// Prints names / usernames / status only, never passwords.
//   node scripts/check-duplicate-hotels.mjs
import 'dotenv/config';

const storage = String(process.env.STATE_STORAGE || 'document').toLowerCase();

function report(rows) {
  const byId = new Map();
  for (const r of rows) {
    const id = String(r?.id || '');
    if (!id) continue;
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(r);
  }
  const dups = [...byId.entries()].filter(([, list]) => list.length > 1);
  console.log(`Hotels checked: ${rows.length}. Duplicate IDs: ${dups.length}.`);
  for (const [id, list] of dups) {
    console.log(`\n${id}`);
    for (const h of list) {
      console.log(`  - name="${h.name || ''}" username="${h.username || ''}" status="${h.status || ''}" email="${h.emailAddress || h.email || ''}"`);
    }
  }
  if (!dups.length) console.log('OK: no hotel ID is used twice.');
}

if (storage === 'mysql') {
  const mysql = await import('mysql2/promise');
  const url = process.env.MYSQL_URL;
  if (!url) throw new Error('MYSQL_URL is not set in .env');
  const conn = await mysql.createConnection(url);
  const [rows] = await conn.query('SELECT data FROM pms_hotels');
  await conn.end();
  report(rows.map((r) => {
    try { return JSON.parse(r.data); } catch { return {}; }
  }));
} else {
  const { MongoClient } = await import('mongodb');
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set in .env');
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db();
  const doc = await db.collection('pms_app_state').findOne({ _id: 'FULL_PMS_BACKUP' });
  const hotels = Array.isArray(doc?.data?.hotels) ? doc.data.hotels : [];
  await client.close();
  report(hotels);
}
