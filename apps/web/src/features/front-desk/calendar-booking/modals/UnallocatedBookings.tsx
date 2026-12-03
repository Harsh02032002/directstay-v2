import React from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { addDaysStr, isRoomOutOfOrderState, formatHumanDate, isRoomDirtyState } from '../utils/calendarDates';
import type { CalendarBookingModel } from '../types';

export default function UnallocatedBookings({ model }: { model: CalendarBookingModel }) {
  const {
    showUnallocatedModal, unallocatedBookings, setShowUnallocatedModal, redirectToCheckIn,
    uniqueCategories, rooms, todayStr, findOverlappingBooking, allocatingBookingId,
    setAllocatingBookingId, handleAssignUnallocatedRoom,
  } = model;

  return (
    <>
      {showUnallocatedModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-amber-400">
                  Unallocated Bookings ({unallocatedBookings.length})
                </h3>
                <p className="text-[11px] text-slate-300">
                  Confirmed reservations awaiting room number allocation — conflict-free rooms shown per stay
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowUnallocatedModal(false);
                    redirectToCheckIn(undefined, uniqueCategories[0] || 'Standard', rooms[0]?.rate || 2000, todayStr);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  + Add Unallocated
                </button>
                <button
                  type="button"
                  onClick={() => setShowUnallocatedModal(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 flex-1">
              {unallocatedBookings.length === 0 ? (
                <div className="py-12 text-center space-y-2 bg-slate-50 rounded-2xl border border-slate-200/70">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                  <div className="text-sm font-bold text-slate-800">All Reservations Have Rooms Assigned</div>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    There are zero unallocated bookings right now. You can log a category-only reservation anytime using "+ Add Unallocated".
                  </p>
                </div>
              ) : (
                unallocatedBookings.map((b) => {
                  const inD = String(b.checkInDate || todayStr).slice(0, 10);
                  const outD =
                    b.checkOutDate && b.checkOutDate > inD
                      ? b.checkOutDate.slice(0, 10)
                      : addDaysStr(inD, Math.max(1, Number(b.nights) || 1));
                  const availRoomsForStay = rooms.filter(
                    (r) =>
                      !isRoomOutOfOrderState(r) && !findOverlappingBooking(r.number, inD, outD, b.id)
                  );
                  const chosen = allocatingBookingId[b.id] || availRoomsForStay[0]?.number || '';

                  return (
                    <div
                      key={b.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-slate-900">{b.guestName}</span>
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                            {b.roomType || 'Any Category'}
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">{b.id}</span>
                        </div>
                        <div className="text-xs text-slate-600">
                          {formatHumanDate(inD)} → {formatHumanDate(outD)} ({b.nights || 1}N) • {b.mobile} • {b.bookingSource}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          value={chosen}
                          onChange={(e) =>
                            setAllocatingBookingId((prev) => ({ ...prev, [b.id]: e.target.value }))
                          }
                          className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                        >
                          <option value="">-- Select Room --</option>
                          {availRoomsForStay.map((rm) => (
                            <option key={rm.number} value={rm.number}>
                              Room {rm.number} ({rm.category} • {isRoomDirtyState(rm) ? 'Dirty' : 'Clean'})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleAssignUnallocatedRoom(b, chosen)}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
                        >
                          Assign Room
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
