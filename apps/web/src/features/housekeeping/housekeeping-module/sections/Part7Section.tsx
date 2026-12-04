import React from 'react';
import { Sparkles, CheckCircle2, Clock, Plus, Shirt } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import LostAndFoundWorkspace from '../../../lost-and-found/LostAndFoundWorkspace';
import type { HkPriority } from '../shared';
import { resolveRoomHkStage } from '../shared';
import { useHousekeepingModule } from '../context';

export const Part7Section: React.FC = () => {
  const {
    rooms,
    onCompleteTask,
    onAddLostFound,
    onUpdateLostFound,
    onUpdateAllLostFound,
    loggedInUser,
    sortedStaff,
    selectedRoomNumber,
    setSelectedRoomNumber,
    taskDesc,
    setTaskDesc,
    assignedTo,
    setAssignedTo,
    taskPriority,
    setTaskPriority,
    isCustomStaff,
    setIsCustomStaff,
    laundryRoom,
    setLaundryRoom,
    laundryItems,
    setLaundryItems,
    laundryAmount,
    setLaundryAmount,
    localLostFound,
    setLocalLostFound,
    filteredTasks,
    filteredLaundryOrders,
    handleCreateTask,
    handleCreateLaundry,
    normalizedSub,
  } = useHousekeepingModule();
  return (
    <>
{/* ===================================================================== */}
{/* SUB-TAB 2: TASK QUEUE & DISPATCH LOG (Preserved & Enhanced)           */}
{/* ===================================================================== */}
{normalizedSub === 'room_cleaning' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateTask}
            className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4 h-fit"
          >
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Dispatch Room Cleaning Task
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Select Room</label>
                <select
                  value={selectedRoomNumber}
                  onChange={(e) => setSelectedRoomNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold bg-white"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.number}>
                      {r.name} ({r.category} • {resolveRoomHkStage(r)})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Task Priority</label>
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as HkPriority)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold bg-white"
                >
                  <option value="Low">Low</option>
                  <option value="Normal">Normal</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-600">Assign Attendant (Staff)</label>
                  {sortedStaff.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setIsCustomStaff((v) => !v)}
                      className="text-[11px] font-bold text-amber-700 hover:underline cursor-pointer"
                    >
                      {isCustomStaff ? 'Select from Staff List' : '+ Type Custom Name'}
                    </button>
                  )}
                </div>
                {sortedStaff.length > 0 && !isCustomStaff ? (
                  <select
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold text-slate-800"
                  >
                    <option value="">-- Select Staff Member --</option>
                    {sortedStaff.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name} ({s.role} • {s.department})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                    placeholder="Enter staff name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                )}
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Cleaning Notes</label>
                <textarea
                  rows={3}
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  placeholder="e.g., Deep clean washroom, replace linen, VIP arrival at 2 PM"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create &amp; Dispatch Task
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Housekeeping Task &amp; Completion Log ({filteredTasks.length})
              </h3>
              <span className="text-xs text-slate-500">
                Synced with Room Board &amp; Front Desk Availability
              </span>
            </div>
            <div className="overflow-x-auto w-full">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
                    <th className="py-3 px-4">Room</th>
                    <th className="py-3 px-4">Notes &amp; Priority</th>
                    <th className="py-3 px-4">Assigned Staff</th>
                    <th className="py-3 px-4">Stage &amp; Timestamps</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTasks.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-400">
                        No housekeeping tasks found for the selected date range.
                      </td>
                    </tr>
                  ) : (
                    filteredTasks.map((task) => (
                      <tr key={task.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-extrabold text-slate-900">{task.roomName}</div>
                          <div className="text-[10px] text-slate-400">{task.category}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5">
                            {task.priority && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${
                                  task.priority === 'Urgent'
                                    ? 'bg-rose-100 text-rose-800'
                                    : task.priority === 'High'
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {task.priority}
                              </span>
                            )}
                            <span className="font-semibold text-slate-800">{task.description}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            Queued: {task.timing}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-700 whitespace-nowrap">
                          {task.assignedTo}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${
                              task.status === 'Completed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : task.status === 'Inspection'
                                ? 'bg-indigo-100 text-indigo-800'
                                : task.status === 'In Progress'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {task.status === 'Completed' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : (
                              <Clock className="w-3 h-3" />
                            )}
                            {task.status === 'Pending' ? 'Dirty / Queued' : task.status}
                          </span>
                          {task.completedAt && (
                            <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">
                              Done: {task.completedAt}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {task.status !== 'Completed' ? (
                            <button
                              type="button"
                              onClick={() => onCompleteTask(task.id)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                            >
                              Mark Clean &amp; Ready
                            </button>
                          ) : (
                            <span className="text-[11px] font-bold text-emerald-600">
                              ✓ Synced Clean
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
{/* ===================================================================== */}
{/* SUB-TAB 3: LAUNDRY & LINEN DESK (100% Preserved)                      */}
{/* ===================================================================== */}
{normalizedSub === 'laundry' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleCreateLaundry}
            className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4 h-fit"
          >
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Shirt className="w-4 h-4 text-blue-600" />
              New Guest Laundry Order
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Guest Room</label>
                <select
                  value={laundryRoom}
                  onChange={(e) => setLaundryRoom(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold bg-white"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.number}>
                      {r.name} ({r.currentGuestName || r.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">Garment Items Summary *</label>
                <input
                  type="text"
                  required
                  value={laundryItems}
                  onChange={(e) => setLaundryItems(e.target.value)}
                  placeholder="e.g., 2x Shirts, 1x Trouser (Wash & Iron)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-600 mb-1">
                  Total Charge (₹) — Posted to Room Folio
                </label>
                <input
                  type="number"
                  min={0}
                  value={laundryAmount || ''}
                  onChange={(e) => setLaundryAmount(Number(e.target.value))}
                  placeholder="250"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs cursor-pointer"
            >
              + Create Laundry Order &amp; Post to Folio
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="overflow-x-auto w-full">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
                    <th className="py-3 px-4">Order #</th>
                    <th className="py-3 px-4">Room &amp; Guest</th>
                    <th className="py-3 px-4">Garments</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Billing</th>
                    <th className="py-3 px-4">Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLaundryOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-slate-400">
                        No laundry orders found for the selected date range.
                      </td>
                    </tr>
                  ) : (
                    filteredLaundryOrders.map((ord) => (
                      <tr key={ord.id}>
                        <td className="py-3.5 px-4 font-bold whitespace-nowrap">{ord.orderNumber}</td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="font-bold">Room {ord.roomNumber}</div>
                          <div className="text-[11px] text-slate-500">{ord.guestName}</div>
                        </td>
                        <td className="py-3.5 px-4">{ord.itemsSummary}</td>
                        <td className="py-3.5 px-4 font-extrabold whitespace-nowrap">
                          {formatCurrency(ord.totalAmount)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                            {ord.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-blue-700 whitespace-nowrap">
                          {ord.deliveryStatus}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
{/* ===================================================================== */}
{/* SUB-TAB 4: COMPLETE LOST & FOUND MODULE (Lost + Found + Matching)     */}
{/* ===================================================================== */}
{normalizedSub === 'lost_found' && (
        <LostAndFoundWorkspace
          items={localLostFound}
          rooms={rooms}
          staff={sortedStaff}
          loggedInUser={loggedInUser || 'Front Desk'}
          onAddItem={(item) => {
            if (onAddLostFound) {
              onAddLostFound(item);
            } else {
              setLocalLostFound((prev) => [{ id: `LF-${Date.now()}`, ...item }, ...prev]);
            }
          }}
          onUpdateItem={(id, patch) => {
            setLocalLostFound((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
            if (onUpdateLostFound) {
              onUpdateLostFound(id, patch);
            }
          }}
          onUpdateAllItems={(nextAll) => {
            setLocalLostFound(nextAll);
            if (onUpdateAllLostFound) {
              onUpdateAllLostFound(nextAll);
            }
          }}
        />
      )}
{/* ===================================================================== */}
{/* SUB-TAB 5: STAFF PRODUCTIVITY & SOP CHECKLISTS (Preserved)            */}
{/* ===================================================================== */}
    </>
  );
};
