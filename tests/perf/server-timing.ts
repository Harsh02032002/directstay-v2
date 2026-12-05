/**
 * Profile the three write endpoints with MySQL statement summaries and loopback HTTP timing.
 * Use an idle, seeded server and an unused fixture room. Pass a synthetic JPEG.
 *   npx tsx tests/perf/server-timing.ts http://127.0.0.1:3398 synthetic.jpg
 */
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { request } from 'node:http';
import { createConnection, type RowDataPacket } from 'mysql2/promise';

const origin = new URL(process.argv[2]);
const mysqlUrl = new URL(process.env.MYSQL_TEST_URL || '');
const schema = mysqlUrl.pathname.slice(1);
if (origin.protocol !== 'http:' || origin.hostname !== '127.0.0.1' || origin.href !== origin.origin + '/' ||
    mysqlUrl.protocol !== 'mysql:' || mysqlUrl.hostname !== '127.0.0.1' || !/(?:test|ci|bench|local)/i.test(schema)) {
  throw new Error('Use a loopback API server and a disposable loopback MYSQL_TEST_URL');
}
const hotelId = 'hotel-ci-admin';

function post(path: string, data: object, token?: string) {
  const body = Buffer.from(JSON.stringify(data));
  return new Promise<{ body: Record<string, any>; headersAfterWriteMs: number; requestBytes: number }>((resolve, reject) => {
    let requestWrittenAt = 0;
    const req = request(new URL(path, origin), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': body.length,
        'x-hotel-id': hotelId,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    }, (res) => {
      const headersAfterWriteMs = performance.now() - requestWrittenAt;
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => {
        try {
          const json = JSON.parse(Buffer.concat(chunks).toString());
          if ((res.statusCode || 0) < 200 || (res.statusCode || 0) >= 300 || !json.success) {
            throw new Error(`${path} returned ${res.statusCode}: ${json.error || json.message || ''}`);
          }
          resolve({ body: json, headersAfterWriteMs, requestBytes: body.length });
        } catch (error) {
          reject(error);
        }
      });
    });
    req.on('finish', () => { requestWrittenAt = performance.now(); });
    req.setTimeout(30_000, () => req.destroy(new Error(`${path} timed out`)));
    req.on('error', reject);
    req.end(body);
  });
}

interface Digest extends RowDataPacket {
  digest: string;
  statement: string;
  executions: number;
  picoseconds: number;
}

async function main() {
  const db = await createConnection(mysqlUrl.href);
  try {
    async function digestSnapshot() {
      const [rows] = await db.execute<Digest[]>(`
        SELECT DIGEST AS digest, DIGEST_TEXT AS statement, COUNT_STAR AS executions, SUM_TIMER_WAIT AS picoseconds
        FROM performance_schema.events_statements_summary_by_digest
        WHERE SCHEMA_NAME = ? AND DIGEST IS NOT NULL
      `, [schema]);
      return new Map(rows.map((row) => [row.digest, row]));
    }

    const login = await post('/api/auth/login', {
      hotelId,
      username: 'Harsh',
      password: process.env.TEST_HOTEL_ADMIN_PASSWORD || '123456',
      role: 'Admin',
      recordAuditLog: false,
    });
    const token = login.body.sessionToken || login.body.token;
    if (!token) throw new Error('Seeded login did not issue a session');
    const stateResponse = await fetch(new URL('/api/db/state', origin), {
      redirect: 'error',
      headers: { Authorization: `Bearer ${token}`, 'x-hotel-id': hotelId },
    });
    const { data: state } = await stateResponse.json();
    if (state?.hotels?.[0]?.name !== 'CI Test Hotel') throw new Error('Expected the seeded CI fixture hotel');

    async function profile(path: string, body: object) {
      const before = await digestSnapshot();
      const result = await post(path, body, token);
      const after = await digestSnapshot();
      const sql = [...after.values()].flatMap((row) => {
        const old = before.get(row.digest);
        const count = Number(row.executions) - Number(old?.executions || 0);
        if (count <= 0) return [];
        const ms = (Number(row.picoseconds) - Number(old?.picoseconds || 0)) / 1e9;
        return [{ count, ms, statement: row.statement }];
      }).sort((a, b) => b.ms - a.ms);
      console.log(JSON.stringify({
        path, requestBytes: result.requestBytes, headersAfterWriteMs: result.headersAfterWriteMs,
        mysqlStatementMs: sql.reduce((sum, row) => sum + row.ms, 0), sql,
      }));
      return result.body;
    }

    const id = randomUUID();
    const jpeg = readFileSync(process.argv[3]);
    const jpegDataUri = (data: Buffer) => 'data:image/jpeg;base64,' + data.toString('base64');
    const photo = jpegDataUri(jpeg);
    const guest = { id: 'custom-perf-' + id, name: 'Synthetic Profile Timing', mobile: '9876500002' };
    await profile('/api/custom-guests', { hotelId, guests: [{ ...guest, idProofFileData: photo }] });

    const roomNumber = process.env.PERF_ROOM || '102';
    const stay = {
      id, guestName: guest.name, mobile: guest.mobile, roomNumber, roomType: 'Deluxe', roomRate: 3000,
      nights: 1, checkInDate: '2098-01-02', checkOutDate: '2098-01-03', advanceAmount: 0,
    };
    const checkIn = await profile('/api/billing/stays/checkin', {
      hotelId, idempotencyKey: 'perf-' + id, gstMode: 'non_gst', booking: stay,
      checkin: { ...stay, idProofFileData: jpegDataUri(Buffer.concat([jpeg, Buffer.of(0)])) },
    });
    const updatedRooms = new Map((checkIn.rooms || []).map((room: { id: string }) => [room.id, room]));
    await profile('/api/db/sync', {
      data: { _stateRevision: checkIn.stateRevision, rooms: state.rooms.map((room: { id: string }) =>
        room.id === `room-ci-${roomNumber}`
          ? { ...room, ...(updatedRooms.get(room.id) as object), housekeepingNotes: 'Performance fixture ' + id }
          : room) },
    });
  } finally {
    await db.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
