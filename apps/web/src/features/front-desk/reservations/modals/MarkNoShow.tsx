import React from 'react';
import { X, UserX } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function MarkNoShow({ model }: { model: ScreenModel }) {
  const {
    noShowModalTarget, setNoShowModalTarget, handleConfirmMarkNoShow, noShowReasonInput,
    setNoShowReasonInput,
  } = model;

  return (
    <>
      {noShowModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print">
          <div className="bg-white rounded-2xl border border-amber-300 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="bg-amber-600 text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold flex items-center gap-2">
                  <UserX className="w-4 h-4" />
                  Mark Reservation as No-Show
                </h3>
                <p className="text-[11px] text-amber-100 font-mono">
                  #{noShowModalTarget.booking.id} • {noShowModalTarget.booking.guestName} ({noShowModalTarget.displayRoomsLabel})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNoShowModalTarget(null)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmMarkNoShow} className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                Marking this booking as <strong>No-Show</strong> will immediately release reserved room availability ({noShowModalTarget.roomNumbers.join(', ') || 'Unassigned'}) for Stay Overview &amp; Front Desk.
              </div>
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">No-Show Reason *</label>
                <input
                  type="text"
                  required
                  value={noShowReasonInput}
                  onChange={e => setNoShowReasonInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNoShowModalTarget(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl font-bold text-slate-600 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold cursor-pointer"
                >
                  Confirm No-Show
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
