import React from 'react';
import { CheckCircle2, Plus, Trash2, Download, X } from 'lucide-react';
import type { HkStage, HkPriority } from '../shared';
import { useHousekeepingModule } from '../context';

export const RoomSection: React.FC = () => {
  const {
    tasks,
    sortedStaff,
    editingRoom,
    setEditingRoom,
    modalStage,
    setModalStage,
    modalStaff,
    setModalStaff,
    modalCustomStaff,
    setModalCustomStaff,
    modalPriority,
    setModalPriority,
    modalNotes,
    setModalNotes,
    modalOutOfOrder,
    setModalOutOfOrder,
    modalOutOfOrderReason,
    setModalOutOfOrderReason,
    modalCheckedSop,
    setModalCheckedSop,
    sopChecklist,
    newChecklistStep,
    setNewChecklistStep,
    checkedSopSteps,
    setCheckedSopSteps,
    enrichedRooms,
    cleanCount,
    dirtyCount,
    inProgressCount,
    inspectionCount,
    handleSaveRoomModal,
    handleExportCsv,
    handleAddChecklistStep,
    handleRemoveChecklistStep,
    normalizedSub,
  } = useHousekeepingModule();
  return (
    <>
{normalizedSub === 'reports' && (() => {
        const completedTasksCount = tasks.filter((t) => t.status === 'Completed').length;
        const pendingTasksCount = tasks.filter((t) => t.status !== 'Completed').length;

        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Housekeeping Turnaround SOP Checklist ({sopChecklist.length})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Standard room cleaning &amp; supervisor inspection steps
                </p>
              </div>

              <form onSubmit={handleAddChecklistStep} className="flex items-center gap-2">
                <input
                  type="text"
                  value={newChecklistStep}
                  onChange={(e) => setNewChecklistStep(e.target.value)}
                  placeholder="Add new checklist step..."
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Step</span>
                </button>
              </form>

              <div className="space-y-2 text-xs text-slate-700">
                {sopChecklist.map((step, i) => {
                  const isChecked = checkedSopSteps[step] !== false;
                  return (
                    <div
                      key={`${step}-${i}`}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/60"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setCheckedSopSteps((prev) => ({
                            ...prev,
                            [step]: prev[step] === false ? true : false,
                          }))
                        }
                        className="flex items-center gap-2.5 text-left flex-1 cursor-pointer"
                      >
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${
                            isChecked ? 'text-emerald-600' : 'text-slate-300'
                          }`}
                        />
                        <span className={isChecked ? 'font-semibold text-slate-800' : 'text-slate-400 line-through'}>
                          {step}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveChecklistStep(step)}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Attendant Turnaround Productivity
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Completed vs. pending assignments per housekeeping attendant
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 text-amber-400 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[10px] font-bold uppercase text-emerald-700">
                    Clean &amp; Ready Rooms
                  </div>
                  <div className="text-2xl font-extrabold text-emerald-900 mt-1">{cleanCount}</div>
                  <div className="text-[11px] font-semibold text-emerald-700 mt-1">
                    {completedTasksCount} Tasks Completed
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="text-[10px] font-bold uppercase text-amber-800">
                    Active Queue
                  </div>
                  <div className="text-2xl font-extrabold text-amber-900 mt-1">
                    {dirtyCount + inProgressCount + inspectionCount}
                  </div>
                  <div className="text-[11px] font-semibold text-amber-700 mt-1">
                    {pendingTasksCount} Open Logs
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                {sortedStaff.map((s) => {
                  const done = tasks.filter(
                    (t) => t.assignedTo === s.name && t.status === 'Completed'
                  ).length;
                  const open = enrichedRooms.filter(
                    (x) => x.effectiveStaff === s.name && x.stage !== 'Clean'
                  ).length;
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200/70"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{s.name}</div>
                        <div className="text-[10.5px] text-slate-500">
                          {s.role} • {s.shift}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 font-bold text-[11px]">
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                          {done} Cleaned
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900">
                          {open} Active
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}
{/* ===================================================================== */}
{/* MODAL 1: INDIVIDUAL ROOM HOUSEKEEPING WORKFLOW & NOTES MODAL          */}
{/* ===================================================================== */}
{editingRoom && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-amber-400">
                  Room {editingRoom.number} — {editingRoom.category} ({editingRoom.floor || '1st Floor'})
                </h3>
                <p className="text-[11px] text-slate-300">
                  Front Office Status: {editingRoom.status}
                  {editingRoom.currentGuestName ? ` • Guest: ${editingRoom.currentGuestName}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRoom(null)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRoomModal} className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* 4-Stage Status Pipeline */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Cleaning Status Pipeline
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['Dirty', 'In Progress', 'Inspection', 'Clean'] as HkStage[]).map((st) => {
                    const active = !modalOutOfOrder && modalStage === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          setModalOutOfOrder(false);
                          setModalStage(st);
                        }}
                        className={`py-2 px-2.5 rounded-xl border font-bold text-[11px] transition cursor-pointer ${
                          active
                            ? st === 'Clean'
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                              : st === 'Dirty'
                              ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                              : st === 'In Progress'
                              ? 'bg-amber-500 border-amber-500 text-slate-950 shadow-xs'
                              : 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {st === 'In Progress' ? 'Cleaning' : st === 'Clean' ? 'Clean / Ready' : st}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-700">Assigned Staff</label>
                    {sortedStaff.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setModalCustomStaff((v) => !v)}
                        className="text-[10px] font-bold text-amber-700 hover:underline cursor-pointer"
                      >
                        {modalCustomStaff ? 'Roster' : 'Custom'}
                      </button>
                    )}
                  </div>
                  {sortedStaff.length > 0 && !modalCustomStaff ? (
                    <select
                      value={modalStaff}
                      onChange={(e) => setModalStaff(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                    >
                      <option value="">Unassigned</option>
                      {sortedStaff.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name} ({s.role})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={modalStaff}
                      onChange={(e) => setModalStaff(e.target.value)}
                      placeholder="Attendant name"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                    />
                  )}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Task Priority</label>
                  <select
                    value={modalPriority}
                    onChange={(e) => setModalPriority(e.target.value as HkPriority)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                  >
                    <option value="Low">Low</option>
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Cleaning Notes / Supervisor Remarks
                </label>
                <textarea
                  rows={2}
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                  placeholder="e.g., Stain on carpet treated, extra towels placed, inspected AC..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              {/* Checklist Verification */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">Turnaround Checklist</label>
                <div className="max-h-36 overflow-y-auto space-y-1 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70">
                  {sopChecklist.map((step) => (
                    <label
                      key={step}
                      className="flex items-center gap-2 text-[11px] font-medium text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(modalCheckedSop[step])}
                        onChange={(e) =>
                          setModalCheckedSop((prev) => ({ ...prev, [step]: e.target.checked }))
                        }
                        className="accent-emerald-600"
                      />
                      <span>{step}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Out of Order Toggle */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={modalOutOfOrder}
                    onChange={(e) => setModalOutOfOrder(e.target.checked)}
                    className="accent-rose-600"
                  />
                  <span>Mark Room Out of Order / Under Maintenance (Blocks Check-In)</span>
                </label>
                {modalOutOfOrder && (
                  <input
                    type="text"
                    value={modalOutOfOrderReason}
                    onChange={(e) => setModalOutOfOrderReason(e.target.value)}
                    placeholder="Reason (e.g. AC servicing / plumbing repair)..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                )}
              </div>

              {editingRoom.cleaningCompletedAt && (
                <div className="text-[11px] text-emerald-700 font-semibold">
                  Last Completed: {editingRoom.cleaningCompletedAt}
                  {editingRoom.verifiedBy ? ` • Verified by ${editingRoom.verifiedBy}` : ''}
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingRoom(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold cursor-pointer"
                >
                  Save &amp; Sync Room Status
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
{/* ===================================================================== */}
{/* MODAL 2: BULK "+ ASSIGN STAFF" MODAL                                  */}
{/* ===================================================================== */}
    </>
  );
};
