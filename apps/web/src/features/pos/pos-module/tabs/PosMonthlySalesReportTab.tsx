// POS -> Monthly Sales & GST: one month's F&B sales day by day, with the GST summary for GSTR-1 / GSTR-3B
// (rate-wise, B2B bills with the guest's GSTIN, B2C, without-GST). Read-only; print (A4) and Excel.
import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Printer } from 'lucide-react';
import {
  buildPosMonthlySalesReport,
  formatReportMonth,
  POS_FOOD_SAC,
  renderPosMonthlySalesReportHtml,
  shiftMonth,
  type PosGstRateRow,
} from '@directstay/shared/pos/monthlySalesReport';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import { exportToCsv, formatCurrency } from '../../../../shared/lib/formatters';
import { usePosModule } from '../context';

const card = 'bg-white rounded-2xl border border-slate-200/80 shadow-sm';
const th = 'px-3 py-2 text-left text-[10px] font-black uppercase tracking-wider text-slate-500 whitespace-nowrap';
const td = 'px-3 py-2 text-xs text-slate-700 whitespace-nowrap';
const tdn = 'px-3 py-2 text-xs font-mono text-right text-slate-900 whitespace-nowrap';
const dmy = (day: string) => day.split('-').reverse().join('-');

const RateTable: React.FC<{ rows: PosGstRateRow[]; empty: string; total?: boolean }> = ({ rows, empty, total }) => {
  const sum = (k: keyof PosGstRateRow) => Math.round(rows.reduce((s, r) => s + Number(r[k] || 0), 0) * 100) / 100;
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="bg-slate-50">
          <tr>
            <th className={th}>GST rate</th>
            <th className={`${th} text-right`}>Bills</th>
            <th className={`${th} text-right`}>Taxable value</th>
            <th className={`${th} text-right`}>CGST</th>
            <th className={`${th} text-right`}>SGST</th>
            <th className={`${th} text-right`}>Total GST</th>
            <th className={`${th} text-right`}>Bill total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length === 0 ? (
            <tr>
              <td className={td} colSpan={7}>
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((r) => (
              <tr key={r.rate}>
                <td className={`${td} font-bold`}>{r.rate}%</td>
                <td className={tdn}>{r.bills}</td>
                <td className={tdn}>{formatCurrency(r.taxable)}</td>
                <td className={tdn}>{formatCurrency(r.cgst)}</td>
                <td className={tdn}>{formatCurrency(r.sgst)}</td>
                <td className={tdn}>{formatCurrency(r.tax)}</td>
                <td className={tdn}>{formatCurrency(r.total)}</td>
              </tr>
            ))
          )}
        </tbody>
        {total && rows.length > 1 ? (
          <tfoot className="bg-slate-50 font-bold">
            <tr>
              <td className={`${td} font-black`}>Total</td>
              <td className={tdn}>{sum('bills')}</td>
              <td className={tdn}>{formatCurrency(sum('taxable'))}</td>
              <td className={tdn}>{formatCurrency(sum('cgst'))}</td>
              <td className={tdn}>{formatCurrency(sum('sgst'))}</td>
              <td className={tdn}>{formatCurrency(sum('tax'))}</td>
              <td className={tdn}>{formatCurrency(sum('total'))}</td>
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
};

export const PosMonthlySalesReportTab: React.FC = () => {
  const { activeSubTab, orders, hotelName, loggedInUser, hotelSettings } = usePosModule();
  const today = getTodayIst();
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);

  const report = useMemo(
    () => buildPosMonthlySalesReport({ orders: orders || [], month, upTo: month === thisMonth ? today : undefined }),
    [orders, month, thisMonth, today]
  );

  if (activeSubTab !== 'monthly_sales') return null;

  const restaurantName = String(hotelSettings?.posRestaurantName || '').trim() || hotelName || '';
  const gstin = String(hotelSettings?.gstNumber || hotelSettings?.gstin || '').trim();

  const print = () => {
    const printedAt = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
    openPrintWindow(renderPosMonthlySalesReportHtml(report, { hotelName: restaurantName, gstin, printedBy: loggedInUser, printedAt }), true);
  };

  const downloadExcel = () => {
    const rows: Record<string, string | number>[] = [];
    const push = (section: string, particulars: string, extra: Record<string, string | number>) =>
      rows.push({ Section: section, Particulars: particulars, ...extra });
    push('Summary', 'Month', { Value: formatReportMonth(report.month) });
    push('Summary', 'Bills', { Value: report.bills });
    push('Summary', 'Taxable value', { Value: report.taxable });
    push('Summary', 'CGST', { Value: report.cgst });
    push('Summary', 'SGST', { Value: report.sgst });
    push('Summary', 'Net sales', { Value: report.netSales });
    push('Summary', 'Collected', { Value: report.collected });
    push('Summary', 'Charged to room bills', { Value: report.roomBill });
    push('Summary', 'Still to collect', { Value: report.due });
    push('Summary', 'Bills without GST', { Value: `${report.withoutGst.bills} bills, Rs ${report.withoutGst.total}` });
    for (const r of report.gstRates)
      push('GST rate-wise', `${r.rate}%`, { Bills: r.bills, 'Taxable (Rs)': r.taxable, 'CGST (Rs)': r.cgst, 'SGST (Rs)': r.sgst, 'Total (Rs)': r.total });
    for (const r of report.b2c)
      push('B2C', `${r.rate}%`, { Bills: r.bills, 'Taxable (Rs)': r.taxable, 'CGST (Rs)': r.cgst, 'SGST (Rs)': r.sgst, 'Total (Rs)': r.total });
    for (const b of report.b2b)
      push('B2B', b.orderNumber, {
        Date: dmy(b.day),
        GSTIN: b.gstin,
        Party: b.company || b.customer,
        'Rate %': b.rate,
        'Taxable (Rs)': b.taxable,
        'CGST (Rs)': b.cgst,
        'SGST (Rs)': b.sgst,
        'Total (Rs)': b.total,
        SAC: POS_FOOD_SAC,
      });
    for (const p of report.payments) push('Payments', p.label, { Bills: p.count, 'Total (Rs)': p.amount });
    for (const d of report.days)
      push('Day', dmy(d.day), {
        Bills: d.bills,
        'Taxable (Rs)': d.taxable,
        'GST (Rs)': d.tax,
        'Total (Rs)': d.netSales,
        'Collected (Rs)': d.collected,
        'Room bill (Rs)': d.roomBill,
        'Due (Rs)': d.due,
      });
    exportToCsv(`POS-Monthly-Sales-GST-${report.month}.csv`, rows);
  };

  const kpis = [
    { label: 'Net Sales', value: formatCurrency(report.netSales), sub: `${report.bills} bills · avg ${formatCurrency(report.averageBill)}`, tone: 'text-emerald-700' },
    { label: 'Taxable Value', value: formatCurrency(report.taxable), sub: `SAC ${POS_FOOD_SAC}`, tone: 'text-slate-900' },
    { label: 'GST', value: formatCurrency(report.tax), sub: `CGST ${formatCurrency(report.cgst)} + SGST ${formatCurrency(report.sgst)}`, tone: 'text-slate-900' },
    { label: 'Received', value: formatCurrency(report.collected), sub: report.payments.map((p) => p.label).join(', ') || 'No payments', tone: 'text-slate-900' },
    { label: 'Room Bill', value: formatCurrency(report.roomBill), sub: 'Settled at check-out', tone: 'text-blue-700' },
    { label: 'Still to Collect', value: formatCurrency(report.due), sub: `${report.cancelledBills} cancelled`, tone: 'text-rose-600' },
  ];
  const shownDays = report.days.filter((d) => d.bills || d.cancelled);

  return (
    <div className="space-y-4" data-testid="pos-monthly-sales">
      <div className={`${card} p-4 flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <h2 className="text-base font-black text-slate-900">Monthly Sales &amp; GST Summary</h2>
          <p className="text-xs text-slate-500">For your accountant: rate-wise GST, B2B (guest GSTIN) and B2C, for GSTR-1 / GSTR-3B.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setMonth(shiftMonth(month, -1))} className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50" aria-label="Previous month">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="month"
            value={month}
            max={thisMonth}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
            aria-label="Month"
          />
          <button
            type="button"
            disabled={month >= thisMonth}
            onClick={() => setMonth(shiftMonth(month, 1))}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button type="button" onClick={print} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold hover:bg-slate-50">
            <Printer className="w-4 h-4" /> Print A4
          </button>
          <button type="button" onClick={downloadExcel} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800">
            <Download className="w-4 h-4" /> Excel
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpis.map((k) => (
          <div key={k.label} className={`${card} p-3`}>
            <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">{k.label}</p>
            <p className={`text-lg font-black mt-1 ${k.tone}`}>{k.value}</p>
            <p className="text-[11px] text-slate-500 truncate">{k.sub}</p>
          </div>
        ))}
      </div>

      <div className={`${card} p-4 space-y-2`}>
        <h3 className="text-sm font-black text-slate-900">GST summary: {formatReportMonth(report.month)}</h3>
        <RateTable rows={report.gstRates} empty="No GST bills this month." total />
        <p className="text-[11px] text-slate-500">
          Bills without GST: {report.withoutGst.bills} · {formatCurrency(report.withoutGst.total)}. CGST and SGST are half each (same state).
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className={`${card} p-4 space-y-2`}>
          <h3 className="text-sm font-black text-slate-900">B2C: bills without guest GSTIN</h3>
          <RateTable rows={report.b2c} empty="None." />
        </div>
        <div className={`${card} p-4 space-y-2`}>
          <h3 className="text-sm font-black text-slate-900">B2B: bills with guest GSTIN ({report.b2b.length})</h3>
          <div className="overflow-x-auto max-h-80">
            <table className="w-full">
              <thead className="bg-slate-50 sticky top-0">
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Bill</th>
                  <th className={th}>GSTIN / Party</th>
                  <th className={`${th} text-right`}>Taxable</th>
                  <th className={`${th} text-right`}>GST</th>
                  <th className={`${th} text-right`}>Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.b2b.length === 0 ? (
                  <tr>
                    <td className={td} colSpan={6}>
                      None.
                    </td>
                  </tr>
                ) : (
                  report.b2b.map((b) => (
                    <tr key={`${b.orderNumber}-${b.day}`}>
                      <td className={td}>{dmy(b.day)}</td>
                      <td className={`${td} font-bold`}>{b.orderNumber}</td>
                      <td className={td}>
                        <span className="font-mono">{b.gstin}</span>
                        <span className="block text-[10px] text-slate-400 truncate max-w-[180px]">{b.company || b.customer}</span>
                      </td>
                      <td className={tdn}>{formatCurrency(b.taxable)}</td>
                      <td className={tdn}>
                        {formatCurrency(b.cgst + b.sgst)} <span className="text-slate-400">({b.rate}%)</span>
                      </td>
                      <td className={tdn}>{formatCurrency(b.total)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className={`${card} p-4 space-y-2`}>
        <h3 className="text-sm font-black text-slate-900">Day by day</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className={th}>Date</th>
                <th className={`${th} text-right`}>Bills</th>
                <th className={`${th} text-right`}>Taxable</th>
                <th className={`${th} text-right`}>GST</th>
                <th className={`${th} text-right`}>Net sales</th>
                <th className={`${th} text-right`}>Received</th>
                <th className={`${th} text-right`}>Room bill</th>
                <th className={`${th} text-right`}>To collect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shownDays.length === 0 ? (
                <tr>
                  <td className={td} colSpan={8}>
                    No bills this month.
                  </td>
                </tr>
              ) : (
                shownDays.map((d) => (
                  <tr key={d.day}>
                    <td className={`${td} font-bold`}>{dmy(d.day)}</td>
                    <td className={tdn}>{d.bills}</td>
                    <td className={tdn}>{formatCurrency(d.taxable)}</td>
                    <td className={tdn}>{formatCurrency(d.tax)}</td>
                    <td className={tdn}>{formatCurrency(d.netSales)}</td>
                    <td className={tdn}>{formatCurrency(d.collected)}</td>
                    <td className={tdn}>{formatCurrency(d.roomBill)}</td>
                    <td className={tdn}>{formatCurrency(d.due)}</td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="bg-slate-50">
              <tr>
                <td className={`${td} font-black`}>Total</td>
                <td className={tdn}>{report.bills}</td>
                <td className={tdn}>{formatCurrency(report.taxable)}</td>
                <td className={tdn}>{formatCurrency(report.tax)}</td>
                <td className={tdn}>{formatCurrency(report.netSales)}</td>
                <td className={tdn}>{formatCurrency(report.collected)}</td>
                <td className={tdn}>{formatCurrency(report.roomBill)}</td>
                <td className={tdn}>{formatCurrency(report.due)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
