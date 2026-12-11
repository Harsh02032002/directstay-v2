import React from 'react';
import { extractBookingRooms, addDaysStr, isRoomDirtyState, formatHumanDate } from '../utils/calendarDates';
import type { CalendarBookingModel } from '../types';

export default function DailyCalendar({ model }: { model: CalendarBookingModel }) {
  const {
    viewMode, rooms, unifiedBookings, isBookingCancelledOrNoShow, isBookingCheckedOut, selectedDateIso,
    todayStr, isRoomBlockedOnNight, setViewMode, isBookingCheckedIn, openBookingActionModal,
    allowBackDatedCheckIn, handleEmptyCellClick,
  } = model;

  return (
    <>
      {viewMode === 'daily' && (() => {
        const dayRooms = rooms.map((rm) => {
          const activeStay = unifiedBookings.find((b) => {
            if (isBookingCancelledOrNoShow(b)) return false;
            if (isBookingCheckedOut(b) && selectedDateIso >= todayStr) return false;
            const rns = extractBookingRooms(b);
            if (!rns.includes(rm.number)) return false;
            const inD = String(b.checkInDate || '').slice(0, 10);
            const rawOut = String(b.checkOutDate || '').slice(0, 10);
            const outD = rawOut && rawOut > inD ? rawOut : addDaysStr(inD, 1);
            return selectedDateIso >= inD && selectedDateIso < outD;
          });
          const departingStay = unifiedBookings.find((b) => {
            if (isBookingCancelledOrNoShow(b)) return false;
            const rns = extractBookingRooms(b);
            return rns.includes(rm.number) && String(b.checkOutDate || '').slice(0, 10) === selectedDateIso;
          });
          const blk = isRoomBlockedOnNight(rm, selectedDateIso);
          return { room: rm, activeStay, departingStay, blk };
        });

        const occCount = dayRooms.filter((x) => Boolean(x.activeStay)).length;
        const blkCount = dayRooms.filter((x) => !x.activeStay && x.blk).length;
        const availCount = Math.max(0, rooms.length - occCount - blkCount);
        const arrivalsCount = dayRooms.filter(
          (x) => x.activeStay && String(x.activeStay.checkInDate || '').slice(0, 10) === selectedDateIso
        ).length;
        const departuresCount = dayRooms.filter((x) => Boolean(x.departingStay)).length;
        const dirtyCount = rooms.filter((r) => isRoomDirtyState(r)).length;
        const occPct = rooms.length > 0 ? Math.round((occCount / rooms.length) * 100) : 0;

        return (
          <div className="space-y-4">
            {/* Daily KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="text-[10px] font-bold uppercase text-slate-400">Available Rooms</div>
                <div className="text-2xl font-extrabold text-emerald-700 mt-0.5">{availCount}</div>
                <div className="text-[11px] text-slate-500">Out of {rooms.length} units</div>
              </div>
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="text-[10px] font-bold uppercase text-slate-400">Occupied / Booked</div>
                <div className="text-2xl font-extrabold text-sky-700 mt-0.5">{occCount}</div>
                <div className="text-[11px] text-slate-500">{occPct}% Occupancy</div>
              </div>
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="text-[10px] font-bold uppercase text-slate-400">Arrivals</div>
                <div className="text-2xl font-extrabold text-amber-700 mt-0.5">{arrivalsCount}</div>
                <div className="text-[11px] text-slate-500">{formatHumanDate(selectedDateIso)}</div>
              </div>
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="text-[10px] font-bold uppercase text-slate-400">Departures</div>
                <div className="text-2xl font-extrabold text-orange-600 mt-0.5">{departuresCount}</div>
                <div className="text-[11px] text-slate-500">Scheduled checkouts</div>
              </div>
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="text-[10px] font-bold uppercase text-slate-400">Housekeeping Dirty</div>
                <div className="text-2xl font-extrabold text-rose-600 mt-0.5">{dirtyCount}</div>
                <div className="text-[11px] text-slate-500">Needs cleaning</div>
              </div>
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                <div className="text-[10px] font-bold uppercase text-slate-400">Blocked / OOO</div>
                <div className="text-2xl font-extrabold text-slate-700 mt-0.5">{blkCount}</div>
                <div className="text-[11px] text-slate-500">Maintenance hold</div>
              </div>
            </div>

            {/* Daily Room Cards Grid */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Daily Room Schedule — {formatHumanDate(selectedDateIso)}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Click any room to create a booking or manage the active guest stay
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setViewMode('monthly')}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  ← Back to Monthly Timeline
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {dayRooms.map(({ room, activeStay, departingStay, blk }) => {
                  const dirty = isRoomDirtyState(room);
                  return (
                    <div
                      key={room.id}
                      className={`rounded-2xl border p-4 flex flex-col justify-between transition shadow-2xs ${
                        activeStay
                          ? isBookingCheckedIn(activeStay)
                            ? 'border-l-4 border-l-sky-600 border-slate-200 bg-sky-50/25'
                            : 'border-l-4 border-l-[color:var(--ds-accent,#C49A3A)] border-slate-200 bg-amber-50/25'
                          : blk
                          ? 'border-l-4 border-l-rose-500 border-slate-200 bg-rose-50/25'
                          : 'border-l-4 border-l-emerald-500 border-slate-200 bg-white hover:border-emerald-300'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-base font-extrabold text-slate-900">
                              Room {room.number}
                            </div>
                            <div className="text-xs text-slate-500 font-medium">
                              {room.category} • {room.floor || '1st Floor'} • ₹{room.rate}/N
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              activeStay
                                ? isBookingCheckedIn(activeStay)
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-amber-100 text-amber-900'
                                : blk
                                ? 'bg-rose-100 text-rose-800'
                                : dirty
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {activeStay
                              ? isBookingCheckedIn(activeStay)
                                ? 'Checked In'
                                : 'Reserved'
                              : blk
                              ? 'Blocked'
                              : dirty
                              ? `HK: ${room.cleaningStatus || 'Dirty'}`
                              : 'Available • Clean'}
                          </span>
                        </div>

                        {departingStay && !activeStay && (
                          <div className="text-[11px] bg-orange-50 border border-orange-200 text-orange-800 px-2.5 py-1.5 rounded-xl font-semibold">
                            Departure Today: {departingStay.guestName}
                          </div>
                        )}

                        {activeStay ? (
                          <div className="p-2.5 rounded-xl bg-white border border-slate-200/80 space-y-1 text-xs">
                            <div className="font-bold text-slate-900 flex items-center justify-between">
                              <span className="truncate">{activeStay.guestName}</span>
                              <span className="text-[10px] font-mono text-slate-500">
                                {activeStay.mobile}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {formatHumanDate(activeStay.checkInDate)} → {formatHumanDate(activeStay.checkOutDate)} ({activeStay.nights || 1}N)
                            </div>
                            <div className="flex items-center justify-between pt-1 text-[11px]">
                              <span className="text-slate-500">{activeStay.bookingSource}</span>
                              <span className="font-bold text-amber-800">
                                Paid ₹{activeStay.advanceAmount || 0}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="text-xs text-slate-400 py-2">
                            {blk
                              ? room.outOfOrderReason || 'Blocked for maintenance'
                              : dirty
                              ? `Needs cleaning (${room.assignedStaff || 'Unassigned'})`
                              : 'Vacant and ready for reservation or walk-in'}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 mt-3 border-t border-slate-100 flex items-center gap-2">
                        {activeStay ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openBookingActionModal(activeStay, 'details')}
                              className="flex-1 py-1.5 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs cursor-pointer"
                            >
                              Manage Stay
                            </button>
                            <button
                              type="button"
                              onClick={() => openBookingActionModal(activeStay, 'edit')}
                              className="py-1.5 px-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs cursor-pointer"
                            >
                              Edit
                            </button>
                          </>
                        ) : !blk ? (
                          allowBackDatedCheckIn || selectedDateIso >= todayStr ? (
                            <button
                              type="button"
                              onClick={() => handleEmptyCellClick(room, selectedDateIso)}
                              className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer"
                            >
                              + {selectedDateIso < todayStr ? 'Backdated Book' : 'Book'} Room {room.number}
                            </button>
                          ) : (
                            <div className="w-full py-1.5 px-2 rounded-xl bg-slate-100 text-slate-400 font-semibold text-xs text-center select-none">
                              Past Date (Booking Closed)
                            </div>
                          )
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
