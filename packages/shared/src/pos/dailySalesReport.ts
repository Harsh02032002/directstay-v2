// POS -> Daily Sales Report: one day's restaurant / room-service sales, built from the POS orders the hotel
// already has. Read-only: nothing here changes an order. Amounts are the ones stored on each order.
import type { PosOrderRecord } from '../types/hub';

const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

const istParts = (d: Date) => {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value || '';
  return { day: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
};

/** True when the text carries its own time zone ("...Z" or "+05:30"), as QR-menu orders and payments do. */
const hasZone = (s: string) => /T\d{2}:\d{2}.*(Z|[+-]\d{2}:?\d{2})$/.test(s);

/**
 * India date (YYYY-MM-DD) of a POS order. Terminal orders store India local time ("2026-12-26 14:05");
 * QR-menu orders store UTC ("2026-12-25T20:10:00.000Z" = 26 Dec 01:40 in India).
 */
export function posOrderIstDay(dateTime?: string): string {
  const s = String(dateTime || '').trim();
  if (!s) return '';
  if (hasZone(s)) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return istParts(d).day;
  }
  return s.match(/^(\d{4}-\d{2}-\d{2})/)?.[1] || '';
}

/** India time (HH:MM) of a POS order, '' when unknown. */
export function posOrderIstTime(dateTime?: string): string {
  const s = String(dateTime || '').trim();
  if (hasZone(s)) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return istParts(d).time;
  }
  return s.match(/[ T](\d{2}:\d{2})/)?.[1] || '';
}

export const isQrMenuOrder = (o: Partial<PosOrderRecord> & { updatedBy?: string }): boolean =>
  o.updatedBy === 'Digital QR Menu' || String(o.orderNumber || '').startsWith('QR-');

export interface PosDailySalesRow {
  label: string;
  count: number;
  amount: number;
}

export interface PosDailySalesOrderRow {
  orderNumber: string;
  time: string;
  orderType: string;
  place: string;
  customer: string;
  amount: number;
  paid: number;
  due: number;
  payment: string;
  qr: boolean;
}

/** Report tabs: every bill, or one kind of order. "Dine In" covers table orders. */
export type PosDailySalesOrderType = 'Dine In' | 'Takeaway' | 'Room Service' | 'Delivery';

export interface PosDailySalesReport {
  day: string;
  /** Set when the report is for one order type only. */
  orderType?: PosDailySalesOrderType;
  orderCount: number;
  itemQty: number;
  subtotal: number;
  discount: number;
  packaging: number;
  tax: number;
  cgst: number;
  sgst: number;
  netSales: number;
  averageBill: number;
  /** Money received for the day's orders, by mode (Cash, UPI, Card, ...). */
  payments: PosDailySalesRow[];
  collected: number;
  /** Orders charged to a guest's room bill (settled at check-out). */
  roomFolio: PosDailySalesRow;
  /** Still to be collected. */
  due: PosDailySalesRow;
  orderTypes: PosDailySalesRow[];
  qrOrders: PosDailySalesRow;
  categories: (PosDailySalesRow & { qty: number })[];
  items: (PosDailySalesRow & { qty: number; category: string })[];
  waiters: PosDailySalesRow[];
  cancelled: PosDailySalesRow & { refunded: number };
  heldCount: number;
  orders: PosDailySalesOrderRow[];
}

const addRow = (map: Map<string, PosDailySalesRow>, label: string, amount: number, count = 1) => {
  const row = map.get(label) || { label, count: 0, amount: 0 };
  row.count += count;
  row.amount = r2(row.amount + amount);
  map.set(label, row);
};

const byAmount = <T extends { amount: number; label: string }>(a: T, b: T) => b.amount - a.amount || a.label.localeCompare(b.label);

/**
 * Builds the Daily Sales Report for one India date. Counts the same orders as the POS "Sales" figure:
 * everything that is not held and not cancelled. Cancelled orders are listed separately.
 */
