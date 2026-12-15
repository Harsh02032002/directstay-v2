import { paymentYmd } from '../utils/paymentYmd';
import React from 'react';
import { Search } from 'lucide-react';
import { useReportsView } from '../context';

export const CashReportTab: React.FC = () => {
  const {
    reportType,
    ledgerSearch,
    setLedgerSearch,
    computedRangeStart,
    computedRangeEnd,
    selectedDates,
    INITIAL_DESK_VAULT,
    earliestSelectedDate,
    totalCashCollectedBefore,
    totalCashExpensesBefore,
    netCashOpeningBalance,
    cashPaymentsSelected,
    totalCashCollectedSelected,
    upiPaymentsSelected,
    totalUpiCollectedSelected,
    totalOtherOnlineCollectedSelected,
    cashExpensesSelected,
    totalCashExpensesSelected,
    netCashInDrawer,
    dayByDayCashLogs,
    filteredCashPayments,
  } = useReportsView();
  return (
    <>
      {reportType === 'cashReport' && (
        <div className="space-y-6 print:space-y-6">
          
          {/* Header section (Print styled) */}
          <div className="border-b pb-2 hidden print:block mb-4">
            <h2 className="text-lg font-serif font-bold text-luxury-brown-950 uppercase tracking-wider">I. Daily Cash Drawer & Vault Reconciliation</h2>
            <p className="text-[10px] text-gray-600">Audit interval from {computedRangeStart} to {computedRangeEnd}. Analysis conducted across {selectedDates.length} selected working dates.</p>
          </div>

          {/* KPI Dashboard */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4">
            <div className="bg-white border p-4 rounded-xl text-center shadow-2xs">
              <span className="text-gray-400 text-[10px] uppercase block font-mono">Opening Cash Balance</span>
              <span className="text-xl font-bold font-serif text-luxury-brown-950 mt-1 block">₹{netCashOpeningBalance.toLocaleString()}</span>
              <span className="text-[9px] text-emerald-700 italic font-mono block">Prior cumulative floor</span>
            </div>
            <div className="bg-white border border-emerald-200 p-4 rounded-xl text-center shadow-2xs">
              <span className="text-emerald-600 text-[10px] uppercase block font-mono">Cash Collected (Inflow)</span>
              <span className="text-xl font-bold font-serif text-emerald-700 mt-1 block">₹{totalCashCollectedSelected.toLocaleString()}</span>
              <span className="text-[9px] text-gray-400 block">{cashPaymentsSelected.length} receipt events</span>
            </div>
            <div className="bg-white border border-blue-200 p-4 rounded-xl text-center shadow-2xs">
              <span className="text-blue-600 text-[10px] uppercase block font-mono">UPI Collected</span>
              <span className="text-xl font-bold font-serif text-blue-700 mt-1 block">₹{totalUpiCollectedSelected.toLocaleString()}</span>
              <span className="text-[9px] text-gray-400 block">{upiPaymentsSelected.length} digital UPI receipts</span>
            </div>
            <div className="bg-white border border-rose-200 p-4 rounded-xl text-center shadow-2xs">
              <span className="text-rose-600 text-[10px] uppercase block font-mono">Cash Expenses (Outflow)</span>
              <span className="text-xl font-bold font-serif text-rose-700 mt-1 block">₹{totalCashExpensesSelected.toLocaleString()}</span>
              <span className="text-[9px] text-gray-400 block">{cashExpensesSelected.length} logged payouts</span>
            </div>
            <div className="bg-white border border-luxury-gold-500/30 p-4 rounded-xl text-center shadow-2xs bg-amber-50/10">
              <span className="text-luxury-brown-950 text-[10px] uppercase block font-mono">Expected Drawer Cash</span>
              <span className="text-xl font-bold font-serif text-luxury-brown-950 mt-1 block">₹{netCashInDrawer.toLocaleString()}</span>
              <span className="text-[9px] text-luxury-gold-700 font-semibold block">Opening + Inflow - Outflow</span>
            </div>
          </div>

          {/* Reconciliation Ledger Logic & Detailed Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 print:grid-cols-1 print:gap-4">
            
            {/* Reconciliation summary card */}
            <div className="bg-white border rounded-2xl p-5 shadow-2xs space-y-4">
              <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-luxury-brown-950 border-b pb-2 flex justify-between items-center">
                <span>Cash Drawer Activity Statement</span>
                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 rounded text-[9px] font-bold">Audited Ledger</span>
              </h3>
              <div className="text-xs space-y-2 font-mono">
                <div className="flex justify-between py-1 border-b">
                  <span className="text-gray-500">A. Base Floor Cash Reserve (Initial starting desk vault):</span>
                  <span>₹{INITIAL_DESK_VAULT.toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-1 border-b">
                  <span className="text-gray-500">B. Cumulative Past Cash Inflows (Prior to {earliestSelectedDate}):</span>
                  <span className="text-emerald-700">+₹{totalCashCollectedBefore.toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-1 border-b">
                  <span className="text-gray-500">C. Cumulative Past Cash Expenses (Prior to {earliestSelectedDate}):</span>
                  <span className="text-rose-700">-₹{totalCashExpensesBefore.toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b bg-slate-50 p-2 rounded">
                  <span className="font-bold text-luxury-brown-950 text-[11px]">D. Opening Cash Balance on Audit Start:</span>
                  <span className="font-bold text-luxury-brown-950">₹{netCashOpeningBalance.toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-1 border-b">
                  <span className="text-gray-500">E. Period Cash Inflows (In Selected Range):</span>
                  <span className="text-emerald-700 font-bold">+₹{totalCashCollectedSelected.toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-1 border-b">
                  <span className="text-gray-500">F. Period Cash Outflows (In Selected Range):</span>
                  <span className="text-rose-700 font-bold">-₹{totalCashExpensesSelected.toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-2.5 border-t border-double bg-luxury-beige-100/40 p-2.5 rounded">
                  <span className="font-bold text-luxury-brown-950">G. AUDITED NET CLOSING DRAWER CASH (D + E - F):</span>
                  <span className="font-bold text-base text-[#9E2A2B]">₹{netCashInDrawer.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Inflow/Outflow summary and chart overview */}
            <div className="bg-white border rounded-2xl p-5 shadow-2xs space-y-4">
              <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-luxury-brown-950 border-b pb-2 flex justify-between items-center">
                <span>Revenue Payment Channels Summary</span>
                <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-[9px] font-bold">Total Intake</span>
              </h3>
              <div className="text-xs space-y-3">
                <p className="text-luxury-brown-500 leading-relaxed text-[11px]">
                  All check-ins and billing transactions aggregated across selected active days.
                </p>
                <div className="space-y-2 font-mono">
                  <div className="flex justify-between p-2 rounded bg-emerald-50/50 border border-emerald-100">
                    <span className="font-sans font-medium text-emerald-800">Physical Cash Inflows:</span>
                    <span className="font-bold text-emerald-700">₹{totalCashCollectedSelected.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded bg-blue-50/50 border border-blue-100">
                    <span className="font-sans font-medium text-blue-800">Digital UPI Apps (GPay/PhonePe):</span>
                    <span className="font-bold text-blue-700">₹{totalUpiCollectedSelected.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between p-2 rounded bg-purple-50/50 border border-purple-100">
                    <span className="font-sans font-medium text-purple-800">Card Terminals & Bank Wire:</span>
                    <span className="font-bold text-purple-700">₹{totalOtherOnlineCollectedSelected.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded bg-luxury-brown-950 text-white font-sans font-bold">
                    <span>Grand Total Income (All channels):</span>
                    <span className="font-mono text-luxury-gold-400 text-sm">₹{(totalCashCollectedSelected + totalUpiCollectedSelected + totalOtherOnlineCollectedSelected).toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Day-by-Day Cash Drawer Audit Log */}
          {selectedDates.length > 1 && (
            <div className="bg-white border rounded-2xl p-5 shadow-2xs">
              <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-luxury-brown-950 mb-3 border-b pb-2">
                📂 Chronological Day-by-Day Cash Drawer Reconciliation
              </h3>
              <div className="overflow-x-auto text-xs font-mono">
                <table className="w-full text-left divide-y border">
                  <thead className="bg-slate-50 uppercase text-[10px] font-bold text-gray-600">
                    <tr>
                      <th className="p-3">Reference Date</th>
                      <th className="p-3 text-right">Opening Balance</th>
                      <th className="p-3 text-right text-emerald-700">Cash Inflows (+)</th>
                      <th className="p-3 text-right text-rose-700">Cash Outflows (-)</th>
                      <th className="p-3 text-right font-bold">Expected Closing Balance</th>
                      <th className="p-3 text-center">Transactions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y font-medium text-luxury-brown-900">
                    {dayByDayCashLogs.map(row => (
                      <tr key={row.date} className="hover:bg-slate-50">
                        <td className="p-3 font-bold">{row.date}</td>
                        <td className="p-3 text-right">₹{row.opening.toLocaleString()}</td>
                        <td className="p-3 text-right text-emerald-700">+₹{row.inflow.toLocaleString()}</td>
                        <td className="p-3 text-right text-rose-700">-₹{row.outflow.toLocaleString()}</td>
                        <td className="p-3 text-right font-bold text-luxury-brown-950">₹{row.closing.toLocaleString()}</td>
                        <td className="p-3 text-center text-gray-500">{row.entriesCount} entries</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Itemized Cash Ledger */}
          <div className="bg-white border rounded-2xl p-5 shadow-2xs">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-3 border-b pb-2">
              <h3 className="text-sm font-serif font-bold text-luxury-brown-950">Itemized Physical Cash Transactions Ledger</h3>
              <div className="relative w-full sm:w-64 no-print">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Filter cash table..."
                  value={ledgerSearch}
                  onChange={(e) => setLedgerSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs focus:outline-none bg-white font-mono"
                />
              </div>
            </div>
            {filteredCashPayments.length === 0 ? (
              <p className="text-xs italic text-gray-400 text-center py-6">No cash transactions match the selected dates/search filter.</p>
            ) : (
              <div className="overflow-x-auto text-xs font-mono">
                <table className="w-full text-left divide-y">
                  <thead className="bg-slate-50 uppercase text-[10px] font-bold text-gray-600">
                    <tr>
                      <th className="p-3">Receipt Time</th>
                      <th className="p-3">Date</th>
                      <th className="p-3">Guest Name</th>
                      <th className="p-3">Room</th>
                      <th className="p-3">Payment Category</th>
                      <th className="p-3">Reference Notes</th>
                      <th className="p-3 text-right">Cash Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredCashPayments.map(item => (
                      <tr key={item.payment.id} className="hover:bg-slate-50/50">
                        <td className="p-3 text-gray-500">{new Date(item.payment.dateTime).toLocaleTimeString()}</td>
                        <td className="p-3 text-gray-700 font-bold">{paymentYmd(item.payment)}</td>
                        <td className="p-3 font-sans font-bold text-luxury-brown-950">{item.checkin.guestName}</td>
                        <td className="p-3 font-bold text-luxury-brown-900">Room {item.checkin.roomNumber}</td>
                        <td className="p-3">
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-50 text-emerald-700">
                            {item.payment.paymentType}
                          </span>
                        </td>
                        <td className="p-3 text-gray-500 italic max-w-xs truncate">{item.payment.notes || '-'}</td>
                        <td className="p-3 text-right font-bold text-emerald-700">₹{Number(item.payment.amount || 0).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

        </div>
      )}
    </>
  );
};
