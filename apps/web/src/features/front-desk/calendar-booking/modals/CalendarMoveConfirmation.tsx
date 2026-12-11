import React from 'react';
import { X, ArrowRight, ShieldAlert } from 'lucide-react';
import { isRoomDirtyState, isRoomOutOfOrderState, formatHumanDate } from '../utils/calendarDates';
import type { CalendarBookingModel } from '../types';

export default function CalendarMoveConfirmation({ model }: { model: CalendarBookingModel }) {
  const {
    pendingDrop, isBookingCheckedIn, getRoomBlockOverlap, setPendingDrop, recalcRateOnDrop,
    setRecalcRateOnDrop, dropOverrideConfirmed, setDropOverrideConfirmed, dropOverrideReason,
    setDropOverrideReason, handleConfirmPendingDrop,
  } = model;

  return (
    <>
      {pendingDrop && (() => {
        const isInHouse = isBookingCheckedIn(pendingDrop.booking);
        const targetDirtyOrBlocked =
          (isInHouse &&
            (isRoomDirtyState(pendingDrop.targetRoom) ||
              isRoomOutOfOrderState(pendingDrop.targetRoom))) ||
          Boolean(
            getRoomBlockOverlap(
              pendingDrop.targetRoom,
              pendingDrop.newCheckInDate,
              pendingDrop.newCheckOutDate
            )
          );

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
              <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-amber-400">
                    Confirm Room &amp; Date Reassignment
                  </h3>
                  <p className="text-[11px] text-slate-300">
                    {pendingDrop.booking.guestName} • {pendingDrop.booking.id}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingDrop(null)}
                  className="p-1 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs">
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <div>
                    <div className="text-[10px] font-bold uppercase text-slate-400">Current</div>
                    <div className="font-extrabold text-slate-800 text-sm mt-0.5">
                      Room {pendingDrop.sourceRoomNumber || 'Unallocated'}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {formatHumanDate(pendingDrop.booking.checkInDate)} →{' '}
                      {formatHumanDate(pendingDrop.booking.checkOutDate)}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" />
                  <div>
                    <div className="text-[10px] font-bold uppercase text-emerald-700">New Target</div>
                    <div className="font-extrabold text-emerald-900 text-sm mt-0.5">
                      Room {pendingDrop.targetRoom.number}
                    </div>
                    <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
                      {formatHumanDate(pendingDrop.newCheckInDate)} →{' '}
                      {formatHumanDate(pendingDrop.newCheckOutDate)} ({pendingDrop.nights}N)
                    </div>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={recalcRateOnDrop}
                    onChange={(e) => setRecalcRateOnDrop(e.target.checked)}
                    className="mt-0.5 accent-amber-600"
                  />
                  <div>
                    <div className="font-bold text-slate-800">
                      Recalculate room tariff to Room {pendingDrop.targetRoom.number} ({pendingDrop.targetRoom.category}) rate
                    </div>
                    <div className="text-[11px] text-slate-500">
                      New tariff: ₹{pendingDrop.targetRoom.rate * pendingDrop.nights} (₹{pendingDrop.targetRoom.rate}/night × {pendingDrop.nights}N). Leave unchecked to keep ₹{pendingDrop.booking.bookingAmount}.
                    </div>
                  </div>
                </label>

                {targetDirtyOrBlocked && (
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2.5">
                    <div className="flex items-center gap-1.5 font-bold text-amber-950">
                      <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                      <span>
                        Authorised Override Required — Room {pendingDrop.targetRoom.number} is{' '}
                        {pendingDrop.targetRoom.cleaningStatus || pendingDrop.targetRoom.status}
                      </span>
                    </div>
                    <label className="flex items-center gap-2 font-semibold text-amber-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={dropOverrideConfirmed}
                        onChange={(e) => setDropOverrideConfirmed(e.target.checked)}
                        className="accent-amber-600"
                      />
                      <span>I authorise moving this in-house stay despite room status</span>
                    </label>
                    <input
                      type="text"
                      value={dropOverrideReason}
                      onChange={(e) => setDropOverrideReason(e.target.value)}
                      placeholder="Enter override reason (logged to Audit Trail)..."
                      className="w-full px-3 py-2 rounded-lg border border-amber-300 bg-white text-xs"
                    />
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setPendingDrop(null)}
                    className="flex-1 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmPendingDrop}
                    className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold cursor-pointer"
                  >
                    Confirm Reassignment
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
