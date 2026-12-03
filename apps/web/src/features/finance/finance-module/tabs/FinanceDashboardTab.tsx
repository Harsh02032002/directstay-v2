import React from 'react';
import { Coins, Receipt, Search, Printer, Download } from 'lucide-react';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { useFinanceModule } from '../context';

export const FinanceDashboardTab: React.FC = () => {
  const {
    onSubTabChange,
    effectiveSubTab,
    daybookSearch,
    setDaybookSearch,
    daybookTypeFilter,
    setDaybookTypeFilter,
    authHubStatus,
    authHubError,
    setPendingDuesModalOpen,
    setPendingDuesFilter,
    setPendingDuesSearch,
    allIncomeTransactions,
    filteredExpenses,
    totalPaidExpensesOutflow,
    pettyCashReplenishments,
    pettyCashSpends,
    directPettyCashSpendsOnly,
    availablePettyCashBalance,
    totalHotelCollections,
    financeHubBilling,
    pendingDueBookings,
    totalPendingBalanceDue,
    allDatesPendingBalanceDue,
    allDatesPendingCount,
    activeInHousePendingDue,
    activeInHousePendingCount,
    checkedOutPendingDue,
    checkedOutPendingCount,
    isDateRangeFiltered,
    totalOperatingExpenses,
    grossOperatingProfit,
    ebitdaMarginPercent,
    modeBreakdown,
    totalOutstandingVendorPayables,
    gstBreakdown,
    totalBillingGross,
    netReceivedMinusExpenses,
    filteredDaybookEntries,
    handleExportDaybookCsv,
    handlePrintDaybook,
  } = useFinanceModule();
  return (
    <>
      {effectiveSubTab === 'dashboard' && (
        <div className="space-y-5">
          {authHubStatus !== 'ready' && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              {authHubStatus === 'loading'
                ? 'Loading authoritative finance totals from the server.'
                : authHubError || 'Authoritative finance totals are unavailable. Local totals are not shown.'}
            </div>
          )}
          {/* 5 BIG CRYSTAL-CLEAR HOTEL HISAAB CARDS */}
          <div className="ds-mobile-card-row grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-3.5">
            {/* 1. Total Billing (Invoices) */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-1.5 flex flex-col justify-between">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                1. Total Billing (Invoices)
              </div>
              <div className="text-xl sm:text-2xl font-serif font-bold text-slate-900">
                ₹{totalBillingGross.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500 leading-snug">
                Pre-Tax: <strong>₹{r2(totalBillingGross - gstBreakdown.totalOutputGst).toLocaleString('en-IN')}</strong> + GST:{' '}
                <strong>₹{gstBreakdown.totalOutputGst.toLocaleString('en-IN')}</strong>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Room + Food/POS + Water + Extra Services
                </div>
                <div className="mt-1">
                  Received on these bills: ₹{financeHubBilling.receivedInRangeForRangeBills?.toLocaleString('en-IN') ?? '0'}
                  {Boolean(financeHubBilling.priorPeriodPaymentsApplied) && (
                    <div>Outside-date receipts applied: ₹{financeHubBilling.priorPeriodPaymentsApplied.toLocaleString('en-IN')}</div>
                  )}
                  {financeHubBilling.excessPaymentsOnRangeBills > 0 && (
                    <div>Excess receipts included above: ₹{financeHubBilling.excessPaymentsOnRangeBills.toLocaleString('en-IN')}</div>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Total Payment Received */}
            <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-sm space-y-1.5 flex flex-col justify-between">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                2. Total Payment Received
              </div>
              <div className="text-xl sm:text-2xl font-serif font-bold text-emerald-700">
                ₹{totalHotelCollections.toLocaleString('en-IN')}
              </div>
              <div className="flex flex-wrap gap-1 pt-0.5">
                <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 text-[10px] font-bold">
                  Cash: ₹{r2(modeBreakdown.Cash.inflow).toLocaleString('en-IN')}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-900 text-[10px] font-bold">
                  UPI: ₹{r2(modeBreakdown.UPI.inflow).toLocaleString('en-IN')}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-purple-50 border border-purple-200 text-purple-900 text-[10px] font-bold">
                  Card: ₹{r2(modeBreakdown.Card.inflow).toLocaleString('en-IN')}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-bold">
                  Bank: ₹{r2(modeBreakdown['Bank Transfer'].inflow).toLocaleString('en-IN')}
                </span>
              </div>
              {financeHubBilling.otherPeriodBillsSettledInRange > 0 && (
                <div className="text-[11px] text-slate-500">
                  Other-date bills settled: ₹{financeHubBilling.otherPeriodBillsSettledInRange.toLocaleString('en-IN')}
                </div>
              )}
            </div>

            {/* 3. Pending Balance Due (Total Open Receivables + Selected-Date Breakdown) */}
            <div className="bg-white p-4 rounded-2xl border border-amber-300 shadow-sm space-y-1.5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
                  3. Pending Balance Due
                </div>
                {allDatesPendingCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPendingDuesFilter('all');
                      setPendingDuesSearch('');
                      setPendingDuesModalOpen(true);
                    }}
                    className="text-[10px] font-bold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-lg transition-colors cursor-pointer"
                  >
                    View {allDatesPendingCount} Bills →
                  </button>
                )}
              </div>
              <div className="text-xl sm:text-2xl font-serif font-bold text-amber-800">
                ₹{allDatesPendingBalanceDue.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-600 leading-snug space-y-0.5">
                <div>
                  <strong>{allDatesPendingCount}</strong> Total Open Guest / Room bill(s) to collect
                </div>
                <div className="flex flex-wrap gap-1 pt-0.5">
                  <span className="px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-bold">
                    In-House ({activeInHousePendingCount}): ₹{activeInHousePendingDue.toLocaleString('en-IN')}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700 text-[10px] font-bold">
                    Checked-Out ({checkedOutPendingCount}): ₹{checkedOutPendingDue.toLocaleString('en-IN')}
                  </span>
                </div>
                {isDateRangeFiltered && (
                  <div className="text-[10px] text-slate-500 pt-0.5">
                    From selected dates: <strong>₹{totalPendingBalanceDue.toLocaleString('en-IN')}</strong> ({pendingDueBookings.length} bill{pendingDueBookings.length === 1 ? '' : 's'})
                  </div>
                )}
              </div>
            </div>

            {/* 4. Total Hotel Expenses */}
            <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-sm space-y-1.5 flex flex-col justify-between">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-rose-700">
                4. Total Hotel Expenses
              </div>
              <div className="text-xl sm:text-2xl font-serif font-bold text-rose-700">
                ₹{totalOperatingExpenses.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500 leading-snug">
                Expenses: ₹{r2(totalPaidExpensesOutflow).toLocaleString('en-IN')} • Petty Cash: ₹
                {r2(directPettyCashSpendsOnly).toLocaleString('en-IN')}
              </div>
            </div>

            {/* 5. Net Balance (Received − Expenses) */}
            <div
              className={`p-4 rounded-2xl border shadow-sm space-y-1.5 flex flex-col justify-between ${
                netReceivedMinusExpenses >= 0
                  ? 'bg-emerald-50/60 border-emerald-300'
                  : 'bg-rose-50/60 border-rose-300'
              }`}
            >
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-800">
                5. Net Balance (Received − Expenses)
              </div>
              <div
                className={`text-xl sm:text-2xl font-serif font-bold ${
                  netReceivedMinusExpenses >= 0 ? 'text-emerald-800' : 'text-rose-800'
                }`}
              >
                {netReceivedMinusExpenses < 0 ? '-' : ''}₹
                {Math.abs(netReceivedMinusExpenses).toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-600 leading-snug">
                Net cash &amp; bank surplus in selected date range
              </div>
            </div>
          </div>

          {/* DATE-WISE DAYBOOK / LEDGER TABLE (EVERY RUPEE IN & OUT) */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#FAFBFD]">
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-amber-600" />
                  Date-Wise Hotel Daybook / Hisaab Ledger ({filteredDaybookEntries.length} Entries)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Every rupee received from Guests / POS / Misc (+) and every Hotel Expense / Refund (-) in one simple ledger
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={daybookSearch}
                    onChange={(e) => setDaybookSearch(e.target.value)}
                    placeholder="Search Guest, Room, Ref, Mode..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                  />
                </div>

                <div className="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-[11px] font-bold">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'in', label: 'Money In (+)' },
                      { id: 'out', label: 'Money Out (-)' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setDaybookTypeFilter(f.id)}
                      className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                        daybookTypeFilter === f.id
                          ? 'bg-slate-900 text-amber-400'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleExportDaybookCsv}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={handlePrintDaybook}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Daybook
                </button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-50 z-10">
                  <tr className="text-[10px] font-extrabold uppercase text-slate-500 border-b border-slate-200">
                    <th className="py-3 px-4 whitespace-nowrap">Date</th>
                    <th className="py-3 px-4">Particulars (Guest &amp; Room / Expense)</th>
                    <th className="py-3 px-4 whitespace-nowrap">Bill / Ref No.</th>
                    <th className="py-3 px-4 whitespace-nowrap">Payment Mode</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap text-emerald-700">Money In (+)</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap text-rose-700">Money Out (-)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDaybookEntries.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-4 text-center text-slate-400">
                        No transactions recorded in the selected date range.
                      </td>
                    </tr>
                  ) : (
                    filteredDaybookEntries.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">
                          {row.date}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-bold text-slate-900">{row.particulars}</div>
                          <div className="text-[11px] text-slate-500">{row.subDetail}</div>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                          {row.refNo}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold text-[10px]">
                            {row.paymentMode}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                          {row.moneyIn > 0 ? `+₹${row.moneyIn.toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-rose-700 whitespace-nowrap">
                          {row.moneyOut > 0 ? `-₹${row.moneyOut.toLocaleString('en-IN')}` : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Secondary Accounting Indicators */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="text-[10px] font-bold uppercase text-slate-400">Petty Cash Drawer</div>
              <div className="text-xl font-bold text-slate-800 mt-1">
                ₹{availablePettyCashBalance.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Float In: ₹{pettyCashReplenishments.toLocaleString('en-IN')} • Spent: ₹{pettyCashSpends.toLocaleString('en-IN')}
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="text-[10px] font-bold uppercase text-slate-400">Outstanding Payables</div>
              <div className="text-xl font-bold text-rose-700 mt-1">
                ₹{totalOutstandingVendorPayables.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Unpaid vendor bills & expenses
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="text-[10px] font-bold uppercase text-slate-400">Gross Operating Profit (GOP)</div>
              <div className={`text-xl font-bold mt-1 ${grossOperatingProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                ₹{grossOperatingProfit.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Operating margin: {ebitdaMarginPercent}%
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <div className="text-[10px] font-bold uppercase text-slate-400">Net GST Payable (5% Slabs)</div>
              <div className="text-xl font-bold text-amber-800 mt-1">
                ₹{Number(gstBreakdown.netGstPayable || 0).toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Output: ₹{Number(gstBreakdown.totalOutputGst || 0).toLocaleString('en-IN')} • ITC: ₹{Number(gstBreakdown.totalInputItc || 0).toLocaleString('en-IN')}
              </div>
            </div>
          </div>

          {/* Payment Mode-wise Breakdown */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-600" />
              Live Payment Mode Liquidity & Flow Breakdown
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              {(['Cash', 'UPI', 'Card', 'Bank Transfer'] as const).map((mode) => {
                const info = modeBreakdown[mode];
                const net = info.inflow - info.outflow;
                return (
                  <div key={mode} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                      <span>{mode} Counter</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] ${net >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                        {net >= 0 ? 'Surplus' : 'Deficit'}
                      </span>
                    </div>
                    <div className="text-lg font-bold text-slate-900">
                      ₹{net.toLocaleString('en-IN')}
                    </div>
                    <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200">
                      <span className="text-emerald-700 font-semibold">+₹{Number(info.inflow || 0).toLocaleString('en-IN')} In</span>
                      <span className="text-rose-700 font-semibold">-₹{Number(info.outflow || 0).toLocaleString('en-IN')} Out</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Inflows vs Recent Expenses Two-Column Feed */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Recent Collections */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Recent Collections ({allIncomeTransactions.length})</h3>
                  <p className="text-[11px] text-slate-500">Auto-synced from Front Desk, POS, Laundry & OTA</p>
                </div>
                <button
                  onClick={() => onSubTabChange('income')}
                  className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
                >
                  View Ledger →
                </button>
              </div>
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {allIncomeTransactions.slice(0, 6).map((item) => (
                  <div key={item.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{item.partyName}</div>
                      <div className="text-[11px] text-slate-500">
                        {item.category} • <span className="font-semibold">{item.sourceModule}</span> ({item.date})
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`font-bold ${item.isRefund ? 'text-rose-700' : 'text-emerald-700'}`}>
                        {item.amount >= 0 ? '+' : ''}₹{Number(item.amount || 0).toLocaleString('en-IN')}
                      </div>
                      <span className="text-[10px] text-slate-400 font-semibold">{item.paymentMode}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Expenses */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Recent Expenses ({filteredExpenses.length})</h3>
                  <p className="text-[11px] text-slate-500">Bills, maintenance, utilities, fuel & supplies (Petty Cash)</p>
                </div>
                <button
                  onClick={() => onSubTabChange('expenses')}
                  className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
                >
                  View Register →
                </button>
              </div>
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {filteredExpenses.slice(0, 6).map((item) => (
                  <div key={item.id} className="p-3.5 flex items-center justify-between hover:bg-slate-50 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{item.category}</div>
                      <div className="text-[11px] text-slate-500">
                        {item.description} • {item.vendorName} ({item.date})
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-rose-700">
                        -₹{Number(item.amount || 0).toLocaleString('en-IN')}
                      </div>
                      <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${item.paymentStatus === 'Pending / Payable' ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>
                        {item.paymentStatus || 'Paid'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
