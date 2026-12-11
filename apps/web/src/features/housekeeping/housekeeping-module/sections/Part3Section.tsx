import React from 'react';
import { Users, Search, ArrowRight, Flag } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import { normalizeCategory } from '../../../../shared/lib/roomCategory';
import type { HkStage } from '../shared';
import { nextHkStage, nextStageButtonLabel } from '../shared';
import { useHousekeepingModule } from '../context';

export const Part3Section: React.FC = () => {
  const {
    viewLayout,
    roomBoxSearch,
    setRoomBoxSearch,
    selectedFloor,
    setSelectedFloor,
    statusFilter,
    setStatusFilter,
    uniqueFloors,
    filteredRooms,
    hkCategories,
    applyHousekeepingPatch,
    openRoomDetailModal,
  } = useHousekeepingModule();
  return (
    <>
<div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-3 border-b border-slate-100">
              {/* Dynamic Floor Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedFloor('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    selectedFloor === 'ALL'
                      ? 'bg-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  All Floors
                </button>
                {uniqueFloors.map((fl) => (
                  <button
                    key={fl}
                    type="button"
                    onClick={() => setSelectedFloor(fl)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      selectedFloor === fl
                        ? 'bg-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] shadow-2xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {fl}
                  </button>
                ))}
              </div>

              {/* Room Filter Input + Status Dropdown */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={roomBoxSearch}
                    onChange={(e) => setRoomBoxSearch(e.target.value)}
                    placeholder="Search room..."
                    className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-800 focus:outline-none focus:bg-white focus:border-amber-500 w-36 sm:w-44"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-amber-500"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Clean">Clean / Guest Ready</option>
                  <option value="Dirty">Dirty</option>
                  <option value="In Progress">Cleaning in Progress</option>
                  <option value="Inspection">Inspection Pending</option>
                  <option value="Out of Service">Out of Order</option>
                </select>
              </div>
            </div>
{/* --------------------------------------------------------------- */}
{/* LAYOUT 1: BOARD VIEW (Individual Room Cards Grid)               */}
{/* --------------------------------------------------------------- */}
{viewLayout === 'board' && (
              <>
                {filteredRooms.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl">
                    No rooms match the selected floor/status filters.
                  </div>
                ) : (
                  <div className="space-y-6">
                    {hkCategories.map((catName) => {
                      const catItems = filteredRooms
                        .filter((item) => normalizeCategory(item.room.category) === catName)
                        .sort((a, b) => {
                          const numA = parseInt(String(a.room.number).replace(/\D/g, ''), 10) || 0;
                          const numB = parseInt(String(b.room.number).replace(/\D/g, ''), 10) || 0;
                          return numA - numB;
                        });

                      if (catItems.length === 0) return null;

                      return (
                        <div key={catName} className="space-y-3">
                          <div className="flex items-center justify-between bg-gradient-to-r from-[#FAF6EE] to-white border border-[#E8DEC8] px-3.5 py-2 rounded-xl shadow-2xs">
                            <div className="flex items-center gap-2.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-[color:var(--ds-accent,#C49A3A)] shadow-xs" />
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-[color:var(--ds-accent-2,#DFB962)] via-[color:var(--ds-accent,#CEA346)] to-[color:var(--ds-accent,#BE9032)] text-[color:var(--ds-primary,#17120F)] font-black text-xs sm:text-sm uppercase tracking-wider shadow-xs border border-[color:var(--ds-accent,#C49A3A)]/40">
                                {catName}
                              </span>
                              <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-white text-[#3E5068] border border-[#E2D6BE]">
                                {catItems.length} {catItems.length === 1 ? 'room' : 'rooms'}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                            {catItems.map((item) => {
                      const {
                        room,
                        stage,
                        effectiveStaff,
                        effectivePriority,
                        effectiveNotes,
                        completedTimestamp,
                      } = item;
                      const isOoo = room.status === 'Out of Service';
                      const borderAccent = isOoo
                        ? 'border-l-slate-500'
                        : stage === 'Clean'
                        ? 'border-l-emerald-500'
                        : stage === 'Dirty'
                        ? 'border-l-rose-500'
                        : stage === 'In Progress'
                        ? 'border-l-amber-500'
                        : 'border-l-indigo-500';

                      const badgeClasses = isOoo
                        ? 'bg-slate-200 text-slate-800'
                        : stage === 'Clean'
                        ? 'bg-emerald-50 text-emerald-700'
                        : stage === 'Dirty'
                        ? 'bg-rose-50 text-rose-700'
                        : stage === 'In Progress'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-indigo-50 text-indigo-700';

                      const badgeText = isOoo
                        ? '• Blocked'
                        : stage === 'In Progress'
                        ? '• In Progress'
                        : stage === 'Inspection'
                        ? '• Inspection'
                        : `• ${stage}`;

                      return (
                        <div
                          key={room.id}
                          onClick={() => openRoomDetailModal(item)}
                          className={`group rounded-2xl border border-slate-200/90 border-l-4 ${borderAccent} bg-white hover:shadow-md transition p-3.5 flex flex-col justify-between cursor-pointer space-y-3`}
                        >
                          <div className="space-y-1.5">
                            {/* Room Number & Status Badge */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-base font-extrabold text-slate-900 tracking-tight font-mono">
                                {room.number}
                              </div>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold whitespace-nowrap ${badgeClasses}`}
                              >
                                {badgeText}
                              </span>
                            </div>

                            {/* Category + Occupancy Tag */}
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-xs font-bold text-slate-700 truncate">
                                {room.category}
                              </span>
                              {room.status === 'Occupied' && (
                                <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 text-[9.5px] font-bold shrink-0">
                                  Occupied
                                </span>
                              )}
                            </div>

                            {/* Priority / Notes / Completion Timestamp */}
                            {(effectivePriority === 'Urgent' ||
                              effectivePriority === 'High' ||
                              effectiveNotes ||
                              completedTimestamp) && (
                              <div className="pt-1 space-y-1">
                                {(effectivePriority === 'Urgent' || effectivePriority === 'High') &&
                                  stage !== 'Clean' && (
                                    <span
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-extrabold ${
                                        effectivePriority === 'Urgent'
                                          ? 'bg-rose-100 text-rose-800'
                                          : 'bg-amber-100 text-amber-900'
                                      }`}
                                    >
                                      <Flag className="w-2.5 h-2.5" />
                                      {effectivePriority} Priority
                                    </span>
                                  )}
                                {effectiveNotes && stage !== 'Clean' && (
                                  <p className="text-[10.5px] text-slate-500 line-clamp-1">
                                    {effectiveNotes}
                                  </p>
                                )}
                                {stage === 'Clean' && completedTimestamp && (
                                  <p className="text-[10px] text-emerald-700 font-medium truncate">
                                    ✓ Ready: {completedTimestamp}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Bottom Row: Assigned Staff & Floor Pill + Quick Stage Advance */}
                          <div className="space-y-2 pt-2 border-t border-slate-100">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="w-5 h-5 rounded-full bg-amber-50 text-amber-800 inline-flex items-center justify-center shrink-0">
                                  <Users className="w-3 h-3" />
                                </span>
                                <span
                                  className={`truncate ${
                                    effectiveStaff
                                      ? 'font-bold text-slate-800'
                                      : 'italic text-slate-400'
                                  }`}
                                >
                                  {effectiveStaff || 'Unassigned'}
                                </span>
                              </div>
                              <span className="px-2 py-0.5 rounded-md bg-amber-50/90 text-amber-950 font-bold text-[10px] shrink-0">
                                {room.floor || '1st Floor'}
                              </span>
                            </div>

                            {!isOoo && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const targetNext: HkStage =
                                    stage === 'Clean' ? 'Dirty' : nextHkStage(stage);
                                  applyHousekeepingPatch([room.number], {
                                    cleaningStatus: targetNext,
                                    assignedStaff: effectiveStaff || undefined,
                                    priority: effectivePriority,
                                    notes: effectiveNotes,
                                  });
                                  showToast(
                                    `Room ${room.number} marked as ${
                                      targetNext === 'Clean' ? 'Clean & Ready' : targetNext
                                    }.`,
                                    'success'
                                  );
                                }}
                                className={`w-full py-1.5 rounded-lg text-[11px] font-bold transition flex items-center justify-center gap-1 cursor-pointer ${
                                  stage === 'Dirty'
                                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                    : stage === 'In Progress'
                                    ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                                    : stage === 'Inspection'
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                                }`}
                              >
                                <span>{nextStageButtonLabel(stage)}</span>
                                {stage !== 'Clean' && <ArrowRight className="w-3 h-3" />}
                              </button>
                            )}
                          </div>
                        </div>
                      );
})}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
{/* --------------------------------------------------------------- */}
{/* LAYOUT 2: TABLE VIEW                                            */}
{/* --------------------------------------------------------------- */}
    </>
  );
};
