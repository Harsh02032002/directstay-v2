import React from 'react';
import { X, ShieldAlert } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function DirtyRoomOverride({ model }: { model: ScreenModel }) {
  const {
    dirtyOverrideTarget, setDirtyOverrideTarget, currentRole, dirtyOverrideReason, setDirtyOverrideReason,
    handleOpenRoomChangeModal, executeCheckInWithHousekeepingGuard,
  } = model;

  return (
    <>
      {dirtyOverrideTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print">
          <div className="bg-white rounded-2xl border border-amber-300 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="bg-rose-700 text-white px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5" />
                <div>
                  <h3 className="text-sm font-bold">Housekeeping Alert — Room Not Ready</h3>
                  <p className="text-[11px] text-rose-100">
                    Room {dirtyOverrideTarget.dirtyRooms.map(d => d.number).join(', ')} is marked Dirty / In Cleaning
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDirtyOverrideTarget(null)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-700 leading-relaxed">
                DirectStay blocks check-in into <strong>Dirty</strong> rooms by default to protect guest quality. Please reassign a clean room, or use an authorised Manager/Admin override if Housekeeping has physically cleared the room.
              </p>

              {(currentRole === 'Admin' || currentRole === 'SuperAdmin' || currentRole === 'Manager') && (
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Authorised Override Reason *</label>
                  <input
                    type="text"
                    value={dirtyOverrideReason}
                    onChange={e => setDirtyOverrideReason(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                  />
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    const target = dirtyOverrideTarget.item;
                    setDirtyOverrideTarget(null);
                    handleOpenRoomChangeModal(target);
                  }}
                  className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold cursor-pointer"
                >
                  Reassign Clean Room
                </button>
                {(currentRole === 'Admin' || currentRole === 'SuperAdmin' || currentRole === 'Manager') && (
                  <button
                    type="button"
                    onClick={() =>
                      executeCheckInWithHousekeepingGuard(
                        dirtyOverrideTarget.item,
                        true,
                        dirtyOverrideReason.trim() || 'Supervisor Override'
                      )
                    }
                    className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold cursor-pointer"
                  >
                    Authorise Override &amp; Check-In
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
