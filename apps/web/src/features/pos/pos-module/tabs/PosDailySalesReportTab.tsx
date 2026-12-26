// POS -> Daily Sales Report: one day's food & beverage sales (India date), with print (80mm / A4) and Excel.
import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Download, Printer, Receipt, Search } from 'lucide-react';
import {
  buildPosDailySalesReport,
  countPosOrdersByType,
  formatReportDay,
  posOrderTypeLabel,
  renderPosDailySalesReportHtml,
  type PosDailySalesOrderRow,
  type PosDailySalesOrderType,
  type PosDailySalesRow,
} from '@directstay/shared/pos/dailySalesReport';
import { addDaysIst, getTodayIst } from '@directstay/shared/dates/reportingDates';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import { exportToCsv, formatCurrency } from '../../../../shared/lib/formatters';
import { usePosModule } from '../context';

const card = 'bg-white rounded-2xl border border-slate-200/80 shadow-sm';

const RowList: React.FC<{ rows: PosDailySalesRow[]; empty: string }> = ({ rows, empty }) =>
  rows.length ? (
    <div className="divide-y divide-slate-100">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-3 py-1.5 text-xs">
          <span className="text-slate-700 truncate">
            {r.label} <span className="text-slate-400">({r.count})</span>
          </span>
          <span className="font-mono font-bold text-slate-900 whitespace-nowrap">{formatCurrency(r.amount)}</span>
        </div>
      ))}
    </div>
  ) : (
    <p className="text-xs text-slate-400 py-2">{empty}</p>
  );

