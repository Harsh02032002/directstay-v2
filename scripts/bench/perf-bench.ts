/**
 * DirectStay V2 performance + concurrency benchmark (local throw-away MySQL only, never production).
 *
 *   npx tsx scripts/bench/perf-bench.ts --mysql "mysql://root:pw@127.0.0.1:3306/directstay_perf_test" \
 *       [--hotels 120] [--history 150] [--port 3011] [--server apps/api/dist/server.cjs] [--out perf.json]
 *
 * Seeds hotels / rooms / history, starts its own server on that database, then measures: login, reads, sequential and
 * 10 / 50 / 100 concurrent check-ins and payments in different hotels, a mixed 50-user load, duplicate payment
 * requests, two receptionists taking the same room, and a /api/db/sync round. Ends with the server's own internal
 * timings (write-lock queue wait / hold, MySQL transaction, COMMIT, moved records) from GET /api/v2/system/metrics.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import { execSync, spawn, type ChildProcess } from 'node:child_process';
import { createMySqlPool, mysqlDatabaseName } from '../../apps/api/src/db/mysql/pool';
import { writeMySqlStorageMarker } from '../../apps/api/src/db/mysql/mysqlStateStore';
import { writeInitialMySqlState } from '../../apps/api/src/db/mysql/migrateFromMongo';
import { seedState } from '../../tests/fixtures/seedState.mjs';

const arg = (name: string, def?: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : def;
};
const URL_ = arg('--mysql', process.env.MYSQL_BENCH_URL || '')!;
const HOTELS = Number(arg('--hotels', '120'));
const HISTORY = Number(arg('--history', '150'));
const PORT = Number(arg('--port', '3011'));
const SERVER = arg('--server', 'apps/api/dist/server.cjs')!;
const OUT = arg('--out');
const PASS = 'BenchPass!2026';
const BASE = `http://127.0.0.1:${PORT}`;
const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

function guard() {
  const name = mysqlDatabaseName(URL_);
  const host = new URL(URL_).hostname;
  if (!/bench|test/i.test(name) || !['127.0.0.1', 'localhost', '::1'].includes(host)) {
    throw new Error(`Refusing "${name}" on "${host}": use a local database whose name contains "bench" or "test".`);
  }
}

function generate() {
  const data: any = seedState();
  const today = new Date();
  data.bookings ||= [];
  data.checkins ||= [];
  for (let h = 0; h < HOTELS; h++) {
    const hid = `hotel-bench-${h}`;
    data.hotels.push({ id: hid, name: `Bench Hotel ${h}`, city: 'Jaipur', username: `bench_admin_${h}`, password: sha256(PASS), status: 'Approved', subscriptionPlan: 'Yearly', subscriptionStatus: 'Active', subscriptionStartDate: '2026-01-01', subscriptionEndDate: '2099-12-31', isGstEnabled: true, defaultGstRate: 12, foodGstRate: 5 });
    for (let r = 0; r < 40; r++) {
      const num = String(100 + r);
      data.rooms.push({ id: `${hid}-R${r}`, hotelId: hid, number: num, roomNumber: num, category: 'Deluxe', roomType: 'Deluxe', rate: 3000, price: 3000, status: 'Available', cleaningStatus: 'Clean', floor: '1' });
    }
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
const stats = (xs: number[]) => ({ n: xs.length, p50: pct(xs, 50), p95: pct(xs, 95), p99: pct(xs, 99), max: xs.length ? Math.round(Math.max(...xs)) : 0 });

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
  const child = spawn(process.execPath, [SERVER, '--prod'], {
    env: { ...process.env, STATE_STORAGE: 'mysql', MYSQL_URL: URL_, MONGODB_URI: '', DIRECTSTAY_MODE: '', PORT: String(PORT), LOG_LEVEL: 'warn', RATE_LIMIT_AUTH_PER_15MIN: '10000', RATE_LIMIT_API_PER_MIN: '100000', RATE_LIMIT_PUBLIC_PER_MIN: '100000' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const log = fs.createWriteStream(`${OUT || 'perf'}.server.log`);
  child.stdout?.on('data', (c) => log.write(c));
  child.stderr?.on('data', (c) => log.write(c));
  return child;
}

async function waitReady(timeoutMs: number) {
  const t = Date.now();
  while (Date.now() - t < timeoutMs) {
    try {
      if ((await fetch(`${BASE}/api/ready`)).ok) return Date.now() - t;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('server did not become ready');
}

const TODAY = ymd(new Date(Date.now() + 5.5 * 3600_000));
const TOMORROW = ymd(addDays(new Date(Date.now() + 5.5 * 3600_000), 1));
function checkinBody(hid: string, id: string, room: string) {
  const guest = { guestName: `Bench Walk-in ${id}`, mobile: `97${crypto.randomInt(10_000_000, 99_999_999)}` };
  return {
    hotelId: hid,
    idempotencyKey: `idem-${id}`,
    gstMode: 'gst_extra',
    checkin: { id, ...guest, roomNumber: room, roomRate: 3000, checkInDate: TODAY, checkOutDate: TOMORROW, advanceAmount: 1000, paymentMethod: 'UPI' },
    booking: { id, ...guest, roomNumber: room, roomType: 'Deluxe', checkInDate: TODAY, checkOutDate: TOMORROW, nights: 1, advanceAmount: 1000, paymentMethod: 'UPI' },
  };
}
const paymentBody = (hid: string, stayId: string, payId: string, amount: number) => ({
  hotelId: hid,
  bookingId: stayId,
  checkinId: stayId,
  idempotencyKey: `idem-${payId}`,
  entries: [{ id: payId, amount, method: 'UPI', date: TODAY, reference: `UTR-${payId}` }],
});

async function burst(label: string, n: number, make: (i: number) => Promise<{ status: number; ms: number; json: any }>) {
  const t = performance.now();
  const rs = await Promise.all(Array.from({ length: n }, (_, i) => make(i)));
  const wall = performance.now() - t;
  const failed = rs.filter((r) => r.status !== 200);
  return { label, requests: n, failed: failed.length, failedSample: failed.slice(0, 2).map((r) => `${r.status} ${JSON.stringify(r.json).slice(0, 140)}`), wallMs: Math.round(wall), perRequest: stats(rs.map((r) => r.ms)), throughputPerSec: +((n / wall) * 1000).toFixed(1) };
}

async function main() {
  guard();
  if (HOTELS < 103) throw new Error('--hotels must be at least 103 (100 concurrent hotels + extras)');
  const pool = createMySqlPool(URL_, { connectionLimit: 4 });
  const data = generate();
  let t = performance.now();
  await writeInitialMySqlState(pool, data, { updatedAt: new Date().toISOString(), guardRevision: 1 });
  await writeMySqlStorageMarker(pool, { benchmark: true, at: new Date().toISOString() });
  const result: any = { config: { hotels: HOTELS, history: HISTORY, server: SERVER }, records: { bookings: data.bookings.length, checkins: data.checkins.length, invoices: data.invoices.length, rooms: data.rooms.length }, stateMB: +(JSON.stringify(data).length / 1e6).toFixed(1), seedMs: Math.round(performance.now() - t) };
  console.log('seeded', JSON.stringify(result.records), `${result.stateMB} MB`);
  if (process.argv.includes('--seed-only')) {
    await pool.end();
    return;
  }
  // Optional step between seeding and starting the server, e.g. a schema migration to measure.
  if (process.env.BENCH_AFTER_SEED) {
    t = performance.now();
    execSync(process.env.BENCH_AFTER_SEED, { stdio: 'inherit' });
    result.afterSeedMs = Math.round(performance.now() - t);
  }

  const server = startServer();
  try {
    result.startupToReadyMs = await waitReady(180_000);
    t = performance.now();
    await http('GET', '/api/db/revision');
    result.firstStateLoadMs = Math.round(performance.now() - t);

    const sa = await http('POST', '/api/auth/login', {}, { username: 'superadmin', password: process.env.TEST_SUPERADMIN_PASSWORD || 'admin123', role: 'SuperAdmin', recordAuditLog: false });
    const saTok = sa.json?.sessionToken || sa.json?.token;
    const saH = { 'x-session-token': saTok, Authorization: `Bearer ${saTok}` };

    const sessions: Array<Record<string, string>> = [];
    const loginMs: number[] = [];
    for (let h = 0; h < HOTELS; h++) {
      let r = await http('POST', '/api/auth/login', {}, { username: `bench_admin_${h}`, password: PASS, role: 'Admin', hotelId: `hotel-bench-${h}`, recordAuditLog: false });
      if (r.status === 429) {
        // the login route allows 60 logins per minute per IP
        await new Promise((res) => setTimeout(res, 61_000));
        r = await http('POST', '/api/auth/login', {}, { username: `bench_admin_${h}`, password: PASS, role: 'Admin', hotelId: `hotel-bench-${h}`, recordAuditLog: false });
      }
      if (r.status !== 200) throw new Error(`login ${h} failed: ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
      loginMs.push(r.ms);
      const tok = r.json.sessionToken || r.json.token;
      sessions.push({ 'x-session-token': tok, Authorization: `Bearer ${tok}`, 'x-hotel-id': `hotel-bench-${h}` });
    }
    result.loginSequential = stats(loginMs.filter((ms) => ms < 30_000));

    const reads: Record<string, string> = { state: '/api/db/state', bookings: '/api/bookings', hubSummary: '/api/finance/hub-summary?hotelId=HID', guests: '/api/v2/guests?limit=50' };
    result.readsSequential = {};
    for (const [label, p] of Object.entries(reads)) {
      const ms: number[] = [];
      let bytes = 0;
      for (let i = 0; i < 30; i++) {
        const h = i % HOTELS;
        const r = await http('GET', p.replace('HID', `hotel-bench-${h}`), sessions[h]);
        if (r.status !== 200) throw new Error(`${label} ${r.status}`);
        ms.push(r.ms);
        bytes = r.bytes;
      }
      result.readsSequential[label] = { ...stats(ms), responseKB: Math.round(bytes / 1024) };
    }

    const seq: number[] = [];
    for (let i = 0; i < 20; i++) {
      const r = await http('POST', '/api/billing/stays/checkin', sessions[0], checkinBody('hotel-bench-0', `SEQ-${Date.now()}-${i}`, String(110 + i)));
      if (r.status !== 200) throw new Error(`seq check-in ${r.status} ${JSON.stringify(r.json).slice(0, 200)}`);
      seq.push(r.ms);
    }
    result.checkinSequentialOneHotel = stats(seq);

    const stays: Record<number, string[]> = {};
    result.concurrent = [];
    for (const [li, level] of [10, 50, 100].entries()) {
      const room = String(131 + li);
      stays[level] = [];
      result.concurrent.push(
        await burst(`check-in x${level} (different hotels)`, level, (i) => {
          const id = `PAR${level}-${Date.now()}-${i}`;
          stays[level].push(`${i + 1}|${id}`);
          return http('POST', '/api/billing/stays/checkin', sessions[i + 1], checkinBody(`hotel-bench-${i + 1}`, id, room));
        })
      );
    }
    const stayOf = (level: number, i: number) => stays[level].find((s) => s.startsWith(`${i + 1}|`))!.split('|')[1];
    for (const level of [10, 50, 100]) {
      result.concurrent.push(
        await burst(`payment x${level} (different hotels)`, level, (i) => http('POST', '/api/payments/record', sessions[i + 1], paymentBody(`hotel-bench-${i + 1}`, stayOf(100, i), `PAY${level}-${Date.now()}-${i}`, 100)))
      );
    }
    result.concurrent.push(
      await burst('mixed x50 users (state + bookings + payment)', 50, async (i) => {
        const h = i + 1;
        const a = await http('GET', '/api/db/state', sessions[h]);
        const b = await http('GET', '/api/bookings', sessions[h]);
        const c = await http('POST', '/api/payments/record', sessions[h], paymentBody(`hotel-bench-${h}`, stayOf(100, i), `MIX-${Date.now()}-${i}`, 50));
        return { status: [a, b, c].every((r) => r.status === 200) ? 200 : Math.max(a.status, b.status, c.status), ms: a.ms + b.ms + c.ms, json: c.json };
      })
    );
    result.concurrent.push(await burst('state load x100 (different hotels)', 100, (i) => http('GET', '/api/db/state', sessions[i + 1])));
    await new Promise((res) => setTimeout(res, 61_000)); // login limit window (60 per minute per IP)
    result.concurrent.push(await burst('login x50', 50, (i) => http('POST', '/api/auth/login', {}, { username: `bench_admin_${i + 1}`, password: PASS, role: 'Admin', hotelId: `hotel-bench-${i + 1}`, recordAuditLog: false })));

    // Correctness under concurrency
    const dupStay = stayOf(100, 5);
    const dupPayId = `DUP-${Date.now()}`;
    const dup = await Promise.all(Array.from({ length: 5 }, () => http('POST', '/api/payments/record', sessions[6], paymentBody('hotel-bench-6', dupStay, dupPayId, 77))));
    const st6 = await http('GET', '/api/db/state', sessions[6]);
    const ci6 = (st6.json?.data?.checkins || []).find((c: any) => c.id === dupStay);
    const ledgerCount = (ci6?.payments || []).filter((p: any) => String(p.id) === dupPayId).length;
    result.duplicatePayment = { statuses: dup.map((r) => r.status), ledgerEntriesWithThatId: ledgerCount, ok: ledgerCount === 1 };

    const sameRoom = await Promise.all([0, 1].map((k) => http('POST', '/api/billing/stays/checkin', sessions[HOTELS - 1], checkinBody(`hotel-bench-${HOTELS - 1}`, `SAME-${Date.now()}-${k}`, '139'))));
    result.sameRoomTwoReceptionists = { statuses: sameRoom.map((r) => r.status), ok: sameRoom.filter((r) => r.status === 200).length === 1 };

    const crossHotel = await http('POST', '/api/payments/record', sessions[7], paymentBody('hotel-bench-8', stayOf(100, 7), `X-${Date.now()}`, 10));
    result.crossHotelPaymentBlocked = { status: crossHotel.status, ok: crossHotel.status === 403 };

    // Sync round: two hotels save their unchanged bookings one after the other (moved records show in the metrics)
    const before = await http('GET', '/api/v2/system/metrics', saH);
    const movesBefore = before.json?.data?.internals?.['mysql.persist.moves']?.count ?? 0;
    const syncMs: number[] = [];
    const syncStatus: number[] = [];
    for (const h of [101, 102, 101]) {
      const s = await http('GET', '/api/db/state', sessions[h]);
      const r = await http('POST', '/api/db/sync', sessions[h], { data: { bookings: s.json?.data?.bookings, checkins: s.json?.data?.checkins, _stateRevision: s.json?.data?._stateRevision } });
      syncMs.push(r.ms);
      syncStatus.push(r.status);
    }
    const after = await http('GET', '/api/v2/system/metrics', saH);
    result.syncRound = { statuses: syncStatus, ms: syncMs.map(Math.round), movesSamplesAdded: (after.json?.data?.internals?.['mysql.persist.moves']?.count ?? 0) - movesBefore, movesMax: after.json?.data?.internals?.['mysql.persist.moves']?.maxMs };
    result.serverInternals = after.json?.data?.internals || null;
    result.serverCounters = after.json?.data?.counters || null;
    result.serverRoutes = Object.fromEntries(Object.entries(after.json?.data?.requests || {}).filter(([k]) => /checkin|payments\/record|db\/state|db\/sync|auth\/login|bookings/.test(k)).slice(0, 12));
  } finally {
    server.kill('SIGTERM');
    await pool.end().catch(() => undefined);
  }
  const text = JSON.stringify(result, null, 2);
  if (OUT) fs.writeFileSync(OUT, text);
  console.log(text);
}

main().catch((err) => {
  console.error('❌', err?.stack || err);
  process.exit(1);
});
