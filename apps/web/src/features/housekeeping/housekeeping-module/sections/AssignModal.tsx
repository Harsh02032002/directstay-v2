import React from 'react';
import { X } from 'lucide-react';
import type { HkStage, HkPriority } from '../shared';
import { useHousekeepingModule } from '../context';

export const AssignModal: React.FC = () => {
  const {
    rooms,
    sortedStaff,
    showAssignModal,
    setShowAssignModal,
    bulkSelectedRooms,
    setBulkSelectedRooms,
    bulkStaff,
    setBulkStaff,
    bulkCustomStaff,
    setBulkCustomStaff,
    bulkStage,
    setBulkStage,
    bulkPriority,
    setBulkPriority,
    bulkNotes,
    setBulkNotes,
    enrichedRooms,
    dirtyCount,
    inProgressCount,
    inspectionCount,
    handleConfirmBulkAssign,
  } = useHousekeepingModule();
  return (
    <>
{showAssignModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-amber-400">
                  Assign Housekeeping Staff to Rooms
                </h3>
                <p className="text-[11px] text-slate-300">
                  Select one or multiple rooms, set priority and dispatch to an attendant
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAssignModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmBulkAssign} className="p-5 overflow-y-auto space-y-4 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-slate-700">
                    Select Rooms ({bulkSelectedRooms.length} selected)
                  </label>
                  <div className="space-x-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        setBulkSelectedRooms(
                          enrichedRooms
                            .filter((x) => x.stage !== 'Clean' && x.room.status !== 'Out of Service')
                            .map((x) => x.room.number)
                        )
                      }
                      className="font-bold text-rose-700 hover:underline cursor-pointer"
                    >
                      Select Dirty ({dirtyCount + inProgressCount + inspectionCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkSelectedRooms(rooms.map((r) => r.number))}
                      className="font-bold text-amber-700 hover:underline cursor-pointer"
                    >
                      All
                    </button>
                    <button
                      type="button"
                      onClick={() => setBulkSelectedRooms([])}
                      className="font-bold text-slate-500 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  {enrichedRooms.map(({ room, stage }) => {
                    const checked = bulkSelectedRooms.includes(room.number);
                    return (
                      <button
                        key={room.id}
                        type="button"
                        onClick={() =>
                          setBulkSelectedRooms((prev) =>
                            prev.includes(room.number)
                              ? prev.filter((n) => n !== room.number)
                              : [...prev, room.number]
                          )
                        }
                        className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                          checked
                            ? 'bg-slate-900 border-slate-900 text-amber-400'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-amber-300'
                        }`}
                      >
                        <div className="font-extrabold font-mono">{room.number}</div>
                        <div className="text-[10px] opacity-80 truncate">{stage}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-700">Housekeeping Staff *</label>
                    {sortedStaff.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setBulkCustomStaff((v) => !v)}
                        className="text-[10px] font-bold text-amber-700 hover:underline cursor-pointer"
                      >
                        {bulkCustomStaff ? 'Roster' : 'Custom'}
                      </button>
                    )}
                  </div>
                  {sortedStaff.length > 0 && !bulkCustomStaff ? (
                    <select
                      value={bulkStaff}
                      onChange={(e) => setBulkStaff(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                    >
                      <option value="">-- Select Staff --</option>
                      {sortedStaff.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name} ({s.role})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={bulkStaff}
                      onChange={(e) => setBulkStaff(e.target.value)}
                      placeholder="Attendant name"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                    />
                  )}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Priority</label>
                  <select
                    value={bulkPriority}
                    onChange={(e) => setBulkPriority(e.target.value as HkPriority)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                  >
                    <option value="Low">Low</option>
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Target Stage</label>
                  <select
                    value={bulkStage}
                    onChange={(e) => setBulkStage(e.target.value as HkStage)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                  >
                    <option value="Dirty">Dirty (Queued)</option>
                    <option value="In Progress">Cleaning in Progress</option>
                    <option value="Inspection">Inspection Pending</option>
                    <option value="Clean">Clean / Ready</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Cleaning Instructions</label>
                  <input
                    type="text"
                    value={bulkNotes}
                    onChange={(e) => setBulkNotes(e.target.value)}
                    placeholder="Optional task note..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#b0882e] text-[color:var(--ds-primary,#17120F)] font-extrabold cursor-pointer"
                >
                  Assign Staff ({bulkSelectedRooms.length})
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
