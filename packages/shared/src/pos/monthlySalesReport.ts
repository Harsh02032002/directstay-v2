// POS -> Monthly Sales & GST: one month's restaurant / room-service sales, day by day, with a GST summary in the
// shape the accountant needs for GSTR-1 / GSTR-3B (rate-wise taxable value, CGST, SGST, B2B bills with the guest's
// GSTIN, B2C total, bills without GST). Read-only: built from the POS orders the hotel already has, with the same
// rules as the Daily Sales Report (not held, not cancelled; India dates). Amounts are the ones stored on each order.
import type { PosOrderRecord } from '../types/hub';
import { buildPosDailySalesReport, posOrderIstDay } from './dailySalesReport';

const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

/** SAC code of restaurant / room-service food (supply of food or drink as a service). */
export const POS_FOOD_SAC = '996331';

export interface PosMonthDayRow {
  day: string;
  bills: number;
  taxable: number;
  tax: number;
  netSales: number;
  collected: number;
  roomBill: number;
  due: number;
  cancelled: number;
}

export interface PosGstRateRow {
  /** GST % (0 for bills without GST). */
  rate: number;
  bills: number;
  taxable: number;
  cgst: number;
  sgst: number;
  tax: number;
  total: number;
}

export interface PosGstB2bRow {
  day: string;
  orderNumber: string;
  gstin: string;
  company: string;
  customer: string;
  rate: number;
  taxable: number;
  cgst: number;
  sgst: number;
  total: number;
}

export interface PosMonthlySalesReport {
  /** YYYY-MM */
  month: string;
  firstDay: string;
  lastDay: string;
  bills: number;
  subtotal: number;
  discount: number;
  packaging: number;
  taxable: number;
  tax: number;
  cgst: number;
  sgst: number;
  netSales: number;
  collected: number;
  roomBill: number;
  due: number;
  averageBill: number;
  cancelledBills: number;
  cancelledAmount: number;
  payments: { label: string; count: number; amount: number }[];
  orderTypes: { label: string; count: number; amount: number }[];
  days: PosMonthDayRow[];
  /** GST bills, one row per GST rate. */
  gstRates: PosGstRateRow[];
  /** Bills to a registered business (guest GSTIN on the bill): listed one by one for GSTR-1 B2B. */
  b2b: PosGstB2bRow[];
  /** GST bills without a guest GSTIN (GSTR-1 B2C), one row per rate. */
  b2c: PosGstRateRow[];
  /** Bills made without GST. */
  withoutGst: { bills: number; total: number };
}

const GSTIN_RE = /^[0-9]{2}[A-Z0-9]{10}[0-9A-Z]{3}$/;

/** Days of a month as YYYY-MM-DD, up to `upTo` (inclusive) when given. */
export function daysOfMonth(month: string, upTo?: string): string[] {
  const [y, m] = month.split('-').map((v) => Number(v));
  if (!y || !m) return [];
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const out: string[] = [];
  for (let d = 1; d <= count; d += 1) {
    const day = `${month}-${String(d).padStart(2, '0')}`;
    if (upTo && day > upTo) break;
    out.push(day);
  }
  return out;
}