export function buildPosDailySalesReport(input: {
  orders: PosOrderRecord[];
  day: string;
  menuItems?: { id: string; category?: string }[];
  /** Only this kind of order (the report's Table / Takeaway / Room Service tabs). */
  orderType?: PosDailySalesOrderType;
}): PosDailySalesReport {
  const { day, orderType } = input;
  const dayOrders = (input.orders || []).filter(
    (o) => posOrderIstDay(o.dateTime) === day && (!orderType || o.orderType === orderType)
  );
  const active = dayOrders.filter((o) => !o.isHeld && o.kotStatus !== 'Cancelled');
  const cancelledOrders = dayOrders.filter((o) => o.kotStatus === 'Cancelled');
  const categoryOf = new Map((input.menuItems || []).map((m) => [m.id, m.category || '']));

  const payments = new Map<string, PosDailySalesRow>();
  const types = new Map<string, PosDailySalesRow>();
  const waiters = new Map<string, PosDailySalesRow>();
  const categories = new Map<string, PosDailySalesRow & { qty: number }>();
  const items = new Map<string, PosDailySalesRow & { qty: number; category: string }>();
  const roomFolio: PosDailySalesRow = { label: 'Charged to room bill', count: 0, amount: 0 };
  const due: PosDailySalesRow = { label: 'Still to collect', count: 0, amount: 0 };
  const qrOrders: PosDailySalesRow = { label: 'QR menu orders', count: 0, amount: 0 };
  const orders: PosDailySalesOrderRow[] = [];
  let itemQty = 0;

  for (const o of active) {
    const total = Number(o.grandTotal) || 0;
    addRow(types, o.orderType || 'Other', total);
    if (o.waiterName) addRow(waiters, String(o.waiterName).trim(), total);
    const qr = isQrMenuOrder(o as any);
    if (qr) {
      qrOrders.count += 1;
      qrOrders.amount = r2(qrOrders.amount + total);
    }

    for (const it of o.items || []) {
      const qty = Number(it.qty) || 0;
      const amount = Number(it.total) || 0;
      const category = it.category || categoryOf.get(it.itemId) || 'Other';
      itemQty += qty;
      const c = categories.get(category) || { label: category, count: 0, amount: 0, qty: 0 };
      c.count += 1;
      c.qty += qty;
      c.amount = r2(c.amount + amount);
      categories.set(category, c);
      const name = String(it.name || 'Item').trim();
      const i = items.get(name) || { label: name, count: 0, amount: 0, qty: 0, category };
      i.count += 1;
      i.qty += qty;
      i.amount = r2(i.amount + amount);
      items.set(name, i);
    }

    // Payment, the same way the F&B Sales Summary counts it.
    let paid = 0;
    let orderDue = 0;
    let payment: string;
    if (o.paymentStatus === 'Unpaid (Room Folio)' || o.paymentMethod === 'Room Charge') {
      roomFolio.count += 1;
      roomFolio.amount = r2(roomFolio.amount + total);
      payment = o.roomNumber ? `Room ${o.roomNumber} bill` : 'Room bill';
    } else if (Array.isArray(o.payments) && o.payments.length > 0) {
      const modes: string[] = [];
      for (const p of o.payments) {
        const amt = Number(p.amount) || 0;
        if (!amt) continue;
        addRow(payments, p.method || 'Cash', amt);
        paid = r2(paid + amt);
        if (!modes.includes(p.method || 'Cash')) modes.push(p.method || 'Cash');
      }
      if (o.paymentStatus !== 'Paid') orderDue = Math.max(0, r2(o.balanceDue ?? total - paid));
      payment = modes.join(' + ') || 'Unpaid';
    } else if (o.paymentStatus === 'Paid') {
      const mode = o.paymentMethod || 'Cash';
      addRow(payments, mode, total);
      paid = total;
      payment = mode;
    } else {
      orderDue = Math.max(0, r2(o.balanceDue ?? total));
      payment = 'Unpaid';
    }
    if (orderDue > 0.5) {
      due.count += 1;
      due.amount = r2(due.amount + orderDue);
    } else {
      orderDue = 0;
    }

    orders.push({
      orderNumber: String(o.orderNumber || ''),
      time: posOrderIstTime(o.dateTime),
      orderType: o.orderType || '',
      place: o.tableNumber ? `Table ${o.tableNumber}` : o.roomNumber ? `Room ${o.roomNumber}` : '',
      customer: String(o.customerName || '').trim(),
      amount: r2(total),
      paid,
      due: orderDue,
      payment,
      qr,
    });
  }

  const sum = (f: (o: PosOrderRecord) => number) => r2(active.reduce((s, o) => s + (Number(f(o)) || 0), 0));
  const tax = sum((o) => o.taxAmount);
  const cgst = r2(tax / 2);
  const netSales = sum((o) => o.grandTotal);
  const paymentRows = [...payments.values()].sort(byAmount);

  return {
    day,
    ...(orderType ? { orderType } : {}),
    orderCount: active.length,
    itemQty,
    subtotal: sum((o) => o.subtotal),
    discount: sum((o) => o.discount),
    packaging: sum((o) => o.packagingCharge || 0),
    tax,
    cgst,
    sgst: r2(tax - cgst),
    netSales,
    averageBill: active.length ? r2(netSales / active.length) : 0,
    payments: paymentRows,
    collected: r2(paymentRows.reduce((s, p) => s + p.amount, 0)),
    roomFolio,
    due,
    orderTypes: [...types.values()].sort(byAmount),
    qrOrders,
    categories: [...categories.values()].sort(byAmount),
    items: [...items.values()].sort(byAmount),
    waiters: [...waiters.values()].sort(byAmount),
    cancelled: {
      label: 'Cancelled / voided',
      count: cancelledOrders.length,
      amount: r2(cancelledOrders.reduce((s, o) => s + (Number(o.grandTotal) || 0), 0)),
      refunded: r2(cancelledOrders.reduce((s, o) => s + (Number(o.refundAmount) || 0), 0)),
    },
    heldCount: dayOrders.filter((o) => o.isHeld && o.kotStatus !== 'Cancelled').length,
    orders: orders.sort((a, b) => a.time.localeCompare(b.time) || a.orderNumber.localeCompare(b.orderNumber)),
  };
}

