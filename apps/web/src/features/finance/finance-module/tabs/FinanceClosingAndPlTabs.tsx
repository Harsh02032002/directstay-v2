import React from 'react';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { useFinanceModule } from '../context';

export const FinanceClosingAndPlTabs: React.FC = () => {
  const {
    effectiveSubTab,
    filteredDailyClosings,
    totalPaidExpensesOutflow,
    directPettyCashSpendsOnly,
    totalPaidReimbursements,
    operatingRevenueBreakdown,
    totalOperatingRevenue,
    totalOperatingExpenses,
    grossOperatingProfit,
    dcDate,
    setDcDate,
    dcOpeningCash,
    setDcOpeningCash,
    dcPhysicalCash,
    setDcPhysicalCash,
    dcClosedBy,
    setDcClosedBy,
    dcDenominations,
    setDcDenominations,
    shiftCashInflows,
    shiftCashOutflows,
    expectedShiftCash,
    computedDenominationsTotal,
    gstBreakdown,
    handleShiftClosingSubmit,
  } = useFinanceModule();
  return (
    <>
      {effectiveSubTab === 'daily_closing' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Shift Closing Form */}
          <form
            onSubmit={handleShiftClosingSubmit}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3.5 h-fit text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Close Shift & Verify Drawer Cash</h3>
            </div>
            <p className="text-[11px] text-slate-500">
              Pulls actual Cash Room Collections, Cash POS Sales, Cash Refunds & Cash Expenses for the selected date. Never includes UPI/Card.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Shift Date</label>
                <input
                  type="date"
                  value={dcDate}
                  onChange={(e) => setDcDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Opening Cash Float (₹) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={dcOpeningCash || ''}
                  onChange={(e) => setDcOpeningCash(Number(e.target.value))}
                  placeholder="5000"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
            </div>

            {/* Shift Breakdown Box */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">+ Room Booking Cash In:</span>
                <span className="font-bold text-emerald-700">+₹{Number(shiftCashInflows.roomCash || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">+ POS & Misc Cash In:</span>
                <span className="font-bold text-emerald-700">+₹{(shiftCashInflows.posCash + shiftCashInflows.miscCash).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">- Cash Expenses & Refunds Out:</span>
                <span className="font-bold text-rose-700">-₹{Number(shiftCashOutflows.total || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold text-slate-900">
                <span>Expected System Cash:</span>
                <span>₹{expectedShiftCash.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Denomination Breakdown (Optional) */}
            <div className="border border-slate-200 p-3 rounded-xl bg-slate-50/50 space-y-2">
              <div className="text-[11px] font-bold text-slate-700 uppercase">Cash Denomination Count:</div>
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-400">₹500 x</span>
                  <input
                    type="number"
                    min={0}
                    value={dcDenominations['500'] || ''}
                    onChange={(e) => setDcDenominations({ ...dcDenominations, '500': Number(e.target.value) })}
                    className="w-full px-2 py-1 border rounded bg-white font-bold"
                  />
                </div>
                <div>
                  <span className="text-slate-400">₹200 x</span>
                  <input
                    type="number"
                    min={0}
                    value={dcDenominations['200'] || ''}
                    onChange={(e) => setDcDenominations({ ...dcDenominations, '200': Number(e.target.value) })}
                    className="w-full px-2 py-1 border rounded bg-white font-bold"
                  />
                </div>
                <div>
                  <span className="text-slate-400">₹100 x</span>
                  <input
                    type="number"
                    min={0}
                    value={dcDenominations['100'] || ''}
                    onChange={(e) => setDcDenominations({ ...dcDenominations, '100': Number(e.target.value) })}
                    className="w-full px-2 py-1 border rounded bg-white font-bold"
                  />
                </div>
              </div>
              {computedDenominationsTotal > 0 && (
                <div className="text-[11px] font-bold text-blue-700">
                  Denominations Total: ₹{computedDenominationsTotal.toLocaleString('en-IN')}
                </div>
              )}
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Physical Cash Counted in Drawer (₹) *</label>
              <input
                type="number"
                min={0}
                required
                value={computedDenominationsTotal > 0 ? computedDenominationsTotal : (dcPhysicalCash || '')}
                onChange={(e) => setDcPhysicalCash(Number(e.target.value))}
                placeholder={String(expectedShiftCash)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-sm"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Shift Handover Closed By *</label>
              <input
                type="text"
                required
                value={dcClosedBy}
                onChange={(e) => setDcClosedBy(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer transition shadow-sm"
            >
              ✓ Complete Shift Cash Closing
            </button>
          </form>

          {/* Daily Shift Closing Registry */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                Daily Shift Cash Closing & Handover Register ({filteredDailyClosings.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-500 border-b border-slate-200">
                    <th className="py-3 px-4">Shift Date</th>
                    <th className="py-3 px-4 text-right">Opening</th>
                    <th className="py-3 px-4 text-right">Cash In</th>
                    <th className="py-3 px-4 text-right">Cash Out</th>
                    <th className="py-3 px-4 text-right">Expected</th>
                    <th className="py-3 px-4 text-right">Physical</th>
                    <th className="py-3 px-4 text-center">Variance / Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredDailyClosings.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No shift closings saved yet for the selected date range. Complete today's drawer count on the left.
                      </td>
                    </tr>
                  ) : (
                    filteredDailyClosings.map((dc) => (
                      <tr key={dc.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {dc.date}
                          <div className="text-[10px] text-slate-400 font-normal">{dc.closedBy}</div>
                        </td>
                        <td className="py-3 px-4 text-right">₹{Number(dc.openingCash || 0).toLocaleString('en-IN')}</td>
                        <td className="py-3 px-4 text-right font-semibold text-emerald-700">
                          +₹{((dc.roomCashIn || 0) + (dc.posCashIn || 0)).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-semibold text-rose-700">
                          -₹{Number(dc.cashExpensesOut || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-slate-900">
                          ₹{Number(dc.expectedClosing || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right font-bold text-blue-700">
                          ₹{Number(dc.physicalCounted || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              dc.discrepancy === 0
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {dc.discrepancy === 0 ? 'Exact Balanced' : `Var: ₹${Number(dc.discrepancy || 0).toLocaleString('en-IN')}`}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          12. P&L & 5% GST SUMMARY (READ-ONLY REPORTING)
         ===================================================================== */}
      {effectiveSubTab === 'pl_reports' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* P&L Statement */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-serif font-bold text-slate-900">Hotel Profit & Loss Statement</h3>
                <p className="text-xs text-slate-500">Live dynamic accounting statement (Filtered by Date Range)</p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs">
                GOP: ₹{grossOperatingProfit.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-bold text-slate-800 uppercase text-[10px] tracking-wider text-slate-400">
                Operating Revenue Inflows:
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Room &amp; Stay Revenue (Pre-Tax)</span>
                <span className="font-bold text-emerald-700">
                  ₹{operatingRevenueBreakdown.roomPreTax.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Room-Billed Food, Water &amp; Add-Ons (Pre-Tax)</span>
                <span className="font-bold text-emerald-700">
                  ₹{operatingRevenueBreakdown.roomAddOnsPreTax.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Counter POS Food &amp; Beverage (Pre-Tax)</span>
                <span className="font-bold text-emerald-700">
                  ₹{operatingRevenueBreakdown.counterPosPreTax.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Counter Laundry &amp; Misc Income (Pre-Tax)</span>
                <span className="font-bold text-emerald-700">
                  ₹{r2(operatingRevenueBreakdown.counterLaundryPreTax + operatingRevenueBreakdown.miscPreTax).toLocaleString('en-IN')}
                </span>
              </div>
              {operatingRevenueBreakdown.refunds > 0 && (
                <div className="flex justify-between py-1.5 border-b border-slate-100 text-rose-700">
                  <span>Less: Guest Refunds</span>
                  <span className="font-bold">-₹{operatingRevenueBreakdown.refunds.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between py-2 bg-emerald-50/70 px-3 rounded-xl font-bold text-emerald-900">
                <span>Total Operating Revenue (Pre-Tax)</span>
                <span>₹{totalOperatingRevenue.toLocaleString('en-IN')}</span>
              </div>

              <div className="font-bold text-slate-800 uppercase text-[10px] tracking-wider text-slate-400 pt-3">
                Operating Expenses:
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Operational & Extra Expenses Paid</span>
                <span className="font-bold text-rose-700">-₹{totalPaidExpensesOutflow.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Petty Cash Daily Outflows</span>
                <span className="font-bold text-rose-700">-₹{directPettyCashSpendsOnly.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Settled Staff Reimbursements</span>
                <span className="font-bold text-rose-700">-₹{totalPaidReimbursements.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-2 bg-rose-50/70 px-3 rounded-xl font-bold text-rose-900">
                <span>Total Operating Expenses</span>
                <span>-₹{totalOperatingExpenses.toLocaleString('en-IN')}</span>
              </div>

              <div className="flex justify-between py-3 bg-slate-900 text-white px-4 rounded-xl font-bold text-sm mt-3">
                <span>Net Operating Profit / EBITDA</span>
                <span className={grossOperatingProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  ₹{grossOperatingProfit.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          {/* GST Tax Summary (0%, 5%, 12%, 18% Slabs) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-serif font-bold text-slate-900">GST Output vs Input Tax Credit (ITC)</h3>
                <p className="text-xs text-slate-500">Tax compliance calculation based on actual invoices</p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 font-bold text-xs">
                Payable: ₹{Number(gstBreakdown.netGstPayable || 0).toLocaleString('en-IN')}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">Taxable Operating Revenue Base</span>
                <span className="font-bold text-slate-800">₹{Number(gstBreakdown.outputTaxable || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Output CGST (Central Tax)</span>
                <span className="font-semibold text-slate-800">₹{Number(gstBreakdown.outputCgst || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Output SGST (State Tax)</span>
                <span className="font-semibold text-slate-800">₹{Number(gstBreakdown.outputSgst || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-2 bg-slate-50 px-3 rounded-xl font-bold text-slate-900">
                <span>Total Output GST Collected</span>
                <span>₹{Number(gstBreakdown.totalOutputGst || 0).toLocaleString('en-IN')}</span>
              </div>

              <div className="flex justify-between py-1.5 border-b border-slate-100 pt-3">
                <span className="text-slate-600">Input CGST Credit on Purchases</span>
                <span className="font-semibold text-emerald-700">₹{Number(gstBreakdown.inputCgst || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-600">Input SGST Credit on Purchases</span>
                <span className="font-semibold text-emerald-700">₹{Number(gstBreakdown.inputSgst || 0).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between py-2 bg-emerald-50 px-3 rounded-xl font-bold text-emerald-900">
                <span>Total Eligible Input Tax Credit (ITC)</span>
                <span>-₹{Number(gstBreakdown.totalInputItc || 0).toLocaleString('en-IN')}</span>
              </div>

              <div className="flex justify-between py-3 bg-amber-500 text-slate-950 px-4 rounded-xl font-extrabold text-sm mt-3">
                <span>Net GST Payable to Government</span>
                <span>₹{Number(gstBreakdown.netGstPayable || 0).toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
