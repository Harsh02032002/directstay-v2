// POS -> Daily Sales Report: one day's food & beverage sales (India date), with print (80mm / A4) and Excel.
import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Download, Printer, Receipt } from 'lucide-react';
import {
  buildPosDailySalesReport,
  countPosOrdersByType,
  formatReportDay,
  posOrderTypeLabel,
  renderPosDailySalesReportHtml,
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

  if (activeSubTab !== 'daily_sales') return null;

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
          <button type="button" className={`${btn} bg-emerald-50 border-emerald-200 hover:bg-emerald-100 text-emerald-800`} onClick={downloadExcel}>
            <Download className="w-3.5 h-3.5" /> Excel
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

      <div className={`${card} p-4 overflow-x-auto`}>
        <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">Bills of the day ({report.orders.length})</h3>
        {report.orders.length ? (
          <table className="w-full text-xs min-w-[640px]">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-1.5 pr-2">Order</th>
                <th className="py-1.5 pr-2">Time</th>
                <th className="py-1.5 pr-2">Type</th>
                <th className="py-1.5 pr-2">Table / Room</th>
                <th className="py-1.5 pr-2">Customer</th>
                <th className="py-1.5 pr-2">Payment</th>
                <th className="py-1.5 pr-2 text-right">Amount</th>
                <th className="py-1.5 text-right">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.orders.map((o) => (
                <tr key={o.orderNumber + o.time}>
                  <td className="py-1.5 pr-2 font-mono font-bold">{o.orderNumber}</td>
                  <td className="py-1.5 pr-2 font-mono">{o.time}</td>
                  <td className="py-1.5 pr-2">
                    {o.orderType}
                    {o.qr && <span className="ml-1 px-1.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">QR</span>}
                  </td>
                  <td className="py-1.5 pr-2">{o.place}</td>
                  <td className="py-1.5 pr-2">{o.customer}</td>
                  <td className="py-1.5 pr-2">{o.payment}</td>
                  <td className="py-1.5 pr-2 text-right font-mono font-bold">{formatCurrency(o.amount)}</td>
                  <td className={`py-1.5 text-right font-mono ${o.due ? 'text-rose-600 font-bold' : 'text-slate-400'}`}>
                    {o.due ? formatCurrency(o.due) : '-'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-xs text-slate-400 py-2">No POS bills on {formatReportDay(report.day)}.</p>
        )}
      </div>
    </div>
  );
};