/** Bills of each order type on one day (not held, not cancelled), for the report's tab counts. */
export function countPosOrdersByType(orders: PosOrderRecord[], day: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const o of orders || []) {
    if (posOrderIstDay(o.dateTime) !== day || o.isHeld || o.kotStatus === 'Cancelled') continue;
    out[o.orderType || 'Other'] = (out[o.orderType || 'Other'] || 0) + 1;
  }
  return out;
}

/** Name shown for an order type in the report ("Dine In" is shown as table orders). */
export const posOrderTypeLabel = (t?: string): string =>
  t === 'Dine In' ? 'Table / Dine-in' : t || 'All orders';

const esc = (v: unknown) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

const inr = (n: number) =>
  `₹${(Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const formatReportDay = (day: string): string => {
  const [y, m, d] = String(day || '').split('-').map(Number);
  if (!y || !m || !d) return day;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${String(d).padStart(2, '0')} ${months[m - 1]} ${y}`;
};

/** Printable report: `thermal` = 80mm receipt roll, otherwise an A4 page. */
export function renderPosDailySalesReportHtml(
  report: PosDailySalesReport,
  opts: { hotelName?: string; printedBy?: string; printedAt?: string; thermal?: boolean }
): string {
  const thermal = Boolean(opts.thermal);
  const line = (label: string, value: string, strong = false) =>
    `<div class="ln${strong ? ' b' : ''}"><span>${esc(label)}</span><span>${esc(value)}</span></div>`;
  const section = (title: string, body: string) => (body ? `<div class="sec"><div class="h">${esc(title)}</div>${body}</div>` : '');
  const rows = (list: PosDailySalesRow[]) => list.map((r) => line(`${r.label} (${r.count})`, inr(r.amount))).join('');

  const itemTable = report.items.length
    ? `<table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Amount</th></tr></thead><tbody>${report.items
        .map((i) => `<tr><td>${esc(i.label)}</td><td class="r">${i.qty}</td><td class="r">${inr(i.amount)}</td></tr>`)
        .join('')}</tbody></table>`
    : '<div class="muted">No items sold.</div>';

  const orderTable =
    !thermal && report.orders.length
      ? `<table><thead><tr><th>Order</th><th>Time</th><th>Type</th><th>Table / Room</th><th>Payment</th><th class="r">Amount</th><th class="r">Due</th></tr></thead><tbody>${report.orders
          .map(
            (o) =>
              `<tr><td>${esc(o.orderNumber)}</td><td>${esc(o.time)}</td><td>${esc(o.orderType)}${o.qr ? ' (QR)' : ''}</td><td>${esc(o.place)}</td><td>${esc(o.payment)}</td><td class="r">${inr(o.amount)}</td><td class="r">${o.due ? inr(o.due) : '-'}</td></tr>`
          )
          .join('')}</tbody></table>`
      : '';

  const css = thermal
    ? `@page{margin:2mm}body{width:72mm;margin:0 auto;font:11px/1.35 Arial,Helvetica,sans-serif;color:#000}
       h1{font-size:14px;text-align:center;margin:0}.sub{text-align:center;font-size:11px}
       .sec{border-top:1px dashed #000;margin-top:6px;padding-top:4px}.h{font-weight:700;text-transform:uppercase;font-size:10.5px;margin-bottom:2px}
       .ln{display:flex;justify-content:space-between;gap:6px}.b{font-weight:800;font-size:12.5px}
       table{width:100%;border-collapse:collapse;font-size:10.5px}th{text-align:left;border-bottom:1px solid #000}.r{text-align:right}
       .muted{color:#444}.foot{text-align:center;margin-top:8px;font-size:10px}`
    : `@page{size:A4 portrait;margin:12mm}body{font:12px/1.45 Arial,Helvetica,sans-serif;color:#111;margin:0}
       h1{font-size:20px;margin:0}.sub{color:#555;margin-bottom:10px}
       .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px 18px}
       .sec{border:1px solid #ddd;border-radius:6px;padding:8px 10px;margin-top:10px;break-inside:avoid}
       .h{font-weight:700;text-transform:uppercase;font-size:11px;color:#7a5c12;margin-bottom:4px}
       .ln{display:flex;justify-content:space-between;gap:10px;padding:1px 0}.b{font-weight:800;font-size:14px}
       table{width:100%;border-collapse:collapse;font-size:11.5px}th{text-align:left;background:#f4efe4;padding:4px}td{padding:3px 4px;border-bottom:1px solid #eee}
       .r{text-align:right}.muted{color:#666}.foot{margin-top:14px;color:#666;font-size:10.5px}`;

  const summary = [
    line('Bills', String(report.orderCount)),
    line('Items sold (qty)', String(report.itemQty)),
    line('Sub total', inr(report.subtotal)),
    report.discount ? line('Discount', `- ${inr(report.discount)}`) : '',
    report.packaging ? line('Packaging', inr(report.packaging)) : '',
    line('CGST', inr(report.cgst)),
    line('SGST', inr(report.sgst)),
    line('NET SALES', inr(report.netSales), true),
    line('Average bill', inr(report.averageBill)),
  ].join('');

  const collection = [
    rows(report.payments),
    line('Total received', inr(report.collected), true),
    report.roomFolio.count ? line(`${report.roomFolio.label} (${report.roomFolio.count})`, inr(report.roomFolio.amount)) : '',
    report.due.count ? line(`${report.due.label} (${report.due.count})`, inr(report.due.amount)) : '',
  ].join('');

  const extra = [
    report.qrOrders.count ? line(`QR menu orders (${report.qrOrders.count})`, inr(report.qrOrders.amount)) : '',
    line(`Cancelled / voided (${report.cancelled.count})`, inr(report.cancelled.amount)),
    report.cancelled.refunded ? line('Refunded', inr(report.cancelled.refunded)) : '',
    report.heldCount ? line('Held (not billed yet)', String(report.heldCount)) : '',
  ].join('');

  const top = thermal
    ? `${section('Summary', summary)}${section('Payment received', collection)}${section('Order type', rows(report.orderTypes))}`
    : `<div class="grid">${section('Summary', summary)}${section('Payment received', collection)}${section('Order type', rows(report.orderTypes))}${section('Category', rows(report.categories))}</div>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>POS Daily Sales ${esc(report.day)}${report.orderType ? ` ${esc(report.orderType)}` : ''}</title><style>${css}</style></head><body>
<h1>${esc(opts.hotelName || 'Restaurant')}</h1>
<div class="sub">POS Daily Sales Report${report.orderType ? ` · ${esc(posOrderTypeLabel(report.orderType))} only` : ''} · ${esc(formatReportDay(report.day))}</div>
${top}
${thermal ? section('Category', rows(report.categories)) : ''}
${section('Item-wise sales', itemTable)}
${report.waiters.length ? section('Waiter / staff', rows(report.waiters)) : ''}
${section('Other', extra)}
${orderTable ? section(`Bills (${report.orders.length})`, orderTable) : ''}
<div class="foot">Printed ${esc(opts.printedAt || '')}${opts.printedBy ? ` by ${esc(opts.printedBy)}` : ''} · DirectStay POS</div>
</body></html>`;
}