export const PosDailySalesReportTab: React.FC = () => {
  const { activeSubTab, orders, menuItems, hotelName, loggedInUser, posCapabilities } = usePosModule();
  const today = getTodayIst();
  const [day, setDay] = useState(today);
  const [typeTab, setTypeTab] = useState<PosDailySalesOrderType | ''>('');
  const [billSearch, setBillSearch] = useState('');
  const [openBill, setOpenBill] = useState<string | null>(null);

  const report = useMemo(
    () =>
      buildPosDailySalesReport({
        orders: orders || [],
        day,
        menuItems: menuItems || [],
        orderType: typeTab || undefined,
      }),
    [orders, menuItems, day, typeTab]
  );
  const typeCounts = useMemo(() => countPosOrdersByType(orders || [], day), [orders, day]);
  const restaurantOn = posCapabilities?.inHouseRestaurantAvailable !== false;
  const typeTabs: { id: PosDailySalesOrderType | ''; label: string; count: number }[] = [
    { id: '', label: 'All Orders', count: Object.values(typeCounts).reduce((s, n) => s + n, 0) },
    ...(restaurantOn || typeCounts['Dine In']
      ? [{ id: 'Dine In' as const, label: 'Table / Dine-in', count: typeCounts['Dine In'] || 0 }]
      : []),
    ...(restaurantOn || typeCounts['Takeaway']
      ? [{ id: 'Takeaway' as const, label: 'Takeaway', count: typeCounts['Takeaway'] || 0 }]
      : []),
    { id: 'Room Service', label: 'Room Service', count: typeCounts['Room Service'] || 0 },
    ...(typeCounts['Delivery'] ? [{ id: 'Delivery' as const, label: 'Delivery', count: typeCounts['Delivery'] }] : []),
  ];

  const shownBills = useMemo(() => {
    const q = billSearch.trim().toLowerCase();
    if (!q) return report.orders;
    return report.orders.filter((o) =>
      [o.orderNumber, o.customer, o.phone, o.place, o.waiter, o.payment, ...o.items.map((i) => i.name)]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [report.orders, billSearch]);
  const billTotals = useMemo(() => {
    const t = { subtotal: 0, discount: 0, tax: 0, amount: 0, cash: 0, online: 0, roomBill: 0, due: 0 };
    for (const o of shownBills) for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] = Math.round((t[k] + o[k]) * 100) / 100;
    return t;
  }, [shownBills]);

  if (activeSubTab !== 'daily_sales') return null;

  const itemsLine = (o: PosDailySalesOrderRow) =>
    o.items.map((it) => `${it.name}${it.detail ? ` (${it.detail})` : ''} x${it.qty} @ ${it.rate}`).join('; ');

  const downloadBillsExcel = () => {
    const rows: Record<string, string | number>[] = shownBills.map((o, i) => ({
      '#': i + 1,
      Date: o.day,
      Time: o.time,
      'Bill No.': o.orderNumber,
      'Order type': posOrderTypeLabel(o.orderType) + (o.qr ? ' (QR)' : ''),
      'Table / Room': o.place,
      Customer: o.customer,
      Phone: o.phone,
      Waiter: o.waiter,
      Pax: o.pax || '',
      Items: itemsLine(o),
      'Item qty': o.itemQty,
      'Sub total (Rs)': o.subtotal,
      'Discount (Rs)': o.discount,
      'Discount reason': o.discountReason,
      'Packaging (Rs)': o.packaging || '',
      'GST %': o.gstRate ?? '',
      'GST (Rs)': o.tax,
      'Total (Rs)': o.amount,
      'Cash (Rs)': o.cash,
      'Online / UPI / Card (Rs)': o.online,
      'Room bill (Rs)': o.roomBill,
      'Due (Rs)': o.due,
      'Payment mode': o.payment,
      'Payment reference': o.paymentLines
        .filter((p) => p.reference)
        .map((p) => `${p.method} ${p.reference}`)
        .join('; '),
      'Payment status': o.paymentStatus,
      'Bill category': o.billCategory,
      'Customer GSTIN': o.gstin,
      Company: o.company,
      'KOT status': o.kotStatus,
      Notes: o.notes,
    }));
    if (rows.length) {
      rows.push({
        '#': '',
        Date: '',
        Time: '',
        'Bill No.': `TOTAL (${shownBills.length} bills)`,
        'Sub total (Rs)': billTotals.subtotal,
        'Discount (Rs)': billTotals.discount,
        'GST (Rs)': billTotals.tax,
        'Total (Rs)': billTotals.amount,
        'Cash (Rs)': billTotals.cash,
        'Online / UPI / Card (Rs)': billTotals.online,
        'Room bill (Rs)': billTotals.roomBill,
        'Due (Rs)': billTotals.due,
      });
    }
    exportToCsv(
      `POS-Bills-${report.day}${report.orderType ? `-${report.orderType.replace(/\s+/g, '-')}` : ''}.csv`,
      rows
    );
  };

  const print = (thermal: boolean) => {
    const printedAt = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
    const html = renderPosDailySalesReportHtml(report, { hotelName, printedBy: loggedInUser, printedAt, thermal });
    openPrintWindow(html, true, thermal ? { widthMm: 80, marginMm: 2 } : undefined);
  };

  const downloadExcel = () => {
    const rows: Record<string, string | number>[] = [];
    const push = (section: string, label: string, count: number | string, amount: number | string) =>
      rows.push({ Section: section, Particulars: label, 'Count / Qty': count, 'Amount (Rs)': amount });
    push('Summary', 'Bills', report.orderCount, '');
    push('Summary', 'Items sold', report.itemQty, '');
    push('Summary', 'Sub total', '', report.subtotal);
    push('Summary', 'Discount', '', report.discount);
    if (report.packaging) push('Summary', 'Packaging', '', report.packaging);
    push('Summary', 'CGST', '', report.cgst);
    push('Summary', 'SGST', '', report.sgst);
    push('Summary', 'Net sales', '', report.netSales);
    push('Summary', 'Average bill', '', report.averageBill);
    report.payments.forEach((p) => push('Payment received', p.label, p.count, p.amount));
    push('Payment received', 'Total received', '', report.collected);
    push('Payment received', report.roomFolio.label, report.roomFolio.count, report.roomFolio.amount);
    push('Payment received', report.due.label, report.due.count, report.due.amount);
    report.orderTypes.forEach((t) => push('Order type', t.label, t.count, t.amount));
    if (report.qrOrders.count) push('Order type', 'of which QR menu', report.qrOrders.count, report.qrOrders.amount);
    report.categories.forEach((c) => push('Category', c.label, c.qty, c.amount));
    report.items.forEach((i) => push('Item', i.label, i.qty, i.amount));
    report.waiters.forEach((w) => push('Waiter / staff', w.label, w.count, w.amount));
    push('Other', 'Cancelled / voided', report.cancelled.count, report.cancelled.amount);
    if (report.cancelled.refunded) push('Other', 'Refunded', '', report.cancelled.refunded);
    report.orders.forEach((o) =>
      push(
        'Bill',
        `${o.orderNumber} ${o.time} ${o.orderType}${o.qr ? ' (QR)' : ''} ${o.place} - ${o.payment}${o.due ? ` (due ${o.due})` : ''}`,
        1,
        o.amount
      )
    );
    exportToCsv(
      `POS-Daily-Sales-${report.day}${report.orderType ? `-${report.orderType.replace(/\s+/g, '-')}` : ''}.csv`,
      rows
    );
  };

  const kpis: { label: string; value: string; sub: string; tone: string }[] = [
    { label: 'Net Sales', value: formatCurrency(report.netSales), sub: `${report.orderCount} bills`, tone: 'text-emerald-700' },
    { label: 'Received', value: formatCurrency(report.collected), sub: report.payments.map((p) => p.label).join(', ') || 'No payments', tone: 'text-slate-900' },
    { label: 'Room Bill', value: formatCurrency(report.roomFolio.amount), sub: `${report.roomFolio.count} orders to room`, tone: 'text-blue-700' },
    { label: 'Still to Collect', value: formatCurrency(report.due.amount), sub: `${report.due.count} bills`, tone: 'text-rose-600' },
    { label: 'GST', value: formatCurrency(report.tax), sub: `CGST ${formatCurrency(report.cgst)} + SGST ${formatCurrency(report.sgst)}`, tone: 'text-slate-900' },
    { label: 'Discount', value: formatCurrency(report.discount), sub: `Avg bill ${formatCurrency(report.averageBill)}`, tone: 'text-amber-700' },
  ];

  const btn =
    'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition whitespace-nowrap';

  return (
    <div className="space-y-4" aria-label="POS daily sales report">
      <div className={`${card} p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3`}>
        <div>
          <h2 className="text-base font-serif font-extrabold text-slate-900 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-amber-600" /> Daily Sales Report
          </h2>
          <p className="text-xs text-slate-500">
            {formatReportDay(report.day)}
            {day === today ? ' (today)' : ''} ·{' '}
            {report.orderType
              ? `${posOrderTypeLabel(report.orderType)} bills only`
              : 'all POS bills of the day: dine-in, takeaway, room service and QR menu'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={`${btn} bg-white border-slate-200 hover:bg-slate-50 text-slate-700`} onClick={() => setDay(addDaysIst(day, -1))} aria-label="Previous day">
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs">
            <CalendarDays className="w-3.5 h-3.5 text-slate-500" />
            <input
              type="date"
              value={day}
              max={today}
              onChange={(e) => e.target.value && setDay(e.target.value)}
              className="outline-none bg-transparent font-bold text-slate-800"
              aria-label="Report date"
            />
          </label>
          <button
            type="button"
            className={`${btn} bg-white border-slate-200 hover:bg-slate-50 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed`}
            onClick={() => setDay(addDaysIst(day, 1))}
            disabled={day >= today}
            aria-label="Next day"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          {day !== today && (
            <button type="button" className={`${btn} bg-white border-slate-200 hover:bg-slate-50 text-slate-700`} onClick={() => setDay(today)}>
              Today
            </button>
          )}
          <button type="button" className={`${btn} bg-[color:var(--ds-primary,#17120F)] border-transparent text-[#F5D88A] hover:opacity-90`} onClick={() => print(true)}>
            <Printer className="w-3.5 h-3.5" /> Print 80mm
          </button>
          <button type="button" className={`${btn} bg-white border-slate-200 hover:bg-slate-50 text-slate-700`} onClick={() => print(false)}>
            <Printer className="w-3.5 h-3.5" /> Print A4 / PDF
          </button>
          <button type="button" className={`${btn} bg-emerald-50 border-emerald-200 hover:bg-emerald-100 text-emerald-800`} onClick={downloadBillsExcel}>
            <Download className="w-3.5 h-3.5" /> Bills Excel
          </button>
          <button type="button" className={`${btn} bg-white border-emerald-200 hover:bg-emerald-50 text-emerald-800`} onClick={downloadExcel}>
            <Download className="w-3.5 h-3.5" /> Summary Excel
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Order type">
        {typeTabs.map((t) => {
          const active = typeTab === t.id;
          return (
            <button
              key={t.id || 'all'}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTypeTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                active
                  ? 'bg-[color:var(--ds-primary,#17120F)] text-[#F5D88A] border-transparent shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t.label}
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] ${active ? 'bg-white/15 text-[#F5D88A]' : 'bg-slate-100 text-slate-600'}`}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpis.map((k) => (
          <div key={k.label} className={`${card} p-4`}>
            <div className="text-[10px] font-bold uppercase text-slate-400">{k.label}</div>
            <div className={`text-lg font-extrabold mt-1 font-mono ${k.tone}`}>{k.value}</div>
            <div className="text-[10px] text-slate-500 truncate" title={k.sub}>
              {k.sub}
            </div>
          </div>
        ))}
      </div>

      <div className={`${card} p-4`} aria-label="Bills">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <h3 className="text-sm font-extrabold text-slate-900">
            Bills ({shownBills.length}
            {shownBills.length !== report.orders.length ? ` of ${report.orders.length}` : ''})
            <span className="ml-2 text-[11px] font-normal text-slate-500">Tap a bill to see every detail</span>
          </h3>
          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="search"
              value={billSearch}
              onChange={(e) => setBillSearch(e.target.value)}
              placeholder="Search bill no., customer, phone, table, room, item"
              className="outline-none bg-transparent w-full text-slate-800"
              aria-label="Search bills"
            />
          </label>
        </div>
        {shownBills.length ? (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-xs min-w-[1100px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wide text-slate-500 bg-amber-50/70 border-y border-amber-200">
                  <th className="py-2 px-2">#</th>
                  <th className="py-2 px-2">Bill / Time</th>
                  <th className="py-2 px-2">Type · Table / Room</th>
                  <th className="py-2 px-2">Customer</th>
                  <th className="py-2 px-2">Items</th>
                  <th className="py-2 px-2 text-right">Sub total</th>
                  <th className="py-2 px-2 text-right">Disc.</th>
                  <th className="py-2 px-2 text-right">GST</th>
                  <th className="py-2 px-2 text-right">Total</th>
                  <th className="py-2 px-2 text-right">Cash</th>
                  <th className="py-2 px-2 text-right">Online</th>
                  <th className="py-2 px-2 text-right">Room bill</th>
                  <th className="py-2 px-2 text-right">Due</th>
                  <th className="py-2 px-2">Bill</th>
                  <th className="py-2 px-1" aria-label="Details" />
                </tr>
              </thead>
              <tbody>
                {shownBills.map((o, idx) => {
                  const key = o.id || `${o.orderNumber}-${o.time}`;
                  const isOpen = openBill === key;
                  const money = (n: number, cls = '') => (
                    <td className={`py-2 px-2 text-right font-mono whitespace-nowrap ${n ? cls : 'text-slate-300'}`}>{n ? formatCurrency(n) : '-'}</td>
                  );
                  return (
                    <React.Fragment key={key}>
                      <tr
                        className={`border-b border-slate-100 cursor-pointer align-top ${isOpen ? 'bg-amber-50/60' : 'hover:bg-slate-50'}`}
                        onClick={() => setOpenBill(isOpen ? null : key)}
                        aria-expanded={isOpen}
                      >
                        <td className="py-2 px-2 text-slate-400">{idx + 1}</td>
                        <td className="py-2 px-2 whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-900">{o.orderNumber}</div>
                          <div className="text-[11px] text-slate-500 font-mono">{o.time}</div>
                        </td>
                        <td className="py-2 px-2">
                          <div className="text-slate-800">
                            {posOrderTypeLabel(o.orderType)}
                            {o.qr && <span className="ml-1 px-1.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">QR</span>}
                          </div>
                          <div className="text-[11px] text-slate-500">{o.place || '-'}</div>
                        </td>
                        <td className="py-2 px-2">
                          <div className="text-slate-800">{o.customer || '-'}</div>
                          {o.phone && <div className="text-[11px] text-slate-500 font-mono">{o.phone}</div>}
                        </td>
                        <td className="py-2 px-2 max-w-[220px]">
                          <div className="text-slate-700 truncate" title={o.items.map((i) => `${i.name} x${i.qty}`).join(', ')}>
                            {o.items.map((i) => `${i.name} ×${i.qty}`).join(', ') || '-'}
                          </div>
                          <div className="text-[11px] text-slate-400">{o.itemQty} qty</div>
                        </td>
                        {money(o.subtotal, 'text-slate-700')}
                        {money(o.discount, 'text-amber-700')}
                        {money(o.tax, 'text-slate-700')}
                        <td className="py-2 px-2 text-right font-mono font-extrabold text-slate-900 whitespace-nowrap">{formatCurrency(o.amount)}</td>
                        {money(o.cash, 'text-emerald-700')}
                        {money(o.online, 'text-sky-700')}
                        {money(o.roomBill, 'text-blue-700')}
                        {money(o.due, 'text-rose-600 font-bold')}
                        <td className="py-2 px-2 whitespace-nowrap">
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                              o.billCategory === 'With GST' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {o.billCategory}
                          </span>
                        </td>
                        <td className="py-2 px-1 text-slate-400">
                          <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                        </td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-amber-50/40 border-b border-amber-200">
                          <td colSpan={15} className="px-3 py-3">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                              <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-3">
                                <div className="text-[10px] font-bold uppercase text-slate-500 mb-1.5">Items ({o.itemQty} qty)</div>
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="text-left text-slate-500 border-b border-slate-200">
                                      <th className="py-1 pr-2">Item</th>
                                      <th className="py-1 pr-2 text-right">Qty</th>
                                      <th className="py-1 pr-2 text-right">Rate</th>
                                      <th className="py-1 pr-2 text-right">Disc.</th>
                                      <th className="py-1 text-right">Amount</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {o.items.map((it, i) => (
                                      <tr key={i}>
                                        <td className="py-1 pr-2">
                                          <div className="font-semibold text-slate-800">{it.name}</div>
                                          {it.detail && <div className="text-[11px] text-slate-500">{it.detail}</div>}
                                          {it.notes && <div className="text-[11px] text-amber-700">Note: {it.notes}</div>}
                                        </td>
                                        <td className="py-1 pr-2 text-right font-mono">{it.qty}</td>
                                        <td className="py-1 pr-2 text-right font-mono">{formatCurrency(it.rate)}</td>
                                        <td className="py-1 pr-2 text-right font-mono">{it.discount ? formatCurrency(it.discount) : '-'}</td>
                                        <td className="py-1 text-right font-mono font-bold">{formatCurrency(it.amount)}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                                <div className="mt-2 pt-2 border-t border-slate-200 text-xs space-y-0.5 max-w-xs ml-auto">
                                  {[
                                    ['Sub total', formatCurrency(o.subtotal)],
                                    ...(o.discount ? [['Discount', `- ${formatCurrency(o.discount)}`]] : []),
                                    ...(o.packaging ? [['Packaging', formatCurrency(o.packaging)]] : []),
                                    ...(o.tax
                                      ? [
                                          [`CGST${o.gstRate ? ` ${o.gstRate / 2}%` : ''}`, formatCurrency(Math.round((o.tax / 2) * 100) / 100)],
                                          [`SGST${o.gstRate ? ` ${o.gstRate / 2}%` : ''}`, formatCurrency(o.tax - Math.round((o.tax / 2) * 100) / 100)],
                                        ]
                                      : [['GST', 'Without GST']]),
                                  ].map(([l, v]) => (
                                    <div key={l} className="flex justify-between">
                                      <span className="text-slate-500">{l}</span>
                                      <span className="font-mono">{v}</span>
                                    </div>
                                  ))}
                                  <div className="flex justify-between font-extrabold text-sm pt-1">
                                    <span>Total</span>
                                    <span className="font-mono">{formatCurrency(o.amount)}</span>
                                  </div>
                                </div>
                              </div>
                              <div className="space-y-3">
                                <div className="bg-white rounded-xl border border-slate-200 p-3">
                                  <div className="text-[10px] font-bold uppercase text-slate-500 mb-1.5">Payment</div>
                                  {o.paymentLines.length ? (
                                    <div className="space-y-1.5 text-xs">
                                      {o.paymentLines.map((p, i) => (
                                        <div key={i}>
                                          <div className="flex justify-between">
                                            <span className="font-semibold text-slate-800">{p.method}</span>
                                            <span className="font-mono font-bold">{formatCurrency(p.amount)}</span>
                                          </div>
                                          {(p.reference || p.time || p.staff) && (
                                            <div className="text-[11px] text-slate-500">
                                              {[p.reference && `Ref ${p.reference}`, p.time, p.staff && `by ${p.staff}`].filter(Boolean).join(' · ')}
                                            </div>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="text-xs text-slate-600">{o.roomBill ? `Charged to ${o.place || 'room'} bill (paid at check-out)` : 'No payment yet'}</p>
                                  )}
                                  <div className="mt-2 pt-2 border-t border-slate-100 text-xs space-y-0.5">
                                    <div className="flex justify-between">
                                      <span className="text-slate-500">Status</span>
                                      <span className="font-semibold">{o.paymentStatus || '-'}</span>
                                    </div>
                                    {o.due > 0 && (
                                      <div className="flex justify-between text-rose-600 font-bold">
                                        <span>Still to collect</span>
                                        <span className="font-mono">{formatCurrency(o.due)}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                                <div className="bg-white rounded-xl border border-slate-200 p-3 text-xs space-y-0.5">
                                  <div className="text-[10px] font-bold uppercase text-slate-500 mb-1.5">Bill details</div>
                                  {[
                                    ['Date', `${formatReportDay(o.day)} ${o.time}`],
                                    ['Order', `${posOrderTypeLabel(o.orderType)}${o.qr ? ' (QR menu)' : ''}`],
                                    ['Table / Room', o.place],
                                    ['Customer', o.customer],
                                    ['Phone', o.phone],
                                    ['Waiter', o.waiter],
                                    ['Guests (pax)', o.pax ? String(o.pax) : ''],
                                    ['Kitchen (KOT)', o.kotStatus],
                                    ['Bill', o.billCategory],
                                    ['Customer GSTIN', o.gstin],
                                    ['Company', o.company],
                                    ['Discount reason', o.discountReason],
                                    ['Instructions', o.notes],
                                  ]
                                    .filter(([, v]) => v)
                                    .map(([l, v]) => (
                                      <div key={l} className="flex justify-between gap-3">
                                        <span className="text-slate-500 whitespace-nowrap">{l}</span>
                                        <span className="text-slate-800 text-right">{v}</span>
                                      </div>
                                    ))}
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-amber-50/70 border-t-2 border-amber-200 font-extrabold text-slate-900">
                  <td className="py-2 px-2" colSpan={5}>
                    Total ({shownBills.length} bills)
                  </td>
                  <td className="py-2 px-2 text-right font-mono whitespace-nowrap">{formatCurrency(billTotals.subtotal)}</td>
                  <td className="py-2 px-2 text-right font-mono whitespace-nowrap">{formatCurrency(billTotals.discount)}</td>
                  <td className="py-2 px-2 text-right font-mono whitespace-nowrap">{formatCurrency(billTotals.tax)}</td>
                  <td className="py-2 px-2 text-right font-mono whitespace-nowrap">{formatCurrency(billTotals.amount)}</td>
                  <td className="py-2 px-2 text-right font-mono whitespace-nowrap text-emerald-700">{formatCurrency(billTotals.cash)}</td>
                  <td className="py-2 px-2 text-right font-mono whitespace-nowrap text-sky-700">{formatCurrency(billTotals.online)}</td>
                  <td className="py-2 px-2 text-right font-mono whitespace-nowrap text-blue-700">{formatCurrency(billTotals.roomBill)}</td>
                  <td className="py-2 px-2 text-right font-mono whitespace-nowrap text-rose-600">{formatCurrency(billTotals.due)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <p className="text-xs text-slate-400 py-4 text-center">
            {report.orders.length ? 'No bill matches the search.' : `No POS bills on ${formatReportDay(report.day)}.`}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={`${card} p-4`}>
          <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">Bill summary</h3>
          <div className="text-xs divide-y divide-slate-100">
            {[
              ['Bills', String(report.orderCount)],
              ['Items sold (qty)', String(report.itemQty)],
              ['Sub total', formatCurrency(report.subtotal)],
              ['Discount', `- ${formatCurrency(report.discount)}`],
              ...(report.packaging ? [['Packaging', formatCurrency(report.packaging)]] : []),
              ['CGST', formatCurrency(report.cgst)],
              ['SGST', formatCurrency(report.sgst)],
            ].map(([l, v]) => (
              <div key={l} className="flex justify-between py-1.5">
                <span className="text-slate-600">{l}</span>
                <span className="font-mono font-bold">{v}</span>
              </div>
            ))}
            <div className="flex justify-between py-2 text-sm">
              <span className="font-extrabold">Net sales</span>
              <span className="font-mono font-extrabold text-emerald-700">{formatCurrency(report.netSales)}</span>
            </div>
          </div>
        </div>

        <div className={`${card} p-4`}>
          <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">Payment received</h3>
          <RowList rows={report.payments} empty="No payment received for this day's bills." />
          <div className="flex justify-between py-2 text-sm border-t border-slate-200 mt-1">
            <span className="font-extrabold">Total received</span>
            <span className="font-mono font-extrabold">{formatCurrency(report.collected)}</span>
          </div>
          <div className="text-xs space-y-1 pt-1">
            <div className="flex justify-between text-blue-800">
              <span>Charged to room bill ({report.roomFolio.count})</span>
              <span className="font-mono font-bold">{formatCurrency(report.roomFolio.amount)}</span>
            </div>
            <div className="flex justify-between text-rose-700">
              <span>Still to collect ({report.due.count})</span>
              <span className="font-mono font-bold">{formatCurrency(report.due.amount)}</span>
            </div>
          </div>
        </div>

        <div className={`${card} p-4`}>
          <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">Order type</h3>
          <RowList rows={report.orderTypes} empty="No bills." />
          {report.qrOrders.count > 0 && (
            <p className="text-[11px] text-slate-500 mt-1">
              of which QR menu: {report.qrOrders.count} ({formatCurrency(report.qrOrders.amount)})
            </p>
          )}
          <div className="text-xs space-y-1 pt-2 mt-2 border-t border-slate-100">
            <div className="flex justify-between text-slate-600">
              <span>Cancelled / voided ({report.cancelled.count})</span>
              <span className="font-mono font-bold">{formatCurrency(report.cancelled.amount)}</span>
            </div>
            {report.cancelled.refunded > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Refunded</span>
                <span className="font-mono font-bold">{formatCurrency(report.cancelled.refunded)}</span>
              </div>
            )}
            {report.heldCount > 0 && (
              <div className="flex justify-between text-purple-700">
                <span>Held (not billed yet)</span>
                <span className="font-mono font-bold">{report.heldCount}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className={`${card} p-4`}>
          <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">Category-wise</h3>
          <RowList rows={report.categories} empty="No items sold." />
          {report.waiters.length > 0 && (
            <>
              <h3 className="text-xs font-bold uppercase text-slate-500 mt-4 mb-2">Waiter / staff</h3>
              <RowList rows={report.waiters} empty="" />
            </>
          )}
        </div>
        <div className={`${card} p-4 lg:col-span-2 overflow-x-auto`}>
          <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">Item-wise sales ({report.items.length})</h3>
          {report.items.length ? (
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-slate-500 border-b border-slate-200">
                  <th className="py-1.5 pr-2">Item</th>
                  <th className="py-1.5 pr-2">Category</th>
                  <th className="py-1.5 pr-2 text-right">Qty</th>
                  <th className="py-1.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.items.map((i) => (
                  <tr key={i.label}>
                    <td className="py-1.5 pr-2 font-semibold text-slate-800">{i.label}</td>
                    <td className="py-1.5 pr-2 text-slate-500">{i.category}</td>
                    <td className="py-1.5 pr-2 text-right font-mono">{i.qty}</td>
                    <td className="py-1.5 text-right font-mono font-bold">{formatCurrency(i.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-xs text-slate-400 py-2">No items sold on this day.</p>
          )}
        </div>
      </div>

    </div>
  );
};
