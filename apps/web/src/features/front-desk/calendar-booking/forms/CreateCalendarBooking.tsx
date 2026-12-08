import React from 'react';
import { HybridSplitPaymentBox, createInitialHybridRows } from '../../../billing/HybridSplitPaymentBox';
import { BookingSource, PaymentMethod } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { X, ShieldAlert } from 'lucide-react';
import { isRoomDirtyState, isRoomOutOfOrderState, formatHumanDate, addDaysStr } from '../utils/calendarDates';
import type { CalendarBookingModel } from '../types';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export default function CreateCalendarBooking({ model }: { model: CalendarBookingModel }) {
  const {
    isBookModalOpen, rooms, targetRoomNumber, isUnallocatedCreate, targetRoomType, targetDateStr,
    setIsBookModalOpen, handleSaveCalendarBooking, redirectToCheckIn, targetRate, setIsUnallocatedCreate,
    setInstantCheckInNow, allowBackDatedCheckIn, todayStr, setTargetDateStr, nightsCount, setNightsCount,
    setTargetRoomNumber, setTargetRoomType, setTargetRate, getEffectiveRateForCategoryOnDate,
    findOverlappingBooking, uniqueCategories, guestName, setGuestName, guestMobile, setGuestMobile,
    mealPlanChoice, setMealPlanChoice, advancePaid, setAdvancePaid, bkgSource, setBkgSource, isPayHybrid,
    payMethod, setIsPayHybrid, setPayHybridRows, setPayMethod, payHybridRows, instantCheckInNow,
    canAuthoriseRoomOverride, createDirtyOverride, setCreateDirtyOverride, currentRole, createDirtyReason,
    setCreateDirtyReason,
  } = model;

  return (
    <>
      {isBookModalOpen && (() => {
        const chosenRm = rooms.find((r) => r.number === targetRoomNumber);
        const chosenUnready = Boolean(
          chosenRm && (isRoomDirtyState(chosenRm) || isRoomOutOfOrderState(chosenRm))
        );

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
              <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-amber-400">
                    {isUnallocatedCreate
                      ? 'Create Unallocated Category Reservation'
                      : `Book Room ${targetRoomNumber} (${targetRoomType})`}
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    Check-In: {formatHumanDate(targetDateStr)} • Conflict-validated availability
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsBookModalOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveCalendarBooking} className="p-5 overflow-y-auto space-y-3.5 text-xs">
                <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <span className="font-bold text-slate-900 text-xs block">Unified PMS Check-In & Folio Form</span>
                    <span className="text-[11px] text-slate-600 block">Open complete guest check-in with ID verification, GST billing & guest folio</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsBookModalOpen(false);
                      redirectToCheckIn(targetRoomNumber, targetRoomType, targetRate, targetDateStr);
                    }}
                    className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold text-xs rounded-lg shadow-xs cursor-pointer shrink-0"
                  >
                    Open Check-In Form →
                  </button>
                </div>

                <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setIsUnallocatedCreate(false)}
                    className={`flex-1 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                      !isUnallocatedCreate ? 'bg-slate-900 text-amber-400' : 'text-slate-600'
                    }`}
                  >
                    Assign Specific Room
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsUnallocatedCreate(true);
                      setInstantCheckInNow(false);
                    }}
                    className={`flex-1 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                      isUnallocatedCreate ? 'bg-slate-900 text-amber-400' : 'text-slate-600'
                    }`}
                  >
                    Unallocated (Assign Later)
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Check-In Date *</label>
                    <input
                      type="date"
                      required
                      min={allowBackDatedCheckIn ? undefined : todayStr}
                      value={targetDateStr}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!allowBackDatedCheckIn && val < todayStr) {
                          showToast('Backdated bookings are disabled in Hotel Settings.', 'warning');
                          setTargetDateStr(todayStr);
                          return;
                        }
                        setTargetDateStr(val);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Nights *</label>
                    <input
                      type="number"
                      min={1}
                      max={90}
                      required
                      value={nightsCount}
                      onChange={(e) => setNightsCount(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                    />
                  </div>
                </div>

                {!isUnallocatedCreate ? (
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Select Room *</label>
                    <select
                      value={targetRoomNumber}
                      onChange={(e) => {
                        const rm = rooms.find((r) => r.number === e.target.value);
                        setTargetRoomNumber(e.target.value);
                        if (rm) {
                          setTargetRoomType(rm.category);
                          setTargetRate(
                            getEffectiveRateForCategoryOnDate(rm.category, targetDateStr, rm.rate)
                          );
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                    >
                      <option value="">-- Choose Available Room --</option>
                      {rooms.map((rm) => {
                        const outStr = addDaysStr(targetDateStr, Math.max(1, nightsCount));
                        const overlap = findOverlappingBooking(rm.number, targetDateStr, outStr);
                        return (
                          <option key={rm.number} value={rm.number} disabled={Boolean(overlap)}>
                            Room {rm.number} — {rm.category} • ₹{rm.rate}/N{' '}
                            {overlap
                              ? `(Booked: ${overlap.guestName})`
                              : isRoomDirtyState(rm)
                              ? '(Dirty)'
                              : '(Available)'}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Room Category *</label>
                    <select
                      value={targetRoomType}
                      onChange={(e) => setTargetRoomType(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                    >
                      {(uniqueCategories.length > 0 ? uniqueCategories : ['Standard']).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Guest Full Name *</label>
                    <input
                      type="text"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="e.g. Rajesh Sharma"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Mobile Number *</label>
                    <input
                      type="tel"
                      required
                      value={guestMobile}
                      onChange={(e) => setGuestMobile(e.target.value)}
                      placeholder="10-digit mobile"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Rate / Night (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={targetRate}
                      onChange={(e) => setTargetRate(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Meal Plan</label>
                    <select
                      value={mealPlanChoice}
                      onChange={(e) => setMealPlanChoice(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value="EP">EP (Room Only)</option>
                      <option value="CP">CP (+₹300/N)</option>
                      <option value="MAP">MAP (+₹700/N)</option>
                      <option value="AP">AP (+₹1100/N)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Advance (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={advancePaid}
                      onChange={(e) => setAdvancePaid(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Booking Source</label>
                    <CustomizableSelect
                      value={bkgSource}
                      onChange={(e) => setBkgSource(e.target.value as BookingSource)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value="Walk-in">Walk-in / Direct</option>
                      <option value="MakeMyTrip">MakeMyTrip</option>
                      <option value="Booking.com">Booking.com</option>
                      <option value="Goibibo">Goibibo</option>
                      <option value="Agoda">Agoda</option>
                      <option value="Corporate">Corporate</option>
                    </CustomizableSelect>
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Payment Mode</label>
                    <select
                      value={isPayHybrid ? '__HYBRID__' : payMethod}
                      onChange={(e) => {
                        if (e.target.value === '__HYBRID__') {
                          setIsPayHybrid(true);
                          setPayHybridRows(createInitialHybridRows(advancePaid));
                        } else {
                          setIsPayHybrid(false);
                          setPayMethod(e.target.value as PaymentMethod);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold"
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Card">Card</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="__HYBRID__">⇄ Hybrid / Split Payment</option>
                    </select>
                  </div>
                </div>
                {isPayHybrid && (
                  <HybridSplitPaymentBox
                    rows={payHybridRows}
                    onChange={(rows) => {
                      setPayHybridRows(rows);
                      const sum = Math.round(rows.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0) * 100) / 100;
                      setAdvancePaid(sum);
                    }}
                    targetAmount={advancePaid}
                    compact
                  />
                )}

                {!isUnallocatedCreate && targetDateStr <= todayStr && (
                  <label className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={instantCheckInNow}
                      onChange={(e) => setInstantCheckInNow(e.target.checked)}
                      className="accent-emerald-600"
                    />
                    <span>Mark guest as Checked In immediately (Walk-In / Arrival)</span>
                  </label>
                )}

                {instantCheckInNow && chosenUnready && chosenRm && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                    <div className="font-bold text-rose-900 flex items-center gap-1.5">
                      <ShieldAlert className="w-4 h-4 text-rose-600" />
                      <span>
                        Room {chosenRm.number} is marked "{chosenRm.cleaningStatus || chosenRm.status}"
                      </span>
                    </div>
                    {canAuthoriseRoomOverride ? (
                      <>
                        <label className="flex items-center gap-2 font-semibold text-rose-900 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={createDirtyOverride}
                            onChange={(e) => setCreateDirtyOverride(e.target.checked)}
                            className="accent-rose-600"
                          />
                          <span>Authorised Override ({currentRole}): Allow immediate check-in</span>
                        </label>
                        {createDirtyOverride && (
                          <input
                            type="text"
                            value={createDirtyReason}
                            onChange={(e) => setCreateDirtyReason(e.target.value)}
                            placeholder="Enter override reason..."
                            className="w-full px-3 py-1.5 rounded-lg border border-rose-300 bg-white"
                          />
                        )}
                      </>
                    ) : (
                      <p className="text-[11px] text-rose-700">
                        Uncheck immediate check-in to save as a reservation, or clean the room in Housekeeping first.
                      </p>
                    )}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsBookModalOpen(false)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold cursor-pointer"
                  >
                    {instantCheckInNow ? 'Confirm & Check In Now' : 'Confirm Reservation'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </>
  );
}
