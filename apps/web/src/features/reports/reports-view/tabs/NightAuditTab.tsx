import React from 'react';
import { showToast } from '@directstay/shared/lib/toast';
import DirtyRoomsPanel from '../../../housekeeping/DirtyRoomsPanel';
import { AlertTriangle } from 'lucide-react';
import { useReportsView } from '../context';

export const NightAuditTab: React.FC = () => {
  const {
    rooms,
    checkins,
    expenses,
    reportType,
    refTodayDate,
    showNightAuditModal,
    setShowNightAuditModal,
    auditCountedCash,
    setAuditCountedCash,
    auditRemarks,
    setAuditRemarks,
    auditSuccessBanner,
    setAuditSuccessBanner,
    computedRangeStart,
    computedRangeEnd,
    selectedDates,
    totalCashCollectedSelected,
    checkedInSelected,
    checkedOutSelected,
    totalPaymentsSelected,
    totalOnlineCollectedSelected,
    occupiedRoomsCount,
    dirtyRoomsCount,
    availableRoomsCount,
    tariffDeviations,
    totalTariffConcession,
    totalTariffUpsell,
    gstExcludedKotOrders,
    foodDeviations,
    totalFoodConcession,
  } = useReportsView();
  return (
    <>
      {reportType === 'nightAudit' && (
        <div className="space-y-6">
          
          <div className="border-b pb-2 hidden print:block mb-4">
            <h2 className="text-lg font-serif font-bold text-luxury-brown-950 uppercase tracking-wider">II. End of Day Night Audit & Operations Summary</h2>
            <p className="text-[10px] text-gray-600">Reconciliation interval from {computedRangeStart} to {computedRangeEnd}. Analysis conducted across {selectedDates.length} selected working dates.</p>
          </div>

          {(() => {
            const selectedCashExpenses = expenses.filter(e => {
              const isSelected = selectedDates.includes(e.date);
              const isCash = (e.paymentMethod === 'Cash' || (e as any).paymentMode === 'Cash');
              return isSelected && isCash;
            }).reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
            const openingCashFloat = 5000;
            const expectedClosingDrawerCash = openingCashFloat + totalCashCollectedSelected - selectedCashExpenses;

            return (
              <>
                {/* Night Audit Operational Action Bar */}
                <div className="bg-gradient-to-r from-slate-900 to-indigo-950 p-4 rounded-2xl text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md border border-indigo-900/60 no-print">
                  <div>
                    <span className="text-[10.5px] font-mono text-indigo-300 uppercase tracking-wider font-extrabold flex items-center gap-1.5">
                      🌙 Operational Night Audit &amp; Cash Drawer Reconciliation
                    </span>
                    <h3 className="text-base font-serif font-bold text-white mt-0.5">
                      Daily Business Closing &amp; Cashier Reconciliation
                    </h3>
                    <p className="text-xs text-slate-300">
                      Balance front-desk cash drawer, verify ledger postings, reconcile discrepancies, and close the business day.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAuditCountedCash(expectedClosingDrawerCash);
                      setShowNightAuditModal(true);
                    }}
                    className="px-4 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer shrink-0"
                  >
                    <span>🌙 Run Night Audit / Close Day</span>
                  </button>
                </div>

                {auditSuccessBanner && (
                  <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-900 text-xs font-mono font-bold flex items-center justify-between">
                    <span>{auditSuccessBanner}</span>
                    <button type="button" onClick={() => setAuditSuccessBanner(null)} className="text-emerald-700 hover:text-emerald-950 cursor-pointer">✕</button>
                  </div>
                )}

                {/* Cash Drawer Reconciliation Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-amber-50/50 p-3.5 rounded-2xl border border-amber-200">
                  <div className="p-3 bg-white rounded-xl border border-amber-200 shadow-2xs">
                    <span className="text-[10px] font-mono uppercase text-slate-500 block font-bold">1. Opening Cash Float</span>
                    <span className="text-lg font-serif font-bold text-slate-900 mt-0.5 block">₹{openingCashFloat.toLocaleString()}</span>
                    <span className="text-[9.5px] text-slate-400 block">Drawer float balance</span>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-emerald-200 shadow-2xs">
                    <span className="text-[10px] font-mono uppercase text-emerald-700 block font-bold">2. Pure Cash Inflows (+)</span>
                    <span className="text-lg font-serif font-bold text-emerald-700 mt-0.5 block">+₹{totalCashCollectedSelected.toLocaleString()}</span>
                    <span className="text-[9.5px] text-emerald-600 block">Stays &amp; front-desk cash</span>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-rose-200 shadow-2xs">
                    <span className="text-[10px] font-mono uppercase text-rose-700 block font-bold">3. Petty Cash Outflows (-)</span>
                    <span className="text-lg font-serif font-bold text-rose-700 mt-0.5 block">-₹{selectedCashExpenses.toLocaleString()}</span>
                    <span className="text-[9.5px] text-rose-600 block">Cash expenses in period</span>
                  </div>
                  <div className="p-3 bg-slate-900 text-white rounded-xl border border-slate-800 shadow-2xs">
                    <span className="text-[10px] font-mono uppercase text-amber-400 block font-bold">4. Expected Drawer Cash</span>
                    <span className="text-lg font-serif font-bold text-white mt-0.5 block">₹{expectedClosingDrawerCash.toLocaleString()}</span>
                    <span className="text-[9.5px] text-slate-300 block">System calculated total</span>
                  </div>
                </div>

                {/* Night Audit Modal */}
                {showNightAuditModal && (
                  <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs animate-fadeIn">
                    <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200">
                      <div className="flex items-center justify-between border-b pb-3">
                        <div>
                          <span className="text-[10px] font-mono uppercase tracking-wider font-extrabold text-indigo-700 block">
                            Night Audit Finalization
                          </span>
                          <h3 className="text-base font-serif font-bold text-slate-900">
                            Close Business Day &amp; Verify Cash
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowNightAuditModal(false)}
                          className="text-slate-400 hover:text-slate-600 font-bold text-lg"
                        >
                          ✕
                        </button>
                      </div>

                      <div className="space-y-3 text-xs">
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 gap-3 font-mono">
                          <div>
                            <span className="text-slate-500 block text-[10px]">Audit Closing Date:</span>
                            <strong className="text-slate-900 text-xs">{computedRangeEnd || refTodayDate}</strong>
                          </div>
                          <div>
                            <span className="text-slate-500 block text-[10px]">Expected Drawer Cash:</span>
                            <strong className="text-slate-900 text-xs">₹{expectedClosingDrawerCash.toLocaleString()}</strong>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-mono font-bold text-slate-700 block uppercase">
                            Actual Cash Counted in Drawer (₹) *
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={auditCountedCash}
                            onChange={(e) => setAuditCountedCash(e.target.value === '' ? '' : Number(e.target.value))}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold text-sm text-slate-900"
                          />
                        </div>

                        {(() => {
                          const counted = Number(auditCountedCash) || 0;
                          const diff = counted - expectedClosingDrawerCash;
                          return (
                            <div className={`p-2.5 rounded-lg border font-mono text-xs flex justify-between items-center ${
                              diff === 0
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : diff > 0
                                ? 'bg-blue-50 border-blue-200 text-blue-800'
                                : 'bg-rose-50 border-rose-200 text-rose-800'
                            }`}>
                              <span>Cash Variance:</span>
                              <strong>
                                {diff === 0 ? '✓ Balanced (₹0 Variance)' : diff > 0 ? `+₹${diff.toLocaleString()} (Excess Cash)` : `-₹${Math.abs(diff).toLocaleString()} (Cash Shortage)`}
                              </strong>
                            </div>
                          );
                        })()}

                        <div className="space-y-1">
                          <label className="text-xs font-mono font-bold text-slate-700 block uppercase">
                            Auditor Remarks / Notes
                          </label>
                          <textarea
                            rows={2}
                            value={auditRemarks}
                            onChange={(e) => setAuditRemarks(e.target.value)}
                            placeholder="e.g. All rooms reconciled. Shift handover complete."
                            className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-2 border-t">
                        <button
                          type="button"
                          onClick={() => setShowNightAuditModal(false)}
                          className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const counted = Number(auditCountedCash) || 0;
                            const diff = counted - expectedClosingDrawerCash;
                            const timestamp = new Date().toISOString();
                            try {
                              sessionStorage.setItem('directstay_last_night_audit', timestamp);
                              sessionStorage.setItem('directstay_last_audit_cash', String(counted));
                            } catch (_) {}
                            setShowNightAuditModal(false);
                            setAuditSuccessBanner(
                              `✓ Business Day Successfully Closed (Night Audit Run). Audit Date: ${computedRangeEnd || refTodayDate} | Counted Cash: ₹${counted.toLocaleString()} | Variance: ${diff === 0 ? 'Balanced' : `₹${diff}`} | Tariff Deviations: ${tariffDeviations.length} | Food Deviations: ${foodDeviations.length}`
                            );
                            showToast(
                              `Night Audit Complete for ${computedRangeEnd || refTodayDate}! Drawer Cash: ₹${counted.toLocaleString()} (${diff === 0 ? 'Balanced' : `Variance ₹${diff}`}).`,
                              'success'
                            );
                          }}
                          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg shadow-sm cursor-pointer"
                        >
                          Confirm &amp; Close Business Day
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </>
            );
          })()}

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white border p-4 rounded-xl text-center shadow-2xs">
              <span className="text-gray-400 text-[10px] uppercase font-mono block">Arrivals (Check-Ins)</span>
              <span className="text-xl font-bold font-serif text-luxury-brown-950 block mt-1">{checkedInSelected.length} Stays</span>
              <span className="text-[9px] text-gray-400 block">Checked-in in selected dates</span>
            </div>
            <div className="bg-white border p-4 rounded-xl text-center shadow-2xs">
              <span className="text-gray-400 text-[10px] uppercase font-mono block">Departures (Checkouts)</span>
              <span className="text-xl font-bold font-serif text-luxury-brown-950 block mt-1">{checkedOutSelected.length} Departures</span>
              <span className="text-[9px] text-gray-400 block">Finalized out of system</span>
            </div>
            <div className="bg-white border p-4 rounded-xl text-center shadow-2xs border-emerald-100">
              <span className="text-emerald-600 text-[10px] uppercase font-mono block">Total Revenue Intake</span>
              <span className="text-xl font-bold font-serif text-emerald-700 block mt-1">₹{totalPaymentsSelected.toLocaleString()}</span>
              <span className="text-[9px] text-gray-500 block">Cash: ₹{totalCashCollectedSelected.toLocaleString()} | Online: ₹{totalOnlineCollectedSelected.toLocaleString()}</span>
            </div>
            <div className="bg-white border p-4 rounded-xl text-center shadow-2xs">
              <span className="text-gray-400 text-[10px] uppercase font-mono block">Occupancy snapshot</span>
              <span className="text-xs font-mono font-bold block mt-1.5 text-luxury-brown-900">
                {occupiedRoomsCount} Occ / {dirtyRoomsCount} Dirty / {availableRoomsCount} Avail
              </span>
              <span className="text-[9px] text-luxury-gold-700 font-semibold block">Active Housekeeping States</span>
            </div>
          </div>

          <DirtyRoomsPanel rooms={rooms} checkins={checkins} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Arrivals register */}
            <div className="bg-white border rounded-2xl p-5 shadow-2xs space-y-3">
              <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-luxury-brown-950 border-b pb-2 flex justify-between items-center">
                <span>Arrival Register (Check-Ins in selected range)</span>
                <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-[9px] font-bold">Inflow Log</span>
              </h3>
              {checkedInSelected.length === 0 ? (
                <p className="text-xs italic text-gray-400 text-center py-6">No arrivals recorded in selected range.</p>
              ) : (
                <div className="max-h-96 overflow-y-auto scrollbar">
                  <ul className="divide-y text-xs space-y-2">
                    {checkedInSelected.map(c => (
                      <li key={c.id} className="pt-2 flex justify-between items-start">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-luxury-brown-950">{c.guestName}</span>
                            <span className="text-[9px] px-1 bg-slate-100 text-gray-500 rounded font-mono">ID: {c.idType || 'Aadhaar'}</span>
                          </div>
                          <span className="text-[10px] text-gray-400 block mt-0.5">Contact: {c.mobile} | Aadhaar: {c.aadhaarNumber || 'N/A'}</span>
                          <span className="text-[10px] text-luxury-gold-600 block font-mono">Checked In: {c.checkInDate} | Out Expected: {c.checkOutDate}</span>
                        </div>
                        <div className="text-right">
                          <span className="px-2 py-0.5 bg-luxury-beige-100 text-luxury-brown-950 rounded text-[10px] font-bold font-mono">Room {c.roomNumber}</span>
                          <span className="text-[10px] block text-emerald-700 font-bold mt-1">₹{Number(c.roomRate || 0).toLocaleString()}/N</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Departures register */}
            <div className="bg-white border rounded-2xl p-5 shadow-2xs space-y-3">
              <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-luxury-brown-950 border-b pb-2 flex justify-between items-center">
                <span>Departures & Settlements (Checkouts in selected range)</span>
                <span className="px-2 py-0.5 bg-rose-50 text-rose-700 rounded text-[9px] font-bold">Outflow Log</span>
              </h3>
              {checkedOutSelected.length === 0 ? (
                <p className="text-xs italic text-gray-400 text-center py-6">No departures finalized in selected range.</p>
              ) : (
                <div className="max-h-96 overflow-y-auto scrollbar">
                  <ul className="divide-y text-xs space-y-2">
                    {checkedOutSelected.map(c => (
                      <li key={c.id} className="pt-2 flex justify-between items-start">
                        <div>
                          <span className="font-bold text-luxury-brown-950 block">{c.guestName}</span>
                          <span className="text-[10px] text-gray-400 block mt-0.5">Checked out with final invoice billing.</span>
                          <span className="text-[10px] text-luxury-gold-600 block font-mono">Checked Out On: {c.checkedOutDateTime ? c.checkedOutDateTime.substring(0, 10) : c.checkOutDate}</span>
                        </div>
                        <div className="text-right">
                          <span className="px-2 py-0.5 bg-slate-100 rounded text-[10px] font-bold font-mono block">Room {c.roomNumber}</span>
                          <span className="text-[10px] text-emerald-700 font-bold block mt-1">Settled</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

          </div>

          {/* Point 5: Night Audit Room Tariff & Food Price Deviation Register */}
          <div className="bg-white border border-amber-300 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="border-b border-amber-100 pb-3 flex flex-wrap justify-between items-center gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  Room Tariff &amp; Food Price Deviation Report (Fixed vs Charged Audit)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tracks every deviation in Check-In Room Tariffs (plus separate discounts) and KOT Food Item Prices / GST Exclusions from fixed catalog rates.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <span className="px-2.5 py-1 bg-amber-50 text-amber-900 border border-amber-200 rounded-lg text-xs font-mono font-bold">
                  Room Deviations: {tariffDeviations.length} (-₹{totalTariffConcession.toLocaleString('en-IN')}{totalTariffUpsell > 0 ? ` / +₹${totalTariffUpsell.toLocaleString('en-IN')}` : ''})
                </span>
                <span className="px-2.5 py-1 bg-orange-50 text-orange-900 border border-orange-200 rounded-lg text-xs font-mono font-bold">
                  Food KOT Deviations: {foodDeviations.length} (-₹{totalFoodConcession.toLocaleString('en-IN')})
                </span>
                {gstExcludedKotOrders.length > 0 && (
                  <span className="px-2.5 py-1 bg-rose-50 text-rose-800 border border-rose-200 rounded-lg text-xs font-mono font-bold">
                    GST-Excluded KOTs: {gstExcludedKotOrders.length}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* 1. Room Tariff & Discount Deviations Table */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-bold font-mono uppercase text-slate-800">1. Room Tariff &amp; Discount Deviations</h4>
                  <span className="text-[10px] text-slate-600 font-mono font-bold">
                    Total Concession: ₹{totalTariffConcession.toLocaleString('en-IN')}
                  </span>
                </div>
                {tariffDeviations.length === 0 ? (
                  <div className="p-4 bg-emerald-50/50 border border-emerald-100 rounded-xl text-center text-xs text-emerald-700">
                    ✓ All stays in selected dates were billed at fixed catalog rack tariff with ₹0 extra discount.
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left text-[11px] divide-y divide-slate-200">
                      <thead className="bg-slate-50 font-mono uppercase text-[9.5px] font-bold text-slate-600">
                        <tr>
                          <th className="p-2">Guest &amp; Room</th>
                          <th className="p-2 text-right">Fixed Rack</th>
                          <th className="p-2 text-right">Charged</th>
                          <th className="p-2 text-right">Extra Disc.</th>
                          <th className="p-2 text-right">Net Deviation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {tariffDeviations.map(d => (
                          <tr key={d.id} className="hover:bg-amber-50/30">
                            <td className="p-2">
                              <div className="font-bold text-slate-900">{d.guestName} (Rm {d.roomNumber})</div>
                              <div className="text-[9.5px] font-mono text-slate-500">
                                {d.date} • {d.nights}N • By: {d.staffName}
                              </div>
                            </td>
                            <td className="p-2 text-right font-mono text-slate-600">₹{d.standardRate.toLocaleString('en-IN')}/N</td>
                            <td className="p-2 text-right font-mono font-bold text-slate-900">₹{d.chargedRate.toLocaleString('en-IN')}/N</td>
                            <td className="p-2 text-right font-mono text-amber-800">
                              {d.discountAmount > 0 ? `-₹${d.discountAmount.toLocaleString('en-IN')}` : '₹0'}
                            </td>
                            <td className="p-2 text-right font-mono font-bold">
                              <span className={d.netVariance < 0 ? 'text-rose-600' : 'text-emerald-700'}>
                                {d.netVariance < 0
                                  ? `-₹${Math.abs(d.netVariance).toLocaleString('en-IN')}`
                                  : `+₹${d.netVariance.toLocaleString('en-IN')}`}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* 2. Food & Beverage KOT Price & GST Deviations Table */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-bold font-mono uppercase text-slate-800">2. Food Item Price &amp; KOT GST Deviations</h4>
                  <span className="text-[10px] text-slate-600 font-mono font-bold">
                    Price Deviations: {foodDeviations.length} | Non-GST KOTs: {gstExcludedKotOrders.length}
                  </span>
                </div>
                {foodDeviations.length === 0 && gstExcludedKotOrders.length === 0 ? (
                  <div className="p-4 bg-emerald-50/50 border border-emerald-100 rounded-xl text-center text-xs text-emerald-700">
                    ✓ All KOT food items in selected dates were billed at fixed menu prices with standard GST.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {foodDeviations.length > 0 && (
                      <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-72 overflow-y-auto">
                        <table className="w-full text-left text-[11px] divide-y divide-slate-200">
                          <thead className="bg-slate-50 font-mono uppercase text-[9.5px] font-bold text-slate-600">
                            <tr>
                              <th className="p-2">KOT &amp; Food Item</th>
                              <th className="p-2 text-right">Menu Fixed</th>
                              <th className="p-2 text-right">KOT Price</th>
                              <th className="p-2 text-right">Deviation</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {foodDeviations.map((f, idx) => (
                              <tr key={idx} className="hover:bg-orange-50/30">
                                <td className="p-2">
                                  <div className="font-bold text-slate-900">
                                    {f.itemName} × {f.quantity}
                                  </div>
                                  <div className="text-[9.5px] font-mono text-slate-500">
                                    #{f.orderNumber} • {f.guestLabel} {f.isWithoutGst ? '• [GST Excluded]' : ''}
                                  </div>
                                </td>
                                <td className="p-2 text-right font-mono text-slate-600">₹{f.menuPrice.toLocaleString('en-IN')}</td>
                                <td className="p-2 text-right font-mono font-bold text-slate-900">₹{f.chargedPrice.toLocaleString('en-IN')}</td>
                                <td className="p-2 text-right font-mono font-bold">
                                  <span className={f.lineDiff < 0 ? 'text-rose-600' : 'text-emerald-700'}>
                                    {f.lineDiff < 0
                                      ? `-₹${Math.abs(f.lineDiff).toLocaleString('en-IN')}`
                                      : `+₹${f.lineDiff.toLocaleString('en-IN')}`}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {gstExcludedKotOrders.length > 0 && (
                      <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] space-y-1">
                        <div className="font-mono font-bold uppercase text-[10px] text-amber-900">
                          KOT Orders Printed with GST Excluded (0% Tax):
                        </div>
                        {gstExcludedKotOrders.map(ko => (
                          <div key={ko.id} className="flex justify-between items-center font-mono text-slate-700">
                            <span>
                              #{ko.orderNumber} • {ko.roomNumber ? `Room ${ko.roomNumber}` : ko.tableNo ? `Table ${ko.tableNo}` : (ko.guestName || 'Walk-in')}
                            </span>
                            <span className="font-bold text-amber-900">₹{Number(ko.grandTotal || 0).toLocaleString('en-IN')} (No GST)</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      )}
    </>
  );
};
