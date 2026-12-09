import React from 'react';
import { formatCurrency, formatDate } from '../../../../shared/lib/formatters';
import { callAuthoritativeBillingApi, generateIdempotencyKey, publishAuthoritativeStatePatch } from '../../../../data/billingApi';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { normalizeDateStr, isDateInRange } from '../constants';
import { useReportsModule } from '../context';

export const NightAuditFlashTab: React.FC = () => {
  const {
    rooms,
    appCheckins,
    appPosOrders,
    appPosItems,
    appRooms,
    hotelId,
    fromDate,
    toDate,
    currentTab,
    showNightAuditModal,
    setShowNightAuditModal,
    nightAuditDrawerCash,
    setNightAuditDrawerCash,
    nightAuditRemarks,
    setNightAuditRemarks,
    nightAuditSuccessBanner,
    setNightAuditSuccessBanner,
    nightDrawer,
    nightDrawerNote,
    rangeBookings,
    inhouseBookings,
  } = useReportsModule();
  return (
    <>
      {/* 10. NIGHT AUDIT FLASH REPORT */}
      {currentTab === 'night_audit' && (() => {
        const openingCashFloat = Number(nightDrawer?.openingBalance) || 0;
        const pureCashCollected = Number(nightDrawer?.totals?.cash) || 0;
        const expectedClosingCash = Number(nightDrawer?.expectedClosingCash) || 0;
        const digitalCollected =
          (Number(nightDrawer?.totals?.upi) || 0) + (Number(nightDrawer?.totals?.icici) || 0);

        // Night Audit: Room Tariff & Food Price Deviation (fixed catalog vs actually charged)
        const naStays = appCheckins.filter((c) => {
          const st = String((c as any).status || '').toLowerCase();
          if (st === 'cancelled' || st === 'no-show' || st === 'draft') return false;
          const ci = normalizeDateStr(c.checkInDate);
          const co = normalizeDateStr(c.checkedOutDateTime || c.checkOutDate) || ci;
          if (!ci) return false;
          return (!toDate || ci <= toDate) && (!fromDate || co >= fromDate);
        });
        const tariffDeviations = naStays
          .map((c) => {
            const rm = appRooms.find((r) => r.number === c.roomNumber);
            const standardRate =
              Number((c as any).originalRate) > 0 ? Number((c as any).originalRate) : Number(rm?.rate || 0);
            const chargedRate = Number(c.roomRate || 0);
            const ci = normalizeDateStr(c.checkInDate);
            const co = normalizeDateStr(c.checkOutDate) || ci;
            const nightsCount = Math.max(
              1,
              Number((c as any).nights || (c as any).stayNights) ||
                (ci && co ? Math.round((new Date(co).getTime() - new Date(ci).getTime()) / 86400000) : 1)
            );
            const discountVal = Number((c as any).discount ?? (c as any).discountAmount ?? 0);
            const perNightDiff = standardRate > 0 ? chargedRate - standardRate : 0;
            const stayTariffDiff = perNightDiff * nightsCount;
            return {
              id: c.id,
              date: ci,
              guestName: c.guestName,
              roomNumber: c.roomNumber,
              nights: nightsCount,
              standardRate,
              chargedRate,
              perNightDiff,
              discountAmount: discountVal,
              stayTariffDiff,
              netVariance: stayTariffDiff - discountVal,
            };
          })
          .filter((d) => Math.abs(d.perNightDiff) >= 0.5 || d.discountAmount > 0);
        const totalTariffConcession = tariffDeviations.reduce(
          (s, d) => s + (d.stayTariffDiff < 0 ? Math.abs(d.stayTariffDiff) : 0) + d.discountAmount,
          0
        );

        const naPosOrders = appPosOrders.filter(
          (o) => o && o.status !== 'Cancelled' && isDateInRange(o.date, fromDate, toDate)
        );
        const gstExcludedKots = naPosOrders.filter((o) => (o as any).isWithoutGst === true);
        const foodDeviations = naPosOrders.flatMap((o) =>
          (o.items || [])
            .map((it: any) => {
              const catItem = appPosItems.find(
                (p) =>
                  p.id === it.itemId ||
                  p.name.trim().toLowerCase() === String(it.itemName || '').trim().toLowerCase()
              );
              const menuPrice =
                it.menuPrice !== undefined ? Number(it.menuPrice) : Number(catItem?.price ?? it.price);
              const chargedPrice = Number(it.price || 0);
              const unitDiff = chargedPrice - menuPrice;
              const qty = Number(it.quantity || 1);
              return {
                orderNumber: o.orderNumber,
                label: o.roomNumber
                  ? `Room ${o.roomNumber}`
                  : (o as any).tableNo
                  ? `Table ${(o as any).tableNo}`
                  : o.guestName || 'Walk-in',
                itemName: it.itemName,
                quantity: qty,
                menuPrice,
                chargedPrice,
                lineDiff: unitDiff * qty,
                unitDiff,
                isWithoutGst: Boolean((o as any).isWithoutGst),
              };
            })
            .filter((f) => Math.abs(f.unitDiff) >= 0.5)
        );
        const totalFoodConcession = foodDeviations.reduce(
          (s, f) => s + (f.lineDiff < 0 ? Math.abs(f.lineDiff) : 0),
          0
        );

        return (
          <div className="space-y-4">
            {/* Night Audit Operational Action Bar */}
            <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-4 rounded-2xl text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md border border-indigo-900/60">
              <div>
                <span className="text-[10px] font-mono text-indigo-300 uppercase tracking-wider font-extrabold flex items-center gap-1.5">
                  🌙 Operational Night Audit &amp; Business Day Closing
                </span>
                <h3 className="text-base font-serif font-bold text-white mt-0.5">
                  Daily Cash Drawer Reconciliation &amp; Flash Ledger
                </h3>
                <p className="text-xs text-slate-300">
                  Verify pure cash balance, audit occupancy snapshot, reconcile drawer variance, and finalize the business day.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNightAuditDrawerCash(expectedClosingCash);
                  setShowNightAuditModal(true);
                }}
                className="px-4 py-2.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold rounded-xl text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer shrink-0"
              >
                <span>🌙 Run Night Audit / Close Day</span>
              </button>
            </div>

            {nightAuditSuccessBanner && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-900 text-xs font-mono font-bold flex items-center justify-between">
                <span>{nightAuditSuccessBanner}</span>
                <button
                  type="button"
                  onClick={() => setNightAuditSuccessBanner(null)}
                  className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {nightDrawerNote && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
                {nightDrawerNote} A fixed opening float is not used.
              </div>
            )}
            {/* Cash Drawer Reconciliation Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-amber-50/50 p-3.5 rounded-2xl border border-amber-200">
              <div className="p-3 bg-white rounded-xl border border-amber-200 shadow-2xs">
                <span className="text-[10px] font-mono uppercase text-slate-500 block font-bold">1. Opening Cash Float</span>
                <span className="text-lg font-serif font-bold text-slate-900 mt-0.5 block">{formatCurrency(openingCashFloat)}</span>
                <span className="text-[9.5px] text-slate-400 block">Drawer float balance</span>
              </div>
              <div className="p-3 bg-white rounded-xl border border-emerald-200 shadow-2xs">
                <span className="text-[10px] font-mono uppercase text-emerald-700 block font-bold">2. Pure Cash Inflows (+)</span>
                <span className="text-lg font-serif font-bold text-emerald-700 mt-0.5 block">+{formatCurrency(pureCashCollected)}</span>
                <span className="text-[9.5px] text-emerald-600 block">Cash collected in period</span>
              </div>
              <div className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs">
                <span className="text-[10px] font-mono uppercase text-slate-500 block font-bold">3. Digital / UPI Payments</span>
                <span className="text-lg font-serif font-bold text-indigo-700 mt-0.5 block">
                  {formatCurrency(digitalCollected)}
                </span>
                <span className="text-[9.5px] text-indigo-500 block">Bank / UPI / Card settlements</span>
              </div>
              <div className="p-3 bg-slate-900 text-white rounded-xl border border-slate-800 shadow-2xs">
                <span className="text-[10px] font-mono uppercase text-amber-400 block font-bold">4. Expected Drawer Cash</span>
                <span className="text-lg font-serif font-bold text-white mt-0.5 block">{formatCurrency(expectedClosingCash)}</span>
                <span className="text-[9.5px] text-slate-300 block">System calculated total</span>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <div className="text-xs text-slate-500 font-semibold">Occupancy in Range</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">
                  {rooms && rooms.length > 0
                    ? Math.round(
                        (inhouseBookings.length / Math.max(1, rooms.length)) * 100
                      )
                    : 0}
                  %
                </div>
                <div className="text-[11px] text-emerald-600 mt-0.5">
                  {inhouseBookings.length} / {rooms ? rooms.length : 0} Rooms
                </div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <div className="text-xs text-slate-500 font-semibold">Room Tariff Revenue</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">
                  {formatCurrency(rangeBookings.reduce((s, b) => s + b.roomSubtotal, 0))}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">Excl. Taxes &amp; POS</div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200">
                <div className="text-xs text-slate-500 font-semibold">POS &amp; Add-On Charges</div>
                <div className="text-2xl font-extrabold text-amber-700 mt-1">
                  {formatCurrency(rangeBookings.reduce((s, b) => s + b.otherServicesTotal, 0))}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">Posted to Room Folios</div>
              </div>
              <div className="bg-slate-900 p-4 rounded-2xl text-white">
                <div className="text-xs text-amber-400 font-semibold">GST Tax Liability</div>
                <div className="text-2xl font-extrabold text-white mt-1">
                  {formatCurrency(rangeBookings.reduce((s, b) => s + b.taxAmount, 0))}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">CGST + SGST (room &amp; food at their own rates)</div>
              </div>
            </div>

            {/* Night Audit: Room Tariff & Food Price Deviation Register */}
            <div className="bg-white border border-amber-300 rounded-2xl p-5 shadow-2xs space-y-4" data-testid="night-audit-deviation">
              <div className="border-b border-amber-100 pb-3 flex flex-wrap justify-between items-center gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Room Tariff &amp; Food Price Deviation Report (Fixed vs Charged)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Check-In room tariff / discount changes and KOT food price / GST-excluded changes versus fixed catalog rates.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs font-mono font-bold">
                  <span className="px-2.5 py-1 bg-amber-50 text-amber-900 border border-amber-200 rounded-lg">
                    Room Deviations: {tariffDeviations.length} (-{formatCurrency(totalTariffConcession)})
                  </span>
                  <span className="px-2.5 py-1 bg-orange-50 text-orange-900 border border-orange-200 rounded-lg">
                    Food Deviations: {foodDeviations.length} (-{formatCurrency(totalFoodConcession)})
                  </span>
                  {gstExcludedKots.length > 0 && (
                    <span className="px-2.5 py-1 bg-rose-50 text-rose-800 border border-rose-200 rounded-lg">
                      GST-Excluded KOTs: {gstExcludedKots.length}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <h4 className="text-xs font-bold font-mono uppercase text-slate-800">1. Room Tariff &amp; Discount Deviations</h4>
                  {tariffDeviations.length === 0 ? (
                    <div className="p-4 bg-emerald-50/50 border border-emerald-100 rounded-xl text-center text-xs text-emerald-700">
                      ✓ All stays in this period were billed at the fixed rack tariff with no extra discount.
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
                          {tariffDeviations.map((d) => (
                            <tr key={d.id}>
                              <td className="p-2">
                                <div className="font-bold text-slate-900">{d.guestName} (Rm {d.roomNumber})</div>
                                <div className="text-[9.5px] font-mono text-slate-500">{d.date} • {d.nights}N</div>
                              </td>
                              <td className="p-2 text-right font-mono">{formatCurrency(d.standardRate)}/N</td>
                              <td className="p-2 text-right font-mono font-bold">{formatCurrency(d.chargedRate)}/N</td>
                              <td className="p-2 text-right font-mono text-amber-800">
                                {d.discountAmount > 0 ? `-${formatCurrency(d.discountAmount)}` : '₹0'}
                              </td>
                              <td className="p-2 text-right font-mono font-bold">
                                <span className={d.netVariance < 0 ? 'text-rose-600' : 'text-emerald-700'}>
                                  {d.netVariance < 0 ? '-' : '+'}
                                  {formatCurrency(Math.abs(d.netVariance))}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-bold font-mono uppercase text-slate-800">2. Food Item Price &amp; KOT GST Deviations</h4>
                  {foodDeviations.length === 0 && gstExcludedKots.length === 0 ? (
                    <div className="p-4 bg-emerald-50/50 border border-emerald-100 rounded-xl text-center text-xs text-emerald-700">
                      ✓ All KOT food items in this period were billed at fixed menu prices with standard GST.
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
                                <tr key={`${f.orderNumber}-${idx}`}>
                                  <td className="p-2">
                                    <div className="font-bold text-slate-900">{f.itemName} × {f.quantity}</div>
                                    <div className="text-[9.5px] font-mono text-slate-500">
                                      #{f.orderNumber} • {f.label} {f.isWithoutGst ? '• [GST Excluded]' : ''}
                                    </div>
                                  </td>
                                  <td className="p-2 text-right font-mono">{formatCurrency(f.menuPrice)}</td>
                                  <td className="p-2 text-right font-mono font-bold">{formatCurrency(f.chargedPrice)}</td>
                                  <td className="p-2 text-right font-mono font-bold">
                                    <span className={f.lineDiff < 0 ? 'text-rose-600' : 'text-emerald-700'}>
                                      {f.lineDiff < 0 ? '-' : '+'}
                                      {formatCurrency(Math.abs(f.lineDiff))}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      {gstExcludedKots.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] space-y-1">
                          <div className="font-mono font-bold uppercase text-[10px] text-amber-900">
                            KOT Orders Printed with GST Excluded:
                          </div>
                          {gstExcludedKots.map((ko) => (
                            <div key={ko.id} className="flex justify-between font-mono text-slate-700">
                              <span>#{ko.orderNumber} • {ko.roomNumber ? `Room ${ko.roomNumber}` : (ko as any).tableNo ? `Table ${(ko as any).tableNo}` : ko.guestName || 'Walk-in'}</span>
                              <span className="font-bold text-amber-900">{formatCurrency(Number(ko.grandTotal || 0))} (No GST)</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Night Audit Modal */}
            {showNightAuditModal && (
              <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
                <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-200">
                  <div className="flex items-center justify-between border-b pb-3">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider font-extrabold text-indigo-700 block">
                        Night Audit Finalization
                      </span>
                      <h3 className="text-base font-serif font-bold text-slate-900">
                        Close Business Day &amp; Verify Cash Drawer
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowNightAuditModal(false)}
                      className="text-slate-400 hover:text-slate-600 font-bold text-lg cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 gap-3 font-mono">
                      <div>
                        <span className="text-slate-500 block text-[10px]">Audit Date Range:</span>
                        <strong className="text-slate-900 text-xs">{formatDate(toDate)}</strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[10px]">Expected Drawer Cash:</span>
                        <strong className="text-slate-900 text-xs">{formatCurrency(expectedClosingCash)}</strong>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-mono font-bold text-slate-700 block uppercase">
                        Actual Physical Cash in Drawer (₹) *
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={nightAuditDrawerCash}
                        onChange={(e) => setNightAuditDrawerCash(e.target.value === '' ? '' : Number(e.target.value))}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold text-sm text-slate-900"
                      />
                    </div>

                    {(() => {
                      const counted = Number(nightAuditDrawerCash) || 0;
                      const diff = counted - expectedClosingCash;
                      return (
                        <div
                          className={`p-2.5 rounded-lg border font-mono text-xs flex justify-between items-center ${
                            diff === 0
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : diff > 0
                              ? 'bg-blue-50 border-blue-200 text-blue-800'
                              : 'bg-rose-50 border-rose-200 text-rose-800'
                          }`}
                        >
                          <span>Cash Variance:</span>
                          <strong>
                            {diff === 0
                              ? '✓ Balanced (₹0 Variance)'
                              : diff > 0
                              ? `+${formatCurrency(diff)} (Excess Cash)`
                              : `-${formatCurrency(Math.abs(diff))} (Cash Shortage)`}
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
                        value={nightAuditRemarks}
                        onChange={(e) => setNightAuditRemarks(e.target.value)}
                        placeholder="e.g. Day closed. All room tariffs posted to guest folios. Drawer verified."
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
                        const counted = Number(nightAuditDrawerCash) || 0;
                        const diff = counted - expectedClosingCash;
                        callAuthoritativeBillingApi<any>('/api/reports/night-audit', {
                          hotelId,
                          date: toDate || getTodayIst(),
                          actualCash: counted,
                          notes: nightAuditRemarks,
                          idempotencyKey: generateIdempotencyKey('NA'),
                        })
                          .then((saved) => {
                            if (Array.isArray(saved?.dailyClosings)) {
                              publishAuthoritativeStatePatch({
                                hotelId: saved.hotelId || hotelId,
                                stateRevision: saved.stateRevision,
                                dailyClosings: saved.dailyClosings,
                                auditLogs: saved.auditLogs,
                              });
                            }
                            const variance = Number(saved?.closing?.discrepancy ?? diff);
                            setShowNightAuditModal(false);
                            setNightAuditSuccessBanner(
                              `Business day closed. Audit date ${formatDate(toDate)} | Counted cash ${formatCurrency(counted)} | Variance ${variance === 0 ? 'Balanced' : formatCurrency(variance)}`
                            );
                          })
                          .catch((err: any) => {
                            alert(err?.message || 'Night Audit was not saved.');
                          });
                      }}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg shadow-sm cursor-pointer"
                    >
                      Confirm &amp; Close Business Day
                    </button>
                  </div>
                </div>
              </div>
            )}

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-3">
              Night Audit Manager Flash Breakdown by Room Category
            </h3>
            <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                  <th className="py-3 px-4">Room Category</th>
                  <th className="py-3 px-4">Total Inventory</th>
                  <th className="py-3 px-4">Occupied</th>
                  <th className="py-3 px-4">Available</th>
                  <th className="py-3 px-4">Dirty / Cleaning</th>
                  <th className="py-3 px-4">Blocked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {['AC Rooms', 'Non-AC Rooms', 'Special Room', 'Delux', 'Standard', 'Deluxe AC'].map((cat) => {
                  const catRms = rooms.filter(
                    (r) => r.category === cat || (cat === 'Delux' && r.category?.toLowerCase().includes('delux'))
                  );
                  if (catRms.length === 0) return null;
                  return (
                    <tr key={cat}>
                      <td className="py-3 px-4 font-extrabold text-slate-900">{cat}</td>
                      <td className="py-3 px-4 font-bold">{catRms.length}</td>
                      <td className="py-3 px-4 font-bold text-blue-700">
                        {catRms.filter((r) => r.status === 'Occupied').length}
                      </td>
                      <td className="py-3 px-4 font-bold text-emerald-700">
                        {catRms.filter((r) => r.status === 'Available').length}
                      </td>
                      <td className="py-3 px-4 font-bold text-amber-700">
                        {catRms.filter((r) => r.status === 'Dirty').length}
                      </td>
                      <td className="py-3 px-4 font-bold text-rose-600">
                        {catRms.filter((r) => r.status === 'Out of Service').length}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          </div>
        </div>
      );
    })()}

    </>
  );
};
