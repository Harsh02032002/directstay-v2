import React from 'react';
import { X, AlertTriangle, ArrowLeftRight } from 'lucide-react';
import { validateRoomAllocationForDates } from '../../reservationHelpers';
import { getTodayDateStr } from '../utils/reservationDates';
import type { ScreenModel } from '../types';

export default function ChangeRoom({ model }: { model: ScreenModel }) {
  const {
    roomChangeTarget, setRoomChangeTarget, handleConfirmRoomChange, roomChangeError, rooms,
    roomChangeSelection, bookings, checkins, setRoomChangeSelection, roomChangeReason,
    setRoomChangeReason,
  } = model;

  return (
    <>
      {roomChangeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print">
          <div className="bg-white rounded-2xl border border-indigo-200 shadow-2xl max-w-xl w-full overflow-hidden max-h-[90vh] flex flex-col">
            <div className="bg-[#1E1610] text-[#FBF4E0] px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-serif font-bold flex items-center gap-2">
                  <ArrowLeftRight className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" />
                  Room Change • {roomChangeTarget.booking.guestName}
                </h3>
                <p className="text-[11px] text-[#FBF4E0]/75 mt-0.5">
                  Current: {roomChangeTarget.displayRoomsLabel} • Select {roomChangeTarget.roomCount} room{roomChangeTarget.roomCount > 1 ? 's' : ''} ({roomChangeTarget.booking.checkInDate} → {roomChangeTarget.booking.checkOutDate || 'Open'})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoomChangeTarget(null)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmRoomChange} className="p-5 overflow-y-auto space-y-4 text-xs">
              {roomChangeError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{roomChangeError}</span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto p-1">
                {rooms.map(rm => {
                  const rNum = String(rm.number).trim();
                  const isPicked = roomChangeSelection.includes(rNum);
                  const check = validateRoomAllocationForDates({
                    targetRoomNumbers: [rNum],
                    checkInDate: roomChangeTarget.booking.checkInDate,
                    checkOutDate: roomChangeTarget.booking.checkOutDate,
                    excludeBookingId: roomChangeTarget.booking.id,
                    excludeCheckinId: roomChangeTarget.linkedCheckin?.id,
                    rooms,
                    bookings,
                    checkins,
                    todayStr: getTodayDateStr(),
                  });
                  const isDirty = rm.status === 'Dirty' || rm.cleaningStatus === 'Dirty';
                  return (
                    <button
                      key={rm.id}
                      type="button"
                      disabled={!check.valid && !isPicked}
                      onClick={() => {
                        if (roomChangeTarget.roomCount <= 1) {
                          setRoomChangeSelection([rNum]);
                        } else {
                          setRoomChangeSelection(prev =>
                            prev.includes(rNum) ? prev.filter(x => x !== rNum) : [...prev, rNum]
                          );
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all ${
                        isPicked
                          ? 'bg-[#1E1610] text-[#FBF4E0] border-[color:var(--ds-accent,#C49A3A)] shadow-sm cursor-pointer'
                          : check.valid
                          ? 'bg-white hover:bg-[#FFFDF7] border-slate-200 text-slate-800 cursor-pointer'
                          : 'bg-slate-100 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold font-mono text-sm">Rm {rNum}</span>
                        <span
                          className={`text-[9.5px] px-1.5 py-0.5 rounded font-bold ${
                            isPicked
                              ? 'bg-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)]'
                              : !check.valid
                              ? 'bg-rose-100 text-rose-700'
                              : isDirty
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {!check.valid ? 'Booked' : isDirty ? 'Dirty' : 'Ready'}
                        </span>
                      </div>
                      <div className="text-[10px] opacity-80 truncate mt-0.5">{rm.category}</div>
                      <div className="text-[10.5px] font-mono font-bold mt-0.5">₹{rm.rate}/N</div>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Reason for Room Change</label>
                <input
                  type="text"
                  value={roomChangeReason}
                  onChange={e => setRoomChangeReason(e.target.value)}
                  placeholder="e.g. Guest requested higher floor / AC issue"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              {roomChangeTarget.canonicalStatus === 'Checked-In' && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                  Note: Because this guest is currently <strong>Checked-In</strong>, the vacated room(s) will automatically be marked <strong>Dirty</strong> for Housekeeping turnover.
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRoomChangeTarget(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl font-bold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#b0882e] text-[color:var(--ds-primary,#17120F)] rounded-xl font-bold cursor-pointer"
                >
                  Confirm Room Change ({roomChangeSelection.join(', ') || 'None'})
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
