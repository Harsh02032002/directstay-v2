import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const hotelId = 'hotel-ci-admin';
const username = process.env.TEST_HOTEL_ADMIN_USER || 'Harsh';
const password = process.env.TEST_HOTEL_ADMIN_PASSWORD || '123456';
const runId = randomUUID();
const stay = {
  id: runId, guestName: 'Storage Parity Guest', mobile: '9000000010',
  roomNumber: '101', roomType: 'Deluxe', roomRate: 3000, nights: 1,
  checkInDate: '2026-12-01', checkOutDate: '2026-12-02', advanceAmount: 0,
};

function shape(value: unknown): unknown {
  if (value === null) return 'null';
  if (Array.isArray(value)) return [...new Set(value.map((item) => JSON.stringify(shape(item))))].sort();
  if (typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b))
      .map(([key, item]) => [key, shape(item)]));
  }
  return typeof value;
}

async function run(origin: URL) {
  let token = '';
  const responses = new Map<string, unknown>();
  async function call(label: string, route: string, body?: Record<string, unknown>) {
    const res = await fetch(new URL(route, origin), {
      method: body ? 'POST' : 'GET',
      redirect: 'error',
      headers: {
        'content-type': 'application/json', 'x-hotel-id': hotelId,
        ...(token ? { authorization: 'Bearer ' + token, 'x-session-token': token } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
    const json = await res.json();
    assert.equal(res.status, 200, origin.origin + ' ' + label + ': ' + String(json.error || json.message || ''));
    assert.notEqual(json.success, false, origin.origin + ' ' + label);
    responses.set(label, { status: res.status, shape: shape(json) });
    return json;
  }
  const login = await call('login', '/api/auth/login', { hotelId, username, password, role: 'Admin', portalMode: 'admin', recordAuditLog: false });
  token = login.sessionToken || login.token;
  assert.ok(token, 'Missing hotel admin session');
  const hotelQuery = '?hotelId=' + hotelId;
  await call('dashboard state', '/api/db/state' + hotelQuery);
  await call('check-in', '/api/billing/stays/checkin', {
    hotelId, idempotencyKey: 'ci-' + runId, gstMode: 'non_gst', checkin: stay, booking: stay,
  });
  await call('bookings list', '/api/bookings' + hotelQuery + '&tab=all&date=' + stay.checkInDate);
  await call('payment', '/api/payments/record', {
    hotelId, bookingId: runId, checkinId: runId, idempotencyKey: 'pay-' + runId,
    entries: [{ id: 'receipt-' + runId, amount: 1000, method: 'Cash', date: stay.checkInDate }],
  });
  await call('POS order', '/api/pos/orders', {
    hotelId, idempotencyKey: 'pos-' + runId, applyGst: false,
    order: {
      id: 'order-' + runId, orderType: 'Takeaway', paymentMethod: 'Cash',
      items: [{ itemId: 'parity-menu-item', itemName: 'Test tea', quantity: 1, unitPrice: 50 }],
    },
  });
  const checkout = await call('checkout', '/api/billing/checkout/finalize', {
    hotelId, bookingId: runId, checkinId: runId, idempotencyKey: 'co-' + runId,
    checkOutDate: stay.checkOutDate, gstMode: 'non_gst', exemptionReason: 'Test stay',
    additionalPayments: [{ id: 'balance-' + runId, amount: 2000, method: 'Cash', date: stay.checkOutDate }],
  });
  assert.ok(checkout.invoice?.id, 'Checkout must create an invoice');
  await call('mobile invoice generation', '/api/invoices/generate', {
    hotelId, bookingId: runId, generationMethod: 'automatic', triggerContext: 'checkout', isFinalInvoiceRequest: true,
  });
  await call('invoice conditions', '/api/invoices/conditions' + hotelQuery);
  await call('finance hub', '/api/finance/hub-summary' + hotelQuery + '&date=' + stay.checkOutDate);
  await call('daily collection report', '/api/reports/daily-collection' + hotelQuery + '&date=' + stay.checkOutDate);
  await call('guests', '/api/custom-guests' + hotelQuery);
  await call('audit logs', '/api/audit-logs' + hotelQuery);
  return responses;
}

async function main() {
  const args = process.argv.slice(2);
  assert.equal(args.length, 2, 'Pass fresh, identically seeded document and MySQL loopback server origins');
  const origins = args.map((arg) => {
    const url = new URL(arg);
    assert.ok(url.protocol === 'http:' && url.hostname === '127.0.0.1' && url.port && url.href === url.origin + '/',
      'Use a plain HTTP loopback origin with an explicit port');
    return url;
  });
  assert.notEqual(origins[0].origin, origins[1].origin);
  const [document, mysql] = await Promise.all(origins.map(run));
  for (const [name, expected] of document) {
    assert.deepEqual(mysql.get(name), expected, name + ' differs between MongoDB document and MySQL');
    console.log('PASS ' + name);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
