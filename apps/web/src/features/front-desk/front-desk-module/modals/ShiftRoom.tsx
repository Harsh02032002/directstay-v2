import React from 'react';
import type { ScreenModel } from '../types';

export default function ShiftRoom({ model }: { model: ScreenModel }) {
  const {
    roomShiftModalBooking, setRoomShiftModalBooking, shiftTargetRoom, setShiftTargetRoom,
    availableCleanRooms, onChangeRoom, setLifecycleBanner,
  } = model;

  return (
    <>
      {roomShiftModalBooking && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden animate-fade-in">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-amber-400">
                  In-House Room Change / Shift Room
                </h3>
                <p className="text-[11px] text-slate-300">
                  {roomShiftModalBooking.customerName} • Current Room:{' '}
                  {roomShiftModalBooking.roomNumbers.join(', ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoomShiftModalBooking(null)}
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Select Available Clean Target Room *
                </label>
                <select
                  value={shiftTargetRoom}
                  onChange={(e) => setShiftTargetRoom(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 font-bold bg-white"
                >
                  {availableCleanRooms.map((r) => (
                    <option key={r.id} value={r.number}>
                      {r.name} ({r.category} — ₹{r.rate}/N • Clean & Available)
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[11px] text-slate-500">
                Shifting the guest will mark old Room {roomShiftModalBooking.roomNumbers[0]} as{' '}
                <strong>Dirty</strong> for housekeeping and mark new Room {shiftTargetRoom} as{' '}
                <strong>Occupied</strong>.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRoomShiftModalBooking(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (onChangeRoom && shiftTargetRoom) {
                      onChangeRoom(
                        roomShiftModalBooking.id,
                        roomShiftModalBooking.roomNumbers[0],
                        shiftTargetRoom
                      );
                      setLifecycleBanner(
                        `Shifted ${roomShiftModalBooking.customerName} from Room ${roomShiftModalBooking.roomNumbers[0]} to Room ${shiftTargetRoom}.`
                      );
                    }
                    setRoomShiftModalBooking(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold cursor-pointer"
                >
                  Confirm Room Shift
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