/** YYYY-MM of the month before / after. */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map((v) => Number(v));
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function formatReportMonth(month: string): string {
  const [y, m] = month.split('-').map((v) => Number(v));
  if (!y || !m) return month;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

const addRate = (map: Map<number, PosGstRateRow>, rate: number, taxable: number, tax: number, total: number) => {
  const row = map.get(rate) || { rate, bills: 0, taxable: 0, cgst: 0, sgst: 0, tax: 0, total: 0 };
  const cgst = r2(tax / 2);
  row.bills += 1;
  row.taxable = r2(row.taxable + taxable);
  row.cgst = r2(row.cgst + cgst);
  row.sgst = r2(row.sgst + (r2(tax) - cgst));
  row.tax = r2(row.tax + tax);
  row.total = r2(row.total + total);
  map.set(rate, row);
};

/** GST rate of a bill: the stored rate, else worked out from the stored tax (rounded to a GST slab). */
function billRate(o: PosOrderRecord, taxable: number, tax: number): number {
  const stored = Number(o.gstRate);
  if (Number.isFinite(stored) && stored > 0) return stored;
  if (!(taxable > 0) || !(tax > 0)) return 0;
  const raw = (tax / taxable) * 100;
  const slabs = [5, 12, 18, 28];
  return slabs.reduce((best, s) => (Math.abs(s - raw) < Math.abs(best - raw) ? s : best), slabs[0]);
}

/**
 * Builds the Monthly Sales & GST report for `month` (YYYY-MM, India dates). `upTo` (YYYY-MM-DD) stops the day list
 * at today for the running month.
 */
export function buildPosMonthlySalesReport(input: {
  orders: PosOrderRecord[];
  month: string;
  upTo?: string;
}): PosMonthlySalesReport {
  const { month } = input;
  const monthOrders = (input.orders || []).filter((o) => posOrderIstDay(o.dateTime).startsWith(`${month}-`));
  const days = daysOfMonth(month, input.upTo);
  const dayRows: PosMonthDayRow[] = [];
  const payments = new Map<string, { label: string; count: number; amount: number }>();
  const types = new Map<string, { label: string; count: number; amount: number }>();
  const t = { bills: 0, subtotal: 0, discount: 0, packaging: 0, tax: 0, netSales: 0, collected: 0, roomBill: 0, due: 0 };
  let cancelledBills = 0;
  let cancelledAmount = 0;

  for (const day of days) {
    const d = buildPosDailySalesReport({ orders: monthOrders, day });
    const taxable = r2(d.netSales - d.tax);
    dayRows.push({
      day,
      bills: d.orderCount,
      taxable,
      tax: d.tax,
      netSales: d.netSales,
      collected: d.collected,
      roomBill: d.roomFolio.amount,
      due: d.due.amount,
      cancelled: d.cancelled.count,
    });
    t.bills += d.orderCount;
    t.subtotal = r2(t.subtotal + d.subtotal);
    t.discount = r2(t.discount + d.discount);
    t.packaging = r2(t.packaging + d.packaging);
    t.tax = r2(t.tax + d.tax);
    t.netSales = r2(t.netSales + d.netSales);
    t.collected = r2(t.collected + d.collected);
    t.roomBill = r2(t.roomBill + d.roomFolio.amount);
    t.due = r2(t.due + d.due.amount);
    cancelledBills += d.cancelled.count;
    cancelledAmount = r2(cancelledAmount + d.cancelled.amount);
    for (const p of d.payments) {
      const row = payments.get(p.label) || { label: p.label, count: 0, amount: 0 };
      row.count += p.count;
      row.amount = r2(row.amount + p.amount);
      payments.set(p.label, row);
    }
    for (const p of d.orderTypes) {
      const row = types.get(p.label) || { label: p.label, count: 0, amount: 0 };
      row.count += p.count;
      row.amount = r2(row.amount + p.amount);
      types.set(p.label, row);
    }
  }

  // GST summary over the same bills the day rows count.
  const dayset = new Set(days);
  const active = monthOrders.filter((o) => !o.isHeld && o.kotStatus !== 'Cancelled' && dayset.has(posOrderIstDay(o.dateTime)));
  const rates = new Map<number, PosGstRateRow>();
  const b2cRates = new Map<number, PosGstRateRow>();
  const b2b: PosGstB2bRow[] = [];
  const withoutGst = { bills: 0, total: 0 };
  for (const o of active) {
    const total = r2(Number(o.grandTotal) || 0);
    const tax = r2(Number(o.taxAmount) || 0);
    const taxable = r2(total - tax);
    if (o.isWithoutGst || !(tax > 0)) {
      withoutGst.bills += 1;
      withoutGst.total = r2(withoutGst.total + total);
      continue;
    }
    const rate = billRate(o, taxable, tax);
    addRate(rates, rate, taxable, tax, total);
    const gstin = String(o.customerGstin || '').trim().toUpperCase();
    if (GSTIN_RE.test(gstin)) {
      const cgst = r2(tax / 2);
      b2b.push({
        day: posOrderIstDay(o.dateTime),
        orderNumber: String(o.orderNumber || o.id || ''),
        gstin,
        company: String(o.companyName || '').trim(),
        customer: String(o.customerName || '').trim(),
        rate,
        taxable,
        cgst,
        sgst: r2(tax - cgst),
        total,
      });
    } else {
      addRate(b2cRates, rate, taxable, tax, total);
    }
  }
  const byRate = (a: PosGstRateRow, b: PosGstRateRow) => a.rate - b.rate;
  const cgst = r2(t.tax / 2);

  return {
    month,
    firstDay: days[0] || `${month}-01`,
    lastDay: days[days.length - 1] || `${month}-01`,
    bills: t.bills,
    subtotal: t.subtotal,
    discount: t.discount,
    packaging: t.packaging,
    taxable: r2(t.netSales - t.tax),
    tax: t.tax,
    cgst,
    sgst: r2(t.tax - cgst),
    netSales: t.netSales,
    collected: t.collected,
    roomBill: t.roomBill,
    due: t.due,
    averageBill: t.bills ? r2(t.netSales / t.bills) : 0,
    cancelledBills,
    cancelledAmount,
    payments: [...payments.values()].sort((a, b) => b.amount - a.amount),
    orderTypes: [...types.values()].sort((a, b) => b.amount - a.amount),
    days: dayRows,
    gstRates: [...rates.values()].sort(byRate),
    b2b: b2b.sort((a, b) => a.day.localeCompare(b.day) || a.orderNumber.localeCompare(b.orderNumber)),
    b2c: [...b2cRates.values()].sort(byRate),
    withoutGst,
  };
}

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
const money = (n: number) => (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dmy = (day: string) => {
  const [y, m, d] = day.split('-');
  return d && m && y ? `${d}-${m}-${y}` : day;
};

/** A4 print of the monthly report with the GST summary. */
export function renderPosMonthlySalesReportHtml(
  report: PosMonthlySalesReport,
  opts: { hotelName?: string; gstin?: string; printedBy?: string; printedAt?: string }
): string {
  const rateRows = (rows: PosGstRateRow[]) =>
    rows
      .map(
        (r) =>
          `<tr><td>${r.rate}%</td><td class="n">${r.bills}</td><td class="n">${money(r.taxable)}</td><td class="n">${money(
            r.cgst
          )}</td><td class="n">${money(r.sgst)}</td><td class="n">${money(r.tax)}</td><td class="n">${money(r.total)}</td></tr>`
      )
      .join('');
  const rateHead =
    '<tr><th>GST rate</th><th class="n">Bills</th><th class="n">Taxable value</th><th class="n">CGST</th><th class="n">SGST</th><th class="n">Total GST</th><th class="n">Bill total</th></tr>';
  const activeDays = report.days.filter((d) => d.bills || d.cancelled);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>POS Monthly Sales ${esc(report.month)}</title>
<style>
@page{size:A4;margin:12mm}
body{font-family:Arial,Helvetica,sans-serif;color:#111;font-size:11px;margin:0}
h1{font-size:17px;margin:0}h2{font-size:12.5px;margin:16px 0 6px;border-bottom:1.5px solid #111;padding-bottom:3px}
.sub{color:#444;margin-top:2px}
table{width:100%;border-collapse:collapse}th,td{border:1px solid #bbb;padding:4px 6px;text-align:left}
th{background:#f2f2f2;font-weight:700}.n{text-align:right;white-space:nowrap}
.kp{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.kp div{border:1px solid #bbb;padding:6px 8px;min-width:120px}
.kp b{display:block;font-size:13px;margin-top:2px}tfoot td{font-weight:700;background:#fafafa}
.note{color:#555;font-size:10px;margin-top:6px}
</style></head><body>
<h1>${esc(opts.hotelName || 'Restaurant')} — POS Monthly Sales &amp; GST</h1>
<div class="sub">${esc(formatReportMonth(report.month))} (${dmy(report.firstDay)} to ${dmy(report.lastDay)})${
    opts.gstin ? ` · GSTIN ${esc(opts.gstin)}` : ''
  } · SAC ${POS_FOOD_SAC}</div>
<div class="kp">
<div>Bills<b>${report.bills}</b></div><div>Net sales<b>₹${money(report.netSales)}</b></div>
<div>Taxable value<b>₹${money(report.taxable)}</b></div><div>GST<b>₹${money(report.tax)}</b></div>
<div>Collected<b>₹${money(report.collected)}</b></div><div>On room bills<b>₹${money(report.roomBill)}</b></div>
<div>To collect<b>₹${money(report.due)}</b></div><div>Cancelled<b>${report.cancelledBills} · ₹${money(report.cancelledAmount)}</b></div>
</div>
<h2>GST summary (for GSTR-1 / GSTR-3B)</h2>
<table><thead>${rateHead}</thead><tbody>${rateRows(report.gstRates) || '<tr><td colspan="7">No GST bills this month.</td></tr>'}</tbody>
<tfoot><tr><td>Total</td><td class="n">${report.gstRates.reduce((s, r) => s + r.bills, 0)}</td><td class="n">${money(
    report.gstRates.reduce((s, r) => s + r.taxable, 0)
  )}</td><td class="n">${money(report.cgst)}</td><td class="n">${money(report.sgst)}</td><td class="n">${money(report.tax)}</td><td class="n">${money(
    report.gstRates.reduce((s, r) => s + r.total, 0)
  )}</td></tr></tfoot></table>
<div class="note">Bills without GST: ${report.withoutGst.bills} · ₹${money(report.withoutGst.total)}. CGST and SGST are half each (intra-state).</div>
<h2>B2C (bills without guest GSTIN)</h2>
<table><thead>${rateHead}</thead><tbody>${rateRows(report.b2c) || '<tr><td colspan="7">None.</td></tr>'}</tbody></table>
<h2>B2B (bills with guest GSTIN)</h2>
<table><thead><tr><th>Date</th><th>Bill no.</th><th>GSTIN</th><th>Party</th><th class="n">Rate</th><th class="n">Taxable</th><th class="n">CGST</th><th class="n">SGST</th><th class="n">Total</th></tr></thead><tbody>${
    report.b2b
      .map(
        (b) =>
          `<tr><td>${dmy(b.day)}</td><td>${esc(b.orderNumber)}</td><td>${esc(b.gstin)}</td><td>${esc(b.company || b.customer)}</td><td class="n">${b.rate}%</td><td class="n">${money(
            b.taxable
          )}</td><td class="n">${money(b.cgst)}</td><td class="n">${money(b.sgst)}</td><td class="n">${money(b.total)}</td></tr>`
      )
      .join('') || '<tr><td colspan="9">None.</td></tr>'
  }</tbody></table>
<h2>Payments received</h2>
<table><thead><tr><th>Mode</th><th class="n">Count</th><th class="n">Amount</th></tr></thead><tbody>${
    report.payments.map((p) => `<tr><td>${esc(p.label)}</td><td class="n">${p.count}</td><td class="n">${money(p.amount)}</td></tr>`).join('') ||
    '<tr><td colspan="3">None.</td></tr>'
  }</tbody></table>
<h2>Day by day</h2>
<table><thead><tr><th>Date</th><th class="n">Bills</th><th class="n">Taxable</th><th class="n">GST</th><th class="n">Net sales</th><th class="n">Collected</th><th class="n">Room bill</th><th class="n">To collect</th></tr></thead><tbody>${
    activeDays
      .map(
        (d) =>
          `<tr><td>${dmy(d.day)}</td><td class="n">${d.bills}</td><td class="n">${money(d.taxable)}</td><td class="n">${money(d.tax)}</td><td class="n">${money(
            d.netSales
          )}</td><td class="n">${money(d.collected)}</td><td class="n">${money(d.roomBill)}</td><td class="n">${money(d.due)}</td></tr>`
      )
      .join('') || '<tr><td colspan="8">No bills this month.</td></tr>'
  }</tbody><tfoot><tr><td>Total</td><td class="n">${report.bills}</td><td class="n">${money(report.taxable)}</td><td class="n">${money(
    report.tax
  )}</td><td class="n">${money(report.netSales)}</td><td class="n">${money(report.collected)}</td><td class="n">${money(report.roomBill)}</td><td class="n">${money(
    report.due
  )}</td></tr></tfoot></table>
<div class="note">Printed ${esc(opts.printedAt || '')}${opts.printedBy ? ` by ${esc(opts.printedBy)}` : ''}. Amounts are as stored on each bill; please check with your accountant before filing.</div>
</body></html>`;
}
