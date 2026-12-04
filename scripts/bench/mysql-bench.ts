/**
 * Local load benchmark for STATE_STORAGE=mysql (Phase 2, step 6). Test data only, never production.
 *
 *   mysql -e "CREATE DATABASE directstay_bench_test"
 *   npm run build:legacy -w @directstay/api
 *   npx tsx scripts/bench/mysql-bench.ts --mysql "mysql://root@127.0.0.1:3306/directstay_bench_test" \
 *       [--seed-only] [--hotels 50] [--history 300] [--concurrent 20] [--port 3010] [--out bench.json] [--server-log server.log]
 *
 * Fills an EMPTY local MySQL database with generated hotels (rooms, past bookings, check-ins, invoices), starts one API
 * server on it and measures p50/p95 of the main endpoints, sequential check-ins in one hotel, and the same number of
 * check-ins sent at once to different hotels (shows how much the single global write lock serialises them).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createMySqlPool, mysqlDatabaseName } from '../../apps/api/src/db/mysql/pool';
import { MySqlStateStore, writeMySqlStorageMarker } from '../../apps/api/src/db/mysql/mysqlStateStore';
import { seedState } from '../../tests/fixtures/seedState.mjs';

const arg = (name: string, def?: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : def;
};
const URL_ = arg('--mysql', process.env.MYSQL_BENCH_URL || '')!;
const HOTELS = Number(arg('--hotels', '50'));
const HISTORY = Number(arg('--history', '300'));
const CONCURRENT = Number(arg('--concurrent', '20'));
const PORT = Number(arg('--port', '3010'));
const OUT = arg('--out');
const SERVER_LOG = arg('--server-log');
const PASS = 'BenchPass!2026';
const BASE = `http://127.0.0.1:${PORT}`;
const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

function guard() {
  const name = mysqlDatabaseName(URL_);
  const host = (() => {
    try {
      return new URL(URL_).hostname;
    } catch {
      return '';
    }
  })();
  if (!/bench|test/i.test(name) || !['127.0.0.1', 'localhost', '::1'].includes(host)) {
    throw new Error(`Refusing "${name}" on "${host}": use a local database whose name contains "bench" or "test".`);
  }
}

function generate() {
  const data: any = seedState();
  const today = new Date();
  for (let h = 0; h < HOTELS; h++) {
    const hid = `hotel-bench-${h}`;
    data.hotels.push({
      id: hid,
      name: `Bench Hotel ${h}`,
      city: 'Jaipur',
      username: `bench_admin_${h}`,
      password: sha256(PASS),
      status: 'Approved',
      subscriptionPlan: 'Yearly',
      subscriptionStatus: 'Active',
      subscriptionStartDate: '2026-01-01',
      subscriptionEndDate: '2099-12-31',
      isGstEnabled: true,
      defaultGstRate: 12,
      foodGstRate: 5,
    });
    for (let r = 0; r < 40; r++) {
      const num = String(100 + r);
      data.rooms.push({ id: `${hid}-R${r}`, hotelId: hid, number: num, roomNumber: num, category: 'Deluxe', roomType: 'Deluxe', rate: 3000, price: 3000, status: 'Available', cleaningStatus: 'Clean', floor: '1' });
    }
    data.bookings ||= [];
    data.checkins ||= [];
    for (let k = 0; k < HISTORY; k++) {
      const ci = addDays(today, -(k % 365) - 2);
      const co = addDays(ci, 1);
      const id = `${hid}-B${k}`;
      const room = String(100 + (k % 30));
      const pay = [{ id: `pay-${id}`, amount: 3360, method: k % 2 ? 'UPI' : 'Cash', date: ymd(co) }];
      const guest = { guestName: `Guest ${h}-${k}`, customerName: `Guest ${h}-${k}`, mobile: `98${String(h).padStart(3, '0')}${String(k).padStart(5, '0')}` };
      data.bookings.push({ id, hotelId: hid, bookingNo: id, ...guest, roomNumber: room, roomNumbers: [room], roomType: 'Deluxe', checkInDate: ymd(ci), checkOutDate: ymd(co), nights: 1, status: 'CheckedOut', isCheckedIn: true, isCheckedOut: true, roomSubtotal: 3000, taxAmount: 360, totalAmount: 3360, gstInvoice: true, payments: pay });
      data.checkins.push({ id, hotelId: hid, bookingId: id, ...guest, roomNumber: room, roomRate: 3000, checkInDate: ymd(ci), checkOutDate: ymd(co), status: 'Checked Out', grcNumber: `GRC-${k + 1}`, payments: pay });
      data.invoices.push({ id: `INV-${id}`, hotelId: hid, bookingId: id, invoiceNumber: `BEN${h}/${k + 1}`, guestName: guest.guestName, totalAmount: 3360, amountPaid: 3360, pendingAmount: 0, invoiceStatus: 'Finalized', isWithoutGst: false, date: ymd(co), createdAt: co.toISOString() });
    }
  }
  data._stateRevision = 1;
  return data;
}

const pct = (xs: number[], p: number) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return Math.round(s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] * 10) / 10;
};
const stats = (xs: number[]) => ({ n: xs.length, p50: pct(xs, 50), p95: pct(xs, 95), max: Math.round(Math.max(...xs) * 10) / 10 });

async function http(method: string, p: string, headers: Record<string, string> = {}, body?: unknown) {
  const t = performance.now();
  const res = await fetch(BASE + p, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  const ms = performance.now() - t;
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, ms, bytes: text.length, json };
}

function startServer(): ChildProcess {
  const child = spawn(process.execPath, [path.join('apps', 'api', 'dist', 'server.cjs'), '--prod'], {
    env: {
      ...process.env,
      STATE_STORAGE: 'mysql',
      MYSQL_URL: URL_,
      MONGODB_URI: '',
      DIRECTSTAY_MODE: '',
      PORT: String(PORT),
      LOG_LEVEL: 'warn',
      RATE_LIMIT_AUTH_PER_15MIN: '10000',
      RATE_LIMIT_API_PER_MIN: '100000',
      RATE_LIMIT_PUBLIC_PER_MIN: '100000',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const log = SERVER_LOG ? fs.createWriteStream(SERVER_LOG) : null;
  child.stdout?.on('data', (c) => log?.write(c));
  child.stderr?.on('data', (c) => log?.write(c));
  return child;
}

async function waitReady(timeoutMs: number) {
  const t = Date.now();
  while (Date.now() - t < timeoutMs) {
    try {
      const r = await fetch(`${BASE}/api/ready`);
      if (r.ok) return Date.now() - t;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('server did not become ready');
}

function checkinBody(hid: string, id: string, room: string, today: string, tomorrow: string) {
  const guest = { guestName: `Bench Walk-in ${id}`, mobile: `97${crypto.randomInt(10_000_000, 99_999_999)}` };
  return {
    hotelId: hid,
    idempotencyKey: `idem-${id}`,
    gstMode: 'gst_extra',
    checkin: { id, ...guest, roomNumber: room, roomRate: 3000, checkInDate: today, checkOutDate: tomorrow, advanceAmount: 1000, paymentMethod: 'UPI' },
    booking: { id, ...guest, roomNumber: room, roomType: 'Deluxe', checkInDate: today, checkOutDate: tomorrow, nights: 1, advanceAmount: 1000, paymentMethod: 'UPI' },
  };
}

async function main() {
  guard();
  const pool = createMySqlPool(URL_, { connectionLimit: 4 });
  const store = new MySqlStateStore(pool);
  await store.ensureSchema();
  if (await store.head()) throw new Error('The benchmark database is not empty: drop and recreate it first.');
  const data = generate();
  const stateBytes = JSON.stringify(data).length;
  let t = performance.now();
  await store.persist(data, { updatedAt: new Date().toISOString(), guardRevision: 1, throwOnStale: true });
  await writeMySqlStorageMarker(pool, { benchmark: true, at: new Date().toISOString() });
  const loadMs = performance.now() - t;
  await pool.end();
  const records = { hotels: data.hotels.length, rooms: data.rooms.length, bookings: data.bookings.length, checkins: data.checkins.length, invoices: data.invoices.length };
  console.log(`Generated ${JSON.stringify(records)} (${(stateBytes / 1e6).toFixed(1)} MB JSON), stored in ${Math.round(loadMs)} ms`);

  const result: any = { config: { hotels: HOTELS, history: HISTORY, concurrent: CONCURRENT }, records, stateMB: +(stateBytes / 1e6).toFixed(1), seedStoreMs: Math.round(loadMs) };
  if (process.argv.includes('--seed-only')) {
    if (OUT) fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
    return;
  }

  const server = startServer();
  try {
    result.startupToReadyMs = await waitReady(120_000);
    // Warm the in-memory state (first read loads it from MySQL)
    t = performance.now();
    await http('GET', '/api/db/revision');
    result.firstStateLoadMs = Math.round(performance.now() - t);

    const sessions: Array<Record<string, string>> = [];
    const loginMs: number[] = [];
    for (let h = 0; h < HOTELS; h++) {
      const r = await http('POST', '/api/auth/login', {}, { username: `bench_admin_${h}`, password: PASS, role: 'Admin', hotelId: `hotel-bench-${h}`, recordAuditLog: false });
      if (r.status !== 200) throw new Error(`login ${h} failed: ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
      loginMs.push(r.ms);
      const tok = r.json.sessionToken || r.json.token;
      sessions.push({ 'x-session-token': tok, Authorization: `Bearer ${tok}`, 'x-hotel-id': `hotel-bench-${h}` });
    }
    result.login = stats(loginMs);

    const reads: Record<string, string> = {
      'GET /api/db/state (app load)': '/api/db/state',
      'GET /api/bookings': '/api/bookings',
      'GET /api/finance/hub-summary': '/api/finance/hub-summary?hotelId=HID',
      'GET /api/v2/guests (paged)': '/api/v2/guests?limit=50',
    };
    result.reads = {};
    for (const [label, p] of Object.entries(reads)) {
      const ms: number[] = [];
      let bytes = 0;
      let status = 0;
      for (let i = 0; i < 20; i++) {
        const h = i % HOTELS;
        const r = await http('GET', p.replace('HID', `hotel-bench-${h}`), sessions[h]);
        ms.push(r.ms);
        bytes = r.bytes;
        status = r.status;
      }
      result.reads[label] = { status, ...stats(ms), responseKB: Math.round(bytes / 1024) };
    }

    const today = ymd(new Date(Date.now() + 5.5 * 3600_000));
    const tomorrow = ymd(addDays(new Date(Date.now() + 5.5 * 3600_000), 1));
    // Sequential check-ins in one hotel
    const seqMs: number[] = [];
    for (let i = 0; i < 20; i++) {
      const id = `BENCH-SEQ-${Date.now()}-${i}`;
      const r = await http('POST', '/api/billing/stays/checkin', sessions[0], checkinBody('hotel-bench-0', id, String(100 + 30 + (i % 10)), today, tomorrow));
      if (r.status !== 200) throw new Error(`check-in failed: ${r.status} ${JSON.stringify(r.json).slice(0, 300)}`);
      seqMs.push(r.ms);
    }
    result.checkinSequentialOneHotel = stats(seqMs);

    // The same number of check-ins at once, each to a different hotel
    const n = Math.min(CONCURRENT, HOTELS - 1);
    t = performance.now();
    const parallel = await Promise.all(
      Array.from({ length: n }, (_, i) => {
        const h = i + 1;
        return http('POST', '/api/billing/stays/checkin', sessions[h], checkinBody(`hotel-bench-${h}`, `BENCH-PAR-${Date.now()}-${h}`, '135', today, tomorrow));
      })
    );
    const wall = performance.now() - t;
    const failed = parallel.filter((r) => r.status !== 200);
    result.checkinConcurrentDifferentHotels = {
      requests: n,
      failed: failed.length,
      failedSample: failed.slice(0, 2).map((r) => `${r.status} ${JSON.stringify(r.json).slice(0, 160)}`),
      wallMs: Math.round(wall),
      perRequest: stats(parallel.map((r) => r.ms)),
      throughputPerSec: +((n / wall) * 1000).toFixed(1),
      sequentialEquivalentMs: Math.round(n * pct(seqMs, 50)),
    };
  } finally {
    server.kill('SIGTERM');
  }

  console.log(JSON.stringify(result, null, 2));
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error('❌', err?.message || err);
  process.exit(1);
});
