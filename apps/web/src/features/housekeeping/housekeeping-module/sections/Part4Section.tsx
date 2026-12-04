import React from 'react';
import { showToast } from '@directstay/shared/lib/toast';
import type { HkStage, HkPriority } from '../shared';
import { nextHkStage, nextStageButtonLabel } from '../shared';
import { useHousekeepingModule } from '../context';

export const Part4Section: React.FC = () => {
  const {
    sortedStaff,
    viewLayout,
    filteredRooms,
    applyHousekeepingPatch,
    openRoomDetailModal,
    attendantGroups,
  } = useHousekeepingModule();
  return (
    <>
{viewLayout === 'table' && (
              <div className="overflow-x-auto w-full">
                <table className="w-full min-w-[780px] text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-[10.5px] font-bold uppercase text-slate-500 border-y border-slate-200">
                      <th className="py-3 px-3.5">Room</th>
                      <th className="py-3 px-3.5">Category &amp; Floor</th>
                      <th className="py-3 px-3.5">Front Office</th>
                      <th className="py-3 px-3.5">Housekeeping Status</th>
                      <th className="py-3 px-3.5">Priority</th>
                      <th className="py-3 px-3.5">Assigned Staff</th>
                      <th className="py-3 px-3.5">Notes / Completed At</th>
                      <th className="py-3 px-3.5 text-right">Workflow Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRooms.map((item) => {
                      const {
                        room,
                        stage,
                        effectiveStaff,
                        effectivePriority,
                        effectiveNotes,
                        completedTimestamp,
                      } = item;
                      const isOoo = room.status === 'Out of Service';

                      return (
                        <tr key={room.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-3.5 font-extrabold text-slate-900 font-mono text-sm">
                            {room.number}
                          </td>
                          <td className="py-3 px-3.5">
                            <div className="font-bold text-slate-800">{room.category}</div>
                            <div className="text-[11px] text-slate-400">{room.floor || '1st Floor'}</div>
                          </td>
                          <td className="py-3 px-3.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                room.status === 'Occupied'
                                  ? 'bg-sky-100 text-sky-800'
                                  : room.status === 'Confirmed'
                                  ? 'bg-amber-100 text-amber-900'
                                  : room.status === 'Out of Service'
                                  ? 'bg-slate-200 text-slate-700'
                                  : room.status === 'Dirty'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {room.status}
                              {room.currentGuestName ? ` • ${room.currentGuestName}` : ''}
                            </span>
                          </td>
                          <td className="py-3 px-3.5">
                            {isOoo ? (
                              <span className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 font-bold text-[11px]">
                                Out of Order
                              </span>
                            ) : (
                              <select
                                value={stage}
                                onChange={(e) => {
                                  const nextSt = e.target.value as HkStage;
                                  applyHousekeepingPatch([room.number], {
                                    cleaningStatus: nextSt,
                                    assignedStaff: effectiveStaff || undefined,
                                    priority: effectivePriority,
                                    notes: effectiveNotes,
                                  });
                                  showToast(`Room ${room.number} -> ${nextSt}`, 'success');
                                }}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                  stage === 'Clean'
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                    : stage === 'Dirty'
                                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                                    : stage === 'In Progress'
                                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                                    : 'bg-indigo-50 border-indigo-200 text-indigo-800'
                                }`}
                              >
                                <option value="Dirty">Dirty</option>
                                <option value="In Progress">Cleaning in Progress</option>
                                <option value="Inspection">Inspection</option>
                                <option value="Clean">Clean / Ready</option>
                              </select>
                            )}
                          </td>
                          <td className="py-3 px-3.5">
                            <select
                              value={effectivePriority}
                              onChange={(e) =>
                                applyHousekeepingPatch([room.number], {
                                  cleaningStatus: stage,
                                  assignedStaff: effectiveStaff || undefined,
                                  priority: e.target.value as HkPriority,
                                  notes: effectiveNotes,
                                })
                              }
                              className="px-2 py-1 rounded-lg border border-slate-200 bg-white font-bold text-[11px]"
                            >
                              <option value="Low">Low</option>
                              <option value="Normal">Normal</option>
                              <option value="High">High</option>
                              <option value="Urgent">Urgent</option>
                            </select>
                          </td>
                          <td className="py-3 px-3.5">
                            <select
                              value={effectiveStaff || ''}
                              onChange={(e) => {
                                applyHousekeepingPatch([room.number], {
                                  cleaningStatus: stage,
                                  assignedStaff: e.target.value || 'Unassigned',
                                  priority: effectivePriority,
                                  notes: effectiveNotes,
                                });
                                showToast(
                                  e.target.value
                                    ? `Assigned ${e.target.value} to Room ${room.number}.`
                                    : `Unassigned Room ${room.number}.`,
                                  'info'
                                );
                              }}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-semibold text-slate-800 text-[11px]"
                            >
                              <option value="">Unassigned</option>
                              {sortedStaff.map((s) => (
                                <option key={s.id} value={s.name}>
                                  {s.name} ({s.role})
                                </option>
                              ))}
                              {effectiveStaff &&
                                !sortedStaff.some((s) => s.name === effectiveStaff) && (
                                  <option value={effectiveStaff}>{effectiveStaff}</option>
                                )}
                            </select>
                          </td>
                          <td className="py-3 px-3.5 max-w-[200px]">
                            {effectiveNotes && (
                              <div className="text-slate-700 truncate" title={effectiveNotes}>
                                {effectiveNotes}
                              </div>
                            )}
                            {completedTimestamp && (
                              <div className="text-[10px] text-emerald-700 font-semibold">
                                Done: {completedTimestamp}
                              </div>
                            )}
                            {!effectiveNotes && !completedTimestamp && (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-right whitespace-nowrap space-x-1.5">
                            {!isOoo && stage !== 'Clean' && (
                              <button
                                type="button"
                                onClick={() => {
                                  const nextSt = nextHkStage(stage);
                                  applyHousekeepingPatch([room.number], {
                                    cleaningStatus: nextSt,
                                    assignedStaff: effectiveStaff || undefined,
                                    priority: effectivePriority,
                                    notes: effectiveNotes,
                                  });
                                  showToast(`Room ${room.number} -> ${nextSt}`, 'success');
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                              >
                                {nextStageButtonLabel(stage)}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openRoomDetailModal(item)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-[11px] cursor-pointer"
                            >
                              Notes / Edit
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
{/* --------------------------------------------------------------- */}
{/* LAYOUT 3: BY ATTENDANT VIEW                                     */}
{/* --------------------------------------------------------------- */}
{viewLayout === 'attendant' && (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {attendantGroups.map(([attendantName, assignedList]) => {
                  const doneInGroup = assignedList.filter((x) => x.stage === 'Clean').length;
                  const pct =
                    assignedList.length > 0
                      ? Math.round((doneInGroup / assignedList.length) * 100)
                      : 0;
                  const staffMeta = sortedStaff.find((s) => s.name === attendantName);

                  return (
                    <div
                      key={attendantName}
                      className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-9 h-9 rounded-xl font-extrabold text-xs inline-flex items-center justify-center ${
                                attendantName === 'Unassigned'
                                  ? 'bg-slate-200 text-slate-600'
                                  : 'bg-slate-900 text-amber-400'
                              }`}
                            >
                              {attendantName.slice(0, 2).toUpperCase()}
                            </span>
                            <div>
                              <div className="text-sm font-extrabold text-slate-900">
                                {attendantName}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {staffMeta
                                  ? `${staffMeta.role} • ${staffMeta.shift}`
                                  : attendantName === 'Unassigned'
                                  ? 'Awaiting staff allocation'
                                  : 'Housekeeping Attendant'}
                              </div>
                            </div>
                          </div>
                          <span className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-xs font-extrabold text-slate-800">
                            {assignedList.length} Rooms
                          </span>
                        </div>

                        {/* Progress Bar */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10.5px] font-bold text-slate-500">
                            <span>
                              {doneInGroup}/{assignedList.length} Clean
                            </span>
                            <span>{pct}% Ready</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {/* Assigned Room Pills */}
                        <div className="space-y-2 pt-1 max-h-64 overflow-y-auto pr-1">
                          {assignedList.length === 0 ? (
                            <div className="p-3 rounded-xl bg-white border border-dashed border-slate-200 text-center text-[11px] text-slate-400">
                              No rooms currently assigned to {attendantName}.
                            </div>
                          ) : (
                            assignedList.map((item) => (
                              <div
                                key={item.room.id}
                                onClick={() => openRoomDetailModal(item)}
                                className="p-2.5 rounded-xl bg-white border border-slate-200 hover:border-amber-400 flex items-center justify-between gap-2 text-xs cursor-pointer transition"
                              >
                                <div className="min-w-0">
                                  <div className="font-extrabold text-slate-900">
                                    Room {item.room.number}{' '}
                                    <span className="font-normal text-slate-500">
                                      • {item.room.category}
                                    </span>
                                  </div>
                                  {item.effectiveNotes && (
                                    <div className="text-[10.5px] text-slate-500 truncate">
                                      {item.effectiveNotes}
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      item.stage === 'Clean'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : item.stage === 'Dirty'
                                        ? 'bg-rose-50 text-rose-700'
                                        : item.stage === 'In Progress'
                                        ? 'bg-amber-50 text-amber-800'
                                        : 'bg-indigo-50 text-indigo-700'
                                    }`}
                                  >
                                    {item.stage}
                                  </span>
                                  {item.stage !== 'Clean' && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        const nextSt = nextHkStage(item.stage);
                                        applyHousekeepingPatch([item.room.number], {
                                          cleaningStatus: nextSt,
                                          assignedStaff: item.effectiveStaff || undefined,
                                          priority: item.effectivePriority,
                                          notes: item.effectiveNotes,
                                        });
                                      }}
                                      className="px-2 py-0.5 rounded bg-slate-900 text-amber-400 text-[10px] font-bold cursor-pointer"
                                    >
                                      Next →
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
    </>
  );
};
