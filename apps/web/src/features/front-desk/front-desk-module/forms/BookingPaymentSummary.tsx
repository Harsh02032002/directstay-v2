import React from 'react';
import { HybridSplitPaymentBox, createInitialHybridRows } from '../../../billing/HybridSplitPaymentBox';
import { LogIn } from 'lucide-react';
import { BookingSource, PaymentMethod } from '@directstay/shared/types/hub';
import { formatCurrency } from '../../../../shared/lib/formatters';
import type { ScreenModel } from '../types';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export default function BookingPaymentSummary({ model }: { model: ScreenModel }) {
  const {
    source, setSource, expectedArrivalTime, setExpectedArrivalTime, setDiscountType, discountType,
    discountValue, setDiscountValue, editingId, advancePaid, setAdvancePaid, isAdvanceHybrid,
    advanceMethod, setIsAdvanceHybrid, setAdvanceHybridRows, setAdvanceMethod, advanceHybridRows, nights,
    baseRoomTariffSubtotal, extraPaxCount, extraPaxRatePerNight, extraPaxSubtotal, discountAmount,
    gstInvoice, taxRate, configuredRoomGst, taxSettings, taxAmount, totalPayable, normalizedSubTab,
    bookings, onOpenCheckIn, onSubTabChange, setCancelModalBooking, setCancelMode, setCancelRefundAmt,
    setCancelReason, setCustomerName, setMobile, setEmail, setAddress, setComingFrom, setGoingTo,
    setTourNo,
  } = model;

  return (
    <>
          <div className="space-y-5">
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4 sticky top-20">
              <h3 className="text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3">
                Booking Source, 5% GST & Advance Deposit
              </h3>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Booking Source
                  </label>
                  <CustomizableSelect
                    value={source}
                    onChange={(e) => setSource(e.target.value as BookingSource)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                  >
                    <option value="WALK-IN">WALK-IN</option>
                    <option value="Website">Direct Website</option>
                    <option value="MakeMyTrip">MakeMyTrip</option>
                    <option value="Booking.com">Booking.com</option>
                    <option value="Goibibo">Goibibo</option>
                    <option value="Corporate">Corporate</option>
                  </CustomizableSelect>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Expected Arrival
                  </label>
                  <input
                    type="text"
                    value={expectedArrivalTime}
                    onChange={(e) => setExpectedArrivalTime(e.target.value)}
                    placeholder="e.g. 12:00 PM"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                  />
                </div>
              </div>

              {/* Discount Input (₹ or %) */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">Apply Special Discount</span>
                  <div className="flex rounded-lg overflow-hidden border border-slate-300">
                    <button
                      type="button"
                      onClick={() => setDiscountType('flat')}
                      className={`px-2.5 py-0.5 text-[11px] font-bold cursor-pointer ${
                        discountType === 'flat'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white text-slate-600'
                      }`}
                    >
                      ₹ Flat
                    </button>
                    <button
                      type="button"
                      onClick={() => setDiscountType('percent')}
                      className={`px-2.5 py-0.5 text-[11px] font-bold cursor-pointer ${
                        discountType === 'percent'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white text-slate-600'
                      }`}
                    >
                      % Off
                    </button>
                  </div>
                </div>
                <input
                  type="number"
                  min={0}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(Math.max(0, Number(e.target.value)))}
                  placeholder={discountType === 'flat' ? 'Discount in ₹' : 'Discount %'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                />
              </div>

              {/* Advance Collection (Automatically Carried Forward to Check-In & Checkout) */}
              {!editingId && (
                <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-900">
                      Advance Payment at Booking
                    </span>
                    <span className="text-[10px] font-bold text-emerald-700">
                      Auto-Deducted at Checkout
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      step="any"
                      min={0}
                      value={advancePaid}
                      onChange={(e) => setAdvancePaid(Math.max(0, Number(e.target.value)))}
                      placeholder="₹ Advance"
                      className="px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs font-bold"
                    />
                    <select
                      value={isAdvanceHybrid ? '__HYBRID__' : advanceMethod}
                      onChange={(e) => {
                        if (e.target.value === '__HYBRID__') {
                          setIsAdvanceHybrid(true);
                          setAdvanceHybridRows(createInitialHybridRows(advancePaid));
                        } else {
                          setIsAdvanceHybrid(false);
                          setAdvanceMethod(e.target.value as PaymentMethod);
                        }
                      }}
                      className="px-2.5 py-2 rounded-xl border border-emerald-200 bg-white text-xs font-bold"
                    >
                      <option value="UPI">UPI QR</option>
                      <option value="Cash">Cash</option>
                      <option value="Card">Card POS</option>
                      <option value="Bank Transfer">NEFT / Bank</option>
                      <option value="__HYBRID__">⇄ Hybrid / Split Payment</option>
                    </select>
                  </div>
                  {isAdvanceHybrid && (
                    <HybridSplitPaymentBox
                      rows={advanceHybridRows}
                      onChange={(rows) => {
                        setAdvanceHybridRows(rows);
                        const sum = Math.round(rows.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0) * 100) / 100;
                        setAdvancePaid(sum);
                      }}
                      targetAmount={advancePaid}
                      compact
                    />
                  )}
                </div>
              )}

              {/* Totals Breakdown */}
              <div className="space-y-2 pt-2 border-t border-slate-200 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>
                    Room Tariff ({nights} {nights === 1 ? 'Night' : 'Nights'})
                  </span>
                  <span className="font-bold text-slate-900">{formatCurrency(baseRoomTariffSubtotal)}</span>
                </div>
                {extraPaxCount > 0 && (
                  <div className="flex justify-between text-amber-800">
                    <span>
                      Extra Pax ({extraPaxCount} Pax × {formatCurrency(extraPaxRatePerNight)} × {nights}N)
                    </span>
                    <span className="font-bold">+ {formatCurrency(extraPaxSubtotal)}</span>
                  </div>
                )}
                <div className="flex justify-between text-emerald-700">
                  <span>Discount Applied</span>
                  <span className="font-bold">- {formatCurrency(discountAmount)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>
                    GST (
                    {gstInvoice
                      ? taxRate === configuredRoomGst
                        ? `${taxRate}% (${taxSettings.roomCgst}% CGST + ${taxSettings.roomSgst}% SGST)`
                        : `${taxRate}% (${taxRate / 2}% CGST + ${taxRate / 2}% SGST)`
                      : 'Exempt 0%'}
                    )
                  </span>
                  <span className="font-bold text-slate-900">{formatCurrency(taxAmount)}</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-2 border-t border-slate-200">
                  <span>Total Payable</span>
                  <span className="text-amber-600">{formatCurrency(totalPayable)}</span>
                </div>
                {!editingId && (
                  <>
                    <div className="flex justify-between text-xs font-bold text-emerald-700">
                      <span>Less: Advance Paid Now</span>
                      <span>- {formatCurrency(advancePaid)}</span>
                    </div>
                    <div className="flex justify-between text-xs font-extrabold text-rose-600">
                      <span>Balance Due on Bill</span>
                      <span>{formatCurrency(Math.max(0, totalPayable - advancePaid))}</span>
                    </div>
                  </>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs uppercase tracking-wider shadow-md transition cursor-pointer"
              >
                {editingId
                  ? 'Save & Update Reservation'
                  : normalizedSubTab === 'walkin'
                  ? 'Confirm Walk-In & Check-In Now'
                  : 'Confirm & Create Advance Booking'}
              </button>

              {normalizedSubTab === 'reservations' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (editingId) {
                        const target = bookings.find((b) => b.id === editingId);
                        if (target) {
                          onOpenCheckIn(target);
                          return;
                        }
                      }
                      onSubTabChange('walkin');
                    }}
                    className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5 shrink-0" />
                    <span>Check-In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = editingId
                        ? bookings.find((b) => b.id === editingId)
                        : bookings.find(
                            (b) => !b.isCheckedIn && b.status !== 'Cancelled' && b.status !== 'No-Show'
                          );
                      if (target) {
                        setCancelModalBooking(target);
                        setCancelMode('Cancelled');
                        setCancelRefundAmt(target.amountPaid);
                        setCancelReason('Guest cancelled advance reservation');
                      } else {
                        setCustomerName('');
                        setMobile('');
                        setEmail('');
                        setAddress('');
                        setComingFrom('');
                        setGoingTo('');
                        setTourNo('');
                        setAdvancePaid(0);
                      }
                    }}
                    className="py-2.5 px-3 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Cancel Booking</span>
                  </button>
                </div>
              )}
            </div>
          </div>
    </>
  );
}
