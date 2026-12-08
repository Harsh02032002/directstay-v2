import React from 'react';
import { Receipt } from 'lucide-react';
import { formatCurrency, formatDate } from '../../../../shared/lib/formatters';
import { useReportsModule } from '../context';

export const DailySalesAndCashTabs: React.FC = () => {
  const {
    fromDate,
    toDate,
    currentTab,
    gstBillFilter,
    setGstBillFilter,
    cashBookModeFilter,
    setCashBookModeFilter,
    dailySalesRecords,
    salesTotals,
    filteredPayments,
  } = useReportsModule();
  return (
    <>
      {/* 0. DEDICATED DAILY SALES REPORT (Exact layout from Raghunath Sir's Video Reference) */}
      {currentTab === 'daily_sales' && (
        <div className="space-y-4">
          {/* Top Summary KPI Cards */}
          <div className="ds-mobile-kpi-row grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">Total Transactions</span>
              <span className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1 block">{salesTotals.totalTransactions}</span>
              <span className="text-[10px] text-slate-400">Bills Generated</span>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-amber-300 shadow-2xs bg-gradient-to-br from-white to-amber-50/40">
              <span className="text-[11px] font-bold text-amber-900 uppercase tracking-wider block">Total Sales</span>
              <span className="text-xl sm:text-2xl font-extrabold text-amber-950 mt-1 block">{formatCurrency(salesTotals.totalSales)}</span>
              <span className="text-[10px] text-amber-700 font-semibold">Gross Property Revenue</span>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-emerald-200 shadow-2xs">
              <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">Cash Collection</span>
              <span className="text-xl sm:text-2xl font-extrabold text-emerald-700 mt-1 block">{formatCurrency(salesTotals.totalCash)}</span>
              <span className="text-[10px] text-emerald-600 font-bold">{salesTotals.cashPct}% of Total</span>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-blue-200 shadow-2xs">
              <span className="text-[11px] font-bold text-blue-800 uppercase tracking-wider block">Online / UPI / Bank</span>
              <span className="text-xl sm:text-2xl font-extrabold text-blue-700 mt-1 block">{formatCurrency(salesTotals.totalOnline)}</span>
              <span className="text-[10px] text-blue-600 font-bold">{salesTotals.onlinePct}% of Total</span>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-purple-200 shadow-2xs">
              <span className="text-[11px] font-bold text-purple-800 uppercase tracking-wider block">Total GST Collected</span>
              <span className="text-xl sm:text-2xl font-extrabold text-purple-900 mt-1 block">{formatCurrency(salesTotals.totalGst)}</span>
              <span className="text-[10px] text-purple-700 font-semibold">Tax Liability</span>
            </div>
          </div>

          {/* Detailed Sales Register Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <span>Daily Sales & Revenue Report</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] bg-amber-100 text-amber-900 font-bold font-mono">
                    {dailySalesRecords.length} Entries
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Filtered records from {formatDate(fromDate)} to {formatDate(toDate)}
                </p>
              </div>

              {/* RAGHUNATH SIR'S EXACT FILTER: All Bills | With GST Bill | Without GST Bill */}
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/80 p-1 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setGstBillFilter('ALL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    gstBillFilter === 'ALL'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Bills
                </button>
                <button
                  type="button"
                  onClick={() => setGstBillFilter('WITH_GST')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                    gstBillFilter === 'WITH_GST'
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'text-purple-800 hover:bg-purple-50'
                  }`}
                >
                  <Receipt className="w-3 h-3" />
                  <span>With GST Bill</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGstBillFilter('WITHOUT_GST')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                    gstBillFilter === 'WITHOUT_GST'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'text-amber-800 hover:bg-amber-50'
                  }`}
                >
                  <span>Without GST Bill</span>
                </button>
              </div>
            </div>

            {/* Sales Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3.5">#</th>
                    <th className="py-3 px-3.5">Date</th>
                    <th className="py-3 px-3.5">Guest Name</th>
                    <th className="py-3 px-3.5">Room No.</th>
                    <th className="py-3 px-3.5">Contact</th>
                    <th className="py-3 px-3.5">Items / Water Bottle</th>
                    <th className="py-3 px-3.5 text-right">Cash (₹)</th>
                    <th className="py-3 px-3.5 text-right">Online / UPI (₹)</th>
                    <th className="py-3 px-3.5 text-right">GST (₹)</th>
                    <th className="py-3 px-3.5 text-right">Total Amount (₹)</th>
                    <th className="py-3 px-3.5 text-center">Bill Category</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailySalesRecords.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-10 text-center text-slate-400 font-medium">
                        No sales transactions found for the selected date range and filter.
                      </td>
                    </tr>
                  ) : (
                    dailySalesRecords.map((r, i) => (
                      <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3.5 text-slate-400 font-mono font-bold">{i + 1}</td>
                        <td className="py-3 px-3.5 font-mono text-slate-600 whitespace-nowrap">{r.date}</td>
                        <td className="py-3 px-3.5 font-bold text-slate-900 whitespace-nowrap">{r.customerName}</td>
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-slate-900 text-amber-400">
                            {r.roomNumbers}
                          </span>
                        </td>
                        <td className="py-3 px-3.5 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                          <div>📞 {r.mobile}</div>
                          {r.email !== '--' && <div className="text-[10px] text-slate-400">{r.email}</div>}
                        </td>
                        <td className="py-3 px-3.5 text-slate-700 max-w-[160px] truncate" title={r.itemsList}>
                          {r.itemsList}
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                          {formatCurrency(r.cashPaid)}
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono font-bold text-blue-700 whitespace-nowrap">
                          {formatCurrency(r.onlinePaid)}
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono font-bold text-purple-700 whitespace-nowrap">
                          {formatCurrency(r.gstAmount)}
                        </td>
                        <td className="py-3 px-3.5 text-right font-mono font-extrabold text-slate-950 whitespace-nowrap">
                          {formatCurrency(r.totalAmount)}
                        </td>
                        <td className="py-3 px-3.5 text-center whitespace-nowrap">
                          {r.hasGst ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                              GST Bill
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              Non-GST
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {dailySalesRecords.length > 0 && (
                  <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-300">
                    <tr>
                      <td colSpan={6} className="py-3 px-3.5 text-right uppercase text-[11px] text-slate-700">
                        Total Period Collections:
                      </td>
                      <td className="py-3 px-3.5 text-right text-emerald-800 font-mono text-xs">
                        {formatCurrency(salesTotals.totalCash)}
                      </td>
                      <td className="py-3 px-3.5 text-right text-blue-800 font-mono text-xs">
                        {formatCurrency(salesTotals.totalOnline)}
                      </td>
                      <td className="py-3 px-3.5 text-right text-purple-900 font-mono text-xs">
                        {formatCurrency(salesTotals.totalGst)}
                      </td>
                      <td className="py-3 px-3.5 text-right text-slate-950 font-mono text-sm font-extrabold">
                        {formatCurrency(salesTotals.totalSales)}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 1. DAILY CASH BOOK (PAYMENT TRANSACTIONS BY MODE) */}
      {currentTab === 'daily_cash' && (() => {
        const cashOnlyList = filteredPayments.filter((p) => String(p.paymentMethod || '').toLowerCase().includes('cash'));
        const upiOnlyList = filteredPayments.filter((p) => String(p.paymentMethod || '').toLowerCase().includes('upi'));
        const cardOnlyList = filteredPayments.filter((p) => {
          const m = String(p.paymentMethod || '').toLowerCase();
          return m.includes('card') || m.includes('bank') || m.includes('icici') || m.includes('cheque') || m.includes('online') || m.includes('neft') || m.includes('imps');
        });
        const displayedPayments =
          cashBookModeFilter === 'Cash'
            ? cashOnlyList
            : cashBookModeFilter === 'UPI'
            ? upiOnlyList
            : cashBookModeFilter === 'Card'
            ? cardOnlyList
            : filteredPayments;

        return (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Daily Cash Book &amp; Collection Register
                </h3>
                <p className="text-xs text-slate-500">
                  {cashBookModeFilter === 'Cash'
                    ? 'Pure Cash receipts recorded at Front Desk'
                    : cashBookModeFilter === 'UPI'
                    ? 'Digital UPI receipts'
                    : 'Collections register'}{' '}
                  between {formatDate(fromDate)} and {formatDate(toDate)}
                </p>
              </div>

              {/* Filter Tabs to isolate Cash from UPI */}
              <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-mono">
                <button
                  type="button"
                  onClick={() => setCashBookModeFilter('Cash')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    cashBookModeFilter === 'Cash'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  💵 Pure Cash ({cashOnlyList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCashBookModeFilter('UPI')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    cashBookModeFilter === 'UPI'
                      ? 'bg-blue-700 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  📱 UPI Register ({upiOnlyList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCashBookModeFilter('Card')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    cashBookModeFilter === 'Card'
                      ? 'bg-purple-700 text-white shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  💳 Card / Bank ({cardOnlyList.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCashBookModeFilter('All')}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                    cashBookModeFilter === 'All'
                      ? 'bg-slate-900 text-amber-400 shadow-xs'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  📑 All Modes ({filteredPayments.length})
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                  Cash: {formatCurrency(cashOnlyList.reduce((s, p) => s + p.amount, 0))}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200">
                  UPI: {formatCurrency(upiOnlyList.reduce((s, p) => s + p.amount, 0))}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-400">
                  Total: {formatCurrency(filteredPayments.reduce((s, p) => s + p.amount, 0))}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto w-full">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                    <th className="py-3 px-4">Receipt Date &amp; Time</th>
                    <th className="py-3 px-4">Booking &amp; Room</th>
                    <th className="py-3 px-4">Guest Name</th>
                    <th className="py-3 px-4">Payment Mode</th>
                    <th className="py-3 px-4">Transaction / UTR Ref</th>
                    <th className="py-3 px-4">Remarks</th>
                    <th className="py-3 px-4 text-right">Amount Received</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedPayments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        No {cashBookModeFilter === 'Cash' ? 'Cash' : cashBookModeFilter === 'UPI' ? 'UPI' : ''} receipts recorded between <strong>{formatDate(fromDate)}</strong> and{' '}
                        <strong>{formatDate(toDate)}</strong>.
                      </td>
                    </tr>
                  ) : (
                    displayedPayments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 font-mono text-slate-600">
                          {p.date} • {p.time}
                        </td>
                        <td className="py-3 px-4 font-bold">
                          {p.bookingNo} (Rm {p.roomNumbers})
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900">{p.customerName}</td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            p.paymentMethod === 'Cash'
                              ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                              : p.paymentMethod === 'UPI'
                              ? 'bg-blue-100 text-blue-900 border border-blue-300'
                              : 'bg-amber-100 text-amber-900'
                          }`}>
                            {p.paymentMethod}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-500">{p.transactionId}</td>
                        <td className="py-3 px-4 text-slate-500">{p.notes || 'Folio Receipt'}</td>
                        <td className="py-3 px-4 text-right font-extrabold text-emerald-700">
                          {formatCurrency(p.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

    </>
  );
};
