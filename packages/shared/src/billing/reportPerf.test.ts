/**
 * Speed-ups in report helpers must not change results: cached Intl formatters, remembered IST days and the
 * food-invoice prefilter used by the finance hub.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMoney, r2 } from './billCalculator';
import { normalizePaymentDateYmd } from './canonicalPayments';
import { getIstDateParts, IST_TIMEZONE } from '../dates/reportingDates';
import { getSettledFoodInvoiceSummaryForStay } from './undoCheckoutLifecycle';
import { isActiveInvoice, isSeparateFoodOnlyInvoiceRecord } from './stayBilling';

test('formatMoney equals toLocaleString en-IN with 2 decimals', () => {
  for (const n of [0, -0, 1, 1.005, 2.675, 999.999, 12345678.9, -4500.25, 1e15, NaN, Infinity, -Infinity, 0.1 + 0.2]) {
    assert.equal(formatMoney(n), r2(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), String(n));
  }
});

test('getIstDateParts and normalizePaymentDateYmd give the same answers on first and repeated calls', () => {
  // The function as it was: a new formatter on every call
  const fresh = (d: Date) => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: IST_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    }).formatToParts(d);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';
    let h24 = parseInt(get('hour'), 10);
    if (Number.isNaN(h24) || h24 >= 24) h24 = 0;
    return { ymd: `${get('year')}-${get('month')}-${get('day')}`, hour: String(h24).padStart(2, '0'), minute: get('minute') };
  };
  for (let i = 0; i < 200; i++) {
    const d = new Date(Date.UTC(1940 + (i % 90), i % 12, 1 + (i % 28), (i * 7) % 24, (i * 13) % 60));
    const p = getIstDateParts(d);
    assert.deepEqual({ ymd: p.ymd, hour: p.hour, minute: p.minute }, fresh(d), d.toISOString());
  }
  const inputs = [
    '2026-04-05T20:00:00.000Z', '2026-04-05T18:29:59.999Z', '2026-04-05T18:30:00Z', '2026-04-05T10:00:00+05:30',
    '2026-04-05T23:30:00-02:00', 'April 5, 2026 23:45', 'Sun Apr 05 2026 23:45:00 GMT+0000', '2026-11-017', '05/04/2026',
    '2026-04-05 10:00', 'garbage', '', '2026-04-05',
  ];
  const first = inputs.map((s) => normalizePaymentDateYmd(s));
  const second = inputs.map((s) => normalizePaymentDateYmd(s));
  assert.deepEqual(second, first);
  assert.equal(first[0], '2026-04-06');
  assert.equal(first[1], '2026-04-05');
  assert.equal(first[2], '2026-04-06');
  assert.equal(first[3], '2026-04-05');
  assert.equal(first[4], getIstDateParts(new Date('2026-04-05T23:30:00-02:00')).ymd);
  assert.equal(first[5], getIstDateParts(new Date('April 5, 2026 23:45')).ymd);
});

test('food summary from prefiltered invoices equals the summary from all invoices', () => {
  const invoices: any[] = [];
  for (let i = 0; i < 300; i++) {
    const food = i % 3 === 0;
    invoices.push({
      id: i % 50 === 0 ? `FOLIO-${i}` : `INV-${i}`,
      invoiceNumber: food ? `INV/${i}/2026-27-F` : `INV/${i}/2026-27`,
      bookingId: `BK-${i % 40}`,
      checkInId: i % 7 === 0 ? `CI-${i % 40}` : undefined,
      bookingNo: i % 11 === 0 ? `#BN-${i % 40}` : undefined,
      roomCharges: food ? 0 : 1000,
      foodCharges: food ? 100 + i : 0,
      finalAmount: 118 + i,
      paidAmount: i % 4 === 0 ? 50 : undefined,
      isPaid: i % 5 === 0,
      invoiceStatus: i % 13 === 0 ? 'Superseded' : i % 17 === 0 ? 'Cancelled' : 'Finalized',
      isCreditNote: i % 19 === 0,
      ledgerLines: [{ type: 'charge', orderNo: `POS-${i}`, description: `Order #POS-${i + 1000}` }],
      paymentHistory: [{ id: `PAY-${i}` }],
    });
  }
  invoices.splice(10, 0, null);
  const candidates = invoices.filter(
    (inv) => inv && !String(inv.id || '').startsWith('FOLIO-') && isActiveInvoice(inv) && isSeparateFoodOnlyInvoiceRecord(inv)
  );
  for (let b = 0; b < 45; b++) {
    for (const ids of [[`BK-${b}`], [`BK-${b}`, `#BN-${b}`, `CI-${b}`], [`CI-${b}`], [], [undefined, null, '']]) {
      assert.deepEqual(getSettledFoodInvoiceSummaryForStay(candidates, ids), getSettledFoodInvoiceSummaryForStay(invoices, ids), `${b} ${ids}`);
    }
  }
});
