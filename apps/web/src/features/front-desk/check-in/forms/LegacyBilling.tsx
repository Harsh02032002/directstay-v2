import React from 'react';
import { Receipt } from 'lucide-react';
import type { ScreenModel } from '../types';
import LegacyHybridPayment from '../forms/LegacyHybridPayment';

export default function LegacyBilling({ model }: { model: ScreenModel }) {
  const {
    checkInMode, standardRate, handleRenewPrice, roomRate, setRoomRate, manualDiscount, setManualDiscount,
    stayNights, groupRoomChargesPerNight, groupRooms, groupRoomChargesTotal, applyExtraPersonCharge,
    effectiveExtraPersonChargesTotal, totalOccupants, baseOccupancy, selectedRoomMaxOccupancy,
    effectiveTotalOccupants, effectiveBaseOccupancy, extraChargeTouchedRef, setApplyExtraPersonCharge,
    manualExtraPaxCount, setManualExtraPaxCount, effectiveExtraGuestsCount, setExtraPersonQty,
    resolvedSingleExtraPaxCount, extraPersonCharge, setExtraPersonCharge, servicesTotal, serviceCatalog,
    selectedServiceIds, setSelectedServiceIds, serviceAmountOf, earlyCheckInInfo, hotelSettings,
    applyEarlyCheckInCharge, effectiveEarlyCheckInCharge, setApplyEarlyCheckInCharge, otherCharges,
    setOtherCharges, selectedBooking, advanceAmount, setAdvanceAmount, isHybridCheckInPay,
    effectiveDeskReceivedNow, paidAmount, setPaidAmount, paymentDate, paymentDateManualRef,
    setPaymentDate, paymentMethod, setIsHybridCheckInPay, finalAmount, setCheckInSplitRows,
    setPaymentMethod, voucherNumber, setVoucherNumber, isCheckInGstLockedByExistingInvoice,
    existingStayPrimaryInvoice, gstPercent, checkInGstMode, configuredDefaultGst, setCheckInGstMode,
    setGstPercent, editingCheckIn, existingStayFolioCharges, existingStayFolioSubtotal,
    effectiveRoomChargesTotal, effectiveExtraBedTotal, gstTax, balanceAmount,
  } = model;

  return (
    <>
            <div className="space-y-4 border-t border-luxury-brown-100/40 pt-5">
              <div className="flex items-center gap-2 border-b border-luxury-brown-100/60 pb-1.5">
                <Receipt className="w-4 h-4 text-[#9E2A2B]" />
                <h3 className="text-xs uppercase font-mono tracking-widest text-[color:var(--ds-accent-2,#C5A059)] font-bold">IV. Dynamic Pricing, Extra Guests & Billing Ledger</h3>
              </div>

              {/* Flexible Pricing Model Section (Points 6 & 8) */}
              {checkInMode === 'single' ? (
                <div className="bg-luxury-beige-50/40 p-4 border border-luxury-brown-200 rounded-2xl grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Standard Catalog Rate</label>
                    <span className="w-full px-3 py-2 border border-luxury-brown-100 bg-gray-100 text-luxury-brown-500 rounded-lg text-sm block font-mono font-bold">
                      ₹{standardRate} / Night
                    </span>
                    <p className="text-[10px] text-gray-400 italic">Default category rack rate</p>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-mono text-[#9E2A2B] block uppercase font-bold" title="Owner Price / Final agreed room rate per night">Owner Price (Final Rate) *</label>
                      <button
                        type="button"
                        onClick={handleRenewPrice}
                        title="Renew/Reset room rate back to standard catalog rate (Point 6)"
                        className="text-[10px] font-mono font-bold text-amber-700 hover:text-amber-900 bg-amber-100/70 hover:bg-amber-200/80 px-2 py-0.5 rounded cursor-pointer transition-colors"
                      >
                        ↺ Renew Price
                      </button>
                    </div>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={roomRate}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) => setRoomRate(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 border-2 border-[#9E2A2B] rounded-lg text-sm bg-white font-mono font-bold text-[#9E2A2B] focus:ring-0 focus:outline-none"
                      placeholder="Adjust Room Tariff directly"
                    />
                    <p className="text-[10px] text-gray-500 italic">Reception can directly overwrite tariff.</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-mono text-emerald-800 block uppercase font-bold">Discount Concession (₹)</label>
                    <input
                      type="number"
                      step="any"
                      min={0}
                      value={manualDiscount}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) => setManualDiscount(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 border-2 border-emerald-300 rounded-lg text-sm bg-white font-mono font-bold text-emerald-700 focus:ring-1 focus:ring-emerald-500"
                      placeholder="Separate Discount Amount"
                    />
                    <p className="text-[10px] text-gray-500 italic">Extra discount in addition to tariff edit.</p>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-mono text-slate-700 block uppercase font-bold">Net Room Charges</label>
                    <span className="w-full px-3 py-2 border border-slate-200 bg-white text-slate-900 font-mono font-bold text-sm rounded-lg block">
                      ₹{Math.max(0, (roomRate * stayNights) - manualDiscount)} ({stayNights} N)
                    </span>
                    <p className="text-[10px] text-slate-500 italic">
                      {roomRate !== standardRate ? `Agreed room tariff: ₹${roomRate}/N` : 'Standard catalog rate'}
                      {manualDiscount > 0 ? ` | Extra Disc: -₹${manualDiscount}` : ''}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-luxury-beige-50/40 p-4 border border-luxury-brown-200 rounded-2xl grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Group Nightly Room Tariff</label>
                    <span className="w-full px-3 py-2 border border-luxury-brown-100 bg-white text-luxury-brown-900 rounded-lg text-sm block font-mono font-bold">
                      ₹{groupRoomChargesPerNight.toLocaleString('en-IN')} / Night ({groupRooms.length} Rooms)
                    </span>
                    <p className="text-[10px] text-gray-500 italic">Edit per-room tariff in the Group Allocation table above.</p>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-mono text-emerald-800 block uppercase font-bold">Discount Concession (₹)</label>
                    <input
                      type="number"
                      step="any"
                      min={0}
                      value={manualDiscount}
                      onChange={(e) => setManualDiscount(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 border-2 border-emerald-300 rounded-lg text-sm bg-white font-mono font-bold text-emerald-700 focus:ring-1 focus:ring-emerald-500"
                      placeholder="Separate Discount Amount"
                    />
                    <p className="text-[10px] text-gray-500 italic">Extra group discount concession.</p>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-mono text-slate-700 block uppercase font-bold">Net Group Room Charges</label>
                    <span className="w-full px-3 py-2 border border-slate-200 bg-white text-slate-900 font-mono font-bold text-sm rounded-lg block">
                      ₹{Math.max(0, groupRoomChargesTotal - manualDiscount).toLocaleString('en-IN')} ({stayNights} N)
                    </span>
                    <p className="text-[10px] text-slate-500 italic">
                      {groupRooms.map(gr => `Rm ${gr.roomNumber}: ₹${gr.rate}`).join(' + ')}
                    </p>
                  </div>
                </div>
              )}

              {/* Occupancy and Extra Guest charges review (Strictly Opt-In — ₹0 unless ticked) */}
              <div className="p-4 bg-gray-50 border border-slate-300 rounded-xl space-y-3">
                <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-gray-700 font-mono uppercase text-[10px]">
                      Extra Person Billing:
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        applyExtraPersonCharge && effectiveExtraPersonChargesTotal > 0
                          ? 'bg-purple-100 text-purple-800 border border-purple-300'
                          : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      }`}
                    >
                      {applyExtraPersonCharge && effectiveExtraPersonChargesTotal > 0
                        ? `+ ₹${effectiveExtraPersonChargesTotal} Added to Bill`
                        : '₹0 (Included in Room Tariff)'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-mono text-gray-600 font-bold bg-white px-2 py-1 border border-gray-200 rounded">
                      {checkInMode === 'single'
                        ? `Guests: ${totalOccupants} · Capacity: ${baseOccupancy} Base / ${selectedRoomMaxOccupancy} Max`
                        : `Guests: ${effectiveTotalOccupants} · Base: ${effectiveBaseOccupancy} (${groupRooms.length} Rooms)`}
                    </span>
                    <label className="inline-flex items-center gap-2 px-3 py-1 bg-white border border-purple-300 rounded-lg cursor-pointer font-bold text-xs select-none shadow-2xs hover:bg-purple-50">
                      <input
                        type="checkbox"
                        checked={applyExtraPersonCharge}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          extraChargeTouchedRef.current = true;
                          setApplyExtraPersonCharge(checked);
                          if (checked && manualExtraPaxCount === '') {
                            setManualExtraPaxCount(Math.max(1, effectiveExtraGuestsCount));
                            setExtraPersonQty(Math.max(1, effectiveExtraGuestsCount));
                          }
                        }}
                        className="w-4 h-4 accent-purple-700 cursor-pointer"
                      />
                      <span className="text-slate-800">
                        {applyExtraPersonCharge ? 'Extra Person Fee Applied' : 'Charge Extra Person Fee?'}
                      </span>
                    </label>
                  </div>
                </div>

                {applyExtraPersonCharge && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 text-xs font-mono">
                    {checkInMode === 'single' ? (
                      <div className="space-y-1">
                        <span className="text-gray-500 block text-[9px] uppercase font-bold">Extra Persons Count</span>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={resolvedSingleExtraPaxCount}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            extraChargeTouchedRef.current = true;
                            setManualExtraPaxCount(val);
                            setExtraPersonQty(Math.max(1, val));
                          }}
                          className="w-full px-2.5 py-1.5 border border-purple-300 rounded-lg bg-white font-bold text-slate-900"
                        />
                      </div>
                    ) : (
                      <div>
                        <span className="text-gray-500 block text-[9px] uppercase font-bold">Extra Occupant Count</span>
                        <span className="text-sm font-bold block text-slate-900">{effectiveExtraGuestsCount} Persons</span>
                      </div>
                    )}
                    <div className="space-y-1">
                      <span className="text-gray-500 block text-[9px] uppercase font-bold">Extra Person Rate / Night (₹)</span>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={extraPersonCharge}
                        onChange={(e) => setExtraPersonCharge(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full px-2.5 py-1.5 border border-purple-300 rounded-lg bg-white font-bold text-slate-900"
                      />
                    </div>
                    <div>
                      <span className="text-teal-800 block text-[9px] font-sans font-bold uppercase">Extra Person Total ({stayNights}N)</span>
                      <span className="text-sm font-bold block text-teal-700 pt-1.5">+ ₹{effectiveExtraPersonChargesTotal}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Optional Hotel Services: charged only when the admin ticks them */}
              {checkInMode === 'single' && (
                <div className="p-4 bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)]/50 rounded-xl space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-[#263449] font-mono uppercase text-[10px] block">Optional Hotel Services</span>
                      <span className="text-[11px] text-slate-600">
                        Ask the guest first, then tick only the services they want. Ticked services are added to the bill.
                      </span>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-teal-700 bg-white px-2 py-0.5 border border-teal-200 rounded">
                      Services Total: + ₹{servicesTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  {serviceCatalog.length === 0 ? (
                    <p className="text-[11px] italic text-slate-500">
                      No hotel services configured yet. Add them under Front Desk, then Guest Services.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {serviceCatalog.map(s => {
                        const sid = String(s.id);
                        const checked = selectedServiceIds.includes(sid);
                        return (
                          <label
                            key={sid}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border cursor-pointer ${
                              checked ? 'bg-emerald-50 border-emerald-300' : 'bg-white border-slate-200'
                            }`}
                          >
                            <span className="flex items-center gap-2 font-semibold text-[#263449] text-xs">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={e =>
                                  setSelectedServiceIds(prev =>
                                    e.target.checked ? [...prev, sid] : prev.filter(x => x !== sid)
                                  )
                                }
                                className="w-4 h-4 accent-[#15805D]"
                              />
                              {s.serviceName}
                            </span>
                            <span className="font-mono font-bold text-[#263449] text-xs">
                              ₹{serviceAmountOf(s).toLocaleString('en-IN')}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Early Check-In Surcharge Row in Billing Ledger (Waived / Included by default) */}
              {earlyCheckInInfo.isEarly && (
                <div className="p-3.5 bg-amber-50/70 border border-amber-200/90 rounded-xl flex items-center justify-between flex-wrap gap-2.5 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-amber-950 font-mono uppercase text-[10.5px] flex items-center gap-1">
                        ⚡ Early Check-In ({earlyCheckInInfo.earlyHours}h before {hotelSettings?.checkInTime || '12:00 PM'})
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        applyEarlyCheckInCharge
                          ? 'bg-amber-200 text-amber-900 border border-amber-300'
                          : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      }`}>
                        {applyEarlyCheckInCharge ? `+₹${effectiveEarlyCheckInCharge} Added to Bill` : 'Waived (₹0 / In Room Tariff)'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Standard hourly rate is ₹{Number(hotelSettings?.earlyCheckInHourlyRate) || 0}/or. Default is waived so agreed room rate (₹{roomRate}) stays exact.
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-amber-300 rounded-lg cursor-pointer font-bold text-xs select-none shadow-2xs hover:bg-amber-50">
                    <input
                      type="checkbox"
                      checked={applyEarlyCheckInCharge}
                      onChange={(e) => setApplyEarlyCheckInCharge(e.target.checked)}
                      className="w-4 h-4 accent-amber-600 cursor-pointer"
                    />
                    <span className="text-slate-800">
                      {applyEarlyCheckInCharge ? `Apply Surcharge (+₹${effectiveEarlyCheckInCharge})` : 'Keep Waived (₹0 Extra)'}
                    </span>
                  </label>
                </div>
              )}

              {/* Aux or Miscellaneous Inputs */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2">
                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Other auxiliary charges</label>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    value={otherCharges || ''}
                    onChange={(e) => setOtherCharges(Number(e.target.value))}
                    placeholder="Food, Room costs, Laundry etc."
                    className="w-full px-3 py-2 border border-luxury-brown-250 rounded-lg text-sm bg-white font-mono font-bold"
                  />
                </div>

                <div className="space-y-1 font-mono">
                  <div className="flex items-center justify-between gap-1">
                    <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">
                      {selectedBooking ? 'Already Paid Advance' : 'Advance Deposit'}
                    </label>
                    {selectedBooking && Number(selectedBooking.advanceAmount) > 0 && (
                      <span className="text-[9px] font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                        Carried Forward
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    readOnly={Boolean(selectedBooking && Number(selectedBooking.advanceAmount) > 0)}
                    value={advanceAmount || ''}
                    onChange={(e) => setAdvanceAmount(Number(e.target.value))}
                    placeholder="0"
                    className={`w-full px-3 py-2 border border-luxury-brown-250 rounded-lg text-sm font-bold ${
                      selectedBooking && Number(selectedBooking.advanceAmount) > 0
                        ? 'bg-emerald-50/40 text-emerald-900 cursor-not-allowed'
                        : 'bg-white'
                    }`}
                  />
                </div>

                <div className="space-y-1 font-mono">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Paid Amount (Check-In Payment)</label>
                  <input
                    type="number"
                    step="any"
                    min={0}
                    readOnly={isHybridCheckInPay}
                    value={isHybridCheckInPay ? effectiveDeskReceivedNow : (paidAmount || '')}
                    onChange={(e) => setPaidAmount(Number(e.target.value))}
                    placeholder="Enter amount paid now"
                    className={`w-full px-3 py-2 border border-luxury-brown-250 rounded-lg text-sm font-bold ${isHybridCheckInPay ? 'bg-emerald-50/50 text-emerald-900 cursor-not-allowed' : 'bg-white'}`}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Payment Date &amp; Mode *</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="date"
                      value={paymentDate}
                      onChange={(e) => {
                        paymentDateManualRef.current = true;
                        setPaymentDate(e.target.value);
                      }}
                      className="w-full px-2 py-2 border border-luxury-brown-200 rounded-lg text-xs bg-white text-luxury-brown-950 font-mono font-bold"
                    />
                    <select
                      value={isHybridCheckInPay ? 'Hybrid' : paymentMethod}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'Hybrid') {
                          setIsHybridCheckInPay(true);
                          const targetRem = Math.max(0, finalAmount - advanceAmount);
                          const seedTotal = Number(paidAmount) > 0 ? Number(paidAmount) : targetRem;
                          const half = Math.floor(seedTotal / 2);
                          setCheckInSplitRows([
                            { id: 'chk-split-1', method: 'Cash', amount: half, reference: '' },
                            { id: 'chk-split-2', method: 'UPI', amount: Math.max(0, Math.round((seedTotal - half) * 100) / 100), reference: '' },
                          ]);
                        } else {
                          setIsHybridCheckInPay(false);
                          setPaymentMethod(val as any);
                        }
                      }}
                      className="w-full px-2 py-2 border border-luxury-brown-200 rounded-lg text-xs bg-white text-luxury-brown-950 font-bold focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)]"
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Card">Card</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Hybrid">⇄ Hybrid / Split</option>
                      <option value="Voucher">Voucher</option>
                      <option value="Online">Online</option>
                    </select>
                  </div>
                </div>
              </div>

        <LegacyHybridPayment model={model} />

              {/* Voucher No. + With GST vs Without GST Billing Mode Toggle */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-3.5 bg-[#FAF6F0] border border-[#E6DCCF] rounded-xl">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-luxury-brown-700 block uppercase font-bold">
                    Voucher / Tour Ref. No. (Optional)
                  </label>
                  <input
                    type="text"
                    value={voucherNumber}
                    onChange={(e) => setVoucherNumber(e.target.value)}
                    placeholder="e.g. VCH-2026-109"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white"
                  />
                </div>

                <div className="space-y-1.5 md:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-mono text-luxury-brown-700 uppercase font-bold">
                      Check-In Tax / Billing Mode (With GST vs No GST)
                    </label>
                    {isCheckInGstLockedByExistingInvoice && existingStayPrimaryInvoice && (
                      <span className="text-[10px] font-mono font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded">
                        🔒 Locked by Invoice #{existingStayPrimaryInvoice.invoiceNumber}
                      </span>
                    )}
                  </div>
                  {isCheckInGstLockedByExistingInvoice && existingStayPrimaryInvoice ? (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
                      Invoice <strong>#{existingStayPrimaryInvoice.invoiceNumber}</strong> is already generated ({gstPercent > 0 ? `With GST ${gstPercent}%` : 'No GST 0%'}). GST cannot be edited on a generated invoice — generate a separate invoice from Billing &amp; Invoices if needed.
                    </div>
                  ) : (
                    <>
                      <div className="bg-[#FFFDF7] border border-luxury-brown-200 rounded-xl p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-mono uppercase font-bold text-luxury-brown-900 block">
                            GST Billing Mode *
                          </label>
                          <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded border ${
                            checkInGstMode === 'non_gst'
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : checkInGstMode === 'including_gst'
                              ? 'bg-blue-100 text-blue-900 border-blue-300'
                              : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          }`}>
                            {checkInGstMode === 'non_gst'
                              ? 'Non-GST (0% Bill of Supply)'
                              : checkInGstMode === 'including_gst'
                              ? `Including GST (${gstPercent || configuredDefaultGst || 5}%)`
                              : `GST Extra (+${gstPercent || configuredDefaultGst || 5}%)`}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setCheckInGstMode('non_gst');
                              setGstPercent(0);
                            }}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                              checkInGstMode === 'non_gst'
                                ? 'bg-amber-100 border-[color:var(--ds-accent,#C49A3A)] text-amber-950 font-bold shadow-xs'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <div className="text-xs font-bold">1. Non-GST (0%)</div>
                            <div className="text-[10px] text-slate-500 mt-0.5">Bill of Supply • No Tax</div>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCheckInGstMode('gst_extra');
                              setGstPercent(configuredDefaultGst > 0 ? configuredDefaultGst : 5);
                            }}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                              checkInGstMode === 'gst_extra'
                                ? 'bg-emerald-100 border-emerald-500 text-emerald-950 font-bold shadow-xs'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <div className="text-xs font-bold">2. GST Extra (+{configuredDefaultGst > 0 ? configuredDefaultGst : 5}%)</div>
                            <div className="text-[10px] text-slate-500 mt-0.5">Rate + GST Added on Top</div>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCheckInGstMode('including_gst');
                              setGstPercent(configuredDefaultGst > 0 ? configuredDefaultGst : 5);
                            }}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                              checkInGstMode === 'including_gst'
                                ? 'bg-blue-100 border-blue-500 text-blue-950 font-bold shadow-xs'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <div className="text-xs font-bold">3. Including GST ({configuredDefaultGst > 0 ? configuredDefaultGst : 5}%)</div>
                            <div className="text-[10px] text-slate-500 mt-0.5">Tariff Includes GST (Net ₹{roomRate || 0})</div>
                          </button>
                        </div>
                      </div>
                      {existingStayPrimaryInvoice && !editingCheckIn && (
                        <p className="text-[10px] text-amber-800 font-medium">
                          Note: Advance invoice #{existingStayPrimaryInvoice.invoiceNumber} already exists. Keeping the same tax mode preserves it; changing tax mode here will issue a separate new invoice without modifying #{existingStayPrimaryInvoice.invoiceNumber}.
                        </p>
                      )}
                    </>
                  )}

                </div>
              </div>

              {/* Existing POS / Room Service / Folio Charges Carried Forward */}
              {existingStayFolioCharges.length > 0 && (
                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-1.5 text-xs font-mono">
                  <div className="flex items-center justify-between text-[10px] uppercase font-bold text-amber-900">
                    <span>Existing Booking / POS Room Folio Charges (Carried Forward)</span>
                    <span>+ ₹{existingStayFolioSubtotal.toLocaleString('en-IN')}</span>
                  </div>
                  {existingStayFolioCharges.map((fc, idx) => (
                    <div key={`${fc.id}-${idx}`} className="flex items-center justify-between text-[11px] text-slate-700">
                      <span>• {fc.description}</span>
                      <span className="font-bold text-slate-900">₹{Number(fc.amount || 0).toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Transparent Line-Items Billing Summary */}
              <div className="text-[11px] font-mono text-slate-700 bg-white p-3 rounded-xl border border-luxury-brown-200 flex flex-wrap items-center justify-between gap-2 shadow-2xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    Room Tariff: <strong className="text-slate-900">₹{effectiveRoomChargesTotal.toLocaleString('en-IN')}</strong>{' '}
                    ({checkInMode === 'group'
                      ? `${groupRooms.length} Rooms × ${stayNights} Night${stayNights > 1 ? 's' : ''}`
                      : `${stayNights} Night${stayNights > 1 ? 's' : ''} × ₹${roomRate}`})
                  </span>
                  {earlyCheckInInfo.isEarly && (
                    effectiveEarlyCheckInCharge > 0 ? (
                      <span className="text-amber-700 font-semibold">+ Early Check-In: <strong>₹{effectiveEarlyCheckInCharge}</strong></span>
                    ) : (
                      <span className="text-emerald-700 font-medium">Early Check-In: <strong>₹0 (Waived)</strong></span>
                    )
                  )}
                  {effectiveExtraBedTotal > 0 && (
                    <span className="text-amber-800 font-semibold">+ Extra Bed: <strong>₹{effectiveExtraBedTotal}</strong></span>
                  )}
                  {effectiveExtraPersonChargesTotal > 0 && (
                    <span className="text-purple-700 font-semibold">+ Extra Person: <strong>₹{effectiveExtraPersonChargesTotal}</strong></span>
                  )}
                  {servicesTotal > 0 && (
                    <span className="text-teal-700 font-semibold">+ Services: <strong>₹{servicesTotal}</strong></span>
                  )}
                  {existingStayFolioSubtotal > 0 && (
                    <span className="text-orange-700 font-semibold">+ POS / Folio: <strong>₹{existingStayFolioSubtotal}</strong></span>
                  )}
                  {otherCharges > 0 && (
                    <span className="text-slate-700 font-semibold">+ Auxiliary: <strong>₹{otherCharges}</strong></span>
                  )}
                  {manualDiscount > 0 && (
                    <span className="text-rose-700 font-semibold">- Discount: <strong>₹{manualDiscount}</strong></span>
                  )}
                  {gstPercent > 0 && (
                    <span className="text-emerald-700 font-semibold">+ GST ({gstPercent}%): <strong>₹{gstTax}</strong></span>
                  )}
                </div>
                <div className="font-bold text-slate-900 border-l border-slate-300 pl-3">
                  Grand Total: <strong className="text-emerald-800 text-xs">₹{finalAmount.toLocaleString('en-IN')}</strong>
                </div>
              </div>

              {/* Complete calculations review block (Light Luxury Theme) */}
              <div className="p-4 bg-[#FAF7F2] text-slate-900 rounded-2xl grid grid-cols-2 md:grid-cols-4 gap-4 font-mono text-xs border border-luxury-brown-200/90 shadow-2xs">
                <div className="border-r border-slate-200/80 pr-3 text-center md:text-left">
                  <span className="text-luxury-brown-550 uppercase block text-[9px] font-bold">Final Amount</span>
                  <span className="text-lg font-bold text-slate-900">₹{finalAmount.toLocaleString()}</span>
                  <span className="text-[9px] text-slate-500 block pt-0.5">Stay with {gstPercent > 0 ? 'GST' : 'no GST'} & extras</span>
                </div>
                <div className="border-r border-slate-200/80 pr-3 text-center md:text-left">
                  <span className="text-luxury-brown-550 uppercase block text-[9px] font-bold">Paid Amount</span>
                  <span className="text-lg font-bold text-emerald-700">₹{effectiveDeskReceivedNow.toLocaleString()}</span>
                  <span className="text-[9px] text-slate-500 block pt-0.5">Paid at desk check-in</span>
                </div>
                <div className="border-r border-slate-200/80 pr-3 text-center md:text-left">
                  <span className="text-luxury-brown-550 uppercase block text-[9px] font-bold">Already Paid / Advance</span>
                  <span className="text-lg font-bold text-slate-800">₹{advanceAmount.toLocaleString()}</span>
                  <span className="text-[9px] text-slate-500 block pt-0.5">Prepaid booking amount</span>
                </div>
                <div className="text-center md:text-left">
                  <span className="text-[color:var(--ds-accent-dark,#8B691E)] uppercase block text-[9px] font-bold tracking-widest">Balance Due</span>
                  <span className="text-xl font-bold text-slate-900">₹{balanceAmount.toLocaleString()}</span>
                  <span className="text-[9px] text-slate-500 block pt-0.5">Outstanding balance due</span>
                </div>
              </div>
            </div>
    </>
  );
}
