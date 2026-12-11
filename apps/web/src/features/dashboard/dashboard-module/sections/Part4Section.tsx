import React from 'react';
import { BedDouble, LogIn, LogOut, ArrowRight, ArrowLeftRight, PlusCircle, UserPlus, Receipt, X } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { useDashboardModule } from '../context';

export const Part4Section: React.FC = () => {
  const {
    onSelectBooking,
    onOpenCheckIn,
    onQuickCheckOut,
    onNavigate,
    assignModalOpen,
    setAssignModalOpen,
    selectedUnassignedBookingId,
    setSelectedUnassignedBookingId,
    selectedAssignRoomNo,
    setSelectedAssignRoomNo,
    roomMoveModalOpen,
    setRoomMoveModalOpen,
    selectedMoveBookingId,
    setSelectedMoveBookingId,
    selectedMoveTargetRoomNo,
    setSelectedMoveTargetRoomNo,
    keepOriginalRate,
    setKeepOriginalRate,
    metrics,
    unallocatedBookings,
    movableBookings,
    cleanAvailableRooms,
    triggerOpenNewReservation,
    handleAssignRoomSubmit,
    handleRoomMoveSubmit,
  } = useDashboardModule();
  return (
    <>
<div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
        {/* TODAY'S ARRIVALS */}
        <div className="bg-white rounded-2xl border border-[#E8DEC8] p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <LogIn className="w-4 h-4 text-blue-600" />
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[color:var(--ds-primary,#17120F)]">
                  Today&apos;s Arrivals
                </h2>
              </div>
              {metrics.todaysArrivals.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF6EE] text-[#6E5011] border border-[#E2D6BE]">
                  {metrics.todaysArrivals.length} Scheduled
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-500">
                    <th className="py-2.5 pr-3">Guest Name</th>
                    <th className="py-2.5 px-2">ETA</th>
                    <th className="py-2.5 px-2">Room</th>
                    <th className="py-2.5 px-2">Type</th>
                    <th className="py-2.5 pl-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {metrics.todaysArrivals.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                        No arrivals scheduled for today
                      </td>
                    </tr>
                  ) : (
                    metrics.todaysArrivals.slice(0, 6).map((row) => (
                      <tr
                        key={row.id}
                        onClick={() => {
                          if (row.hubBooking) {
                            if (!row.hubBooking.isCheckedIn) {
                              onOpenCheckIn(row.hubBooking);
                            } else {
                              onSelectBooking(row.hubBooking);
                            }
                          }
                        }}
                        className="hover:bg-[#FAF7F0] transition cursor-pointer"
                      >
                        <td className="py-2.5 pr-3 font-bold text-[color:var(--ds-primary,#17120F)]">
                          <div className="truncate max-w-[160px]">{row.guestName}</div>
                        </td>
                        <td className="py-2.5 px-2 text-slate-600 whitespace-nowrap">{row.eta}</td>
                        <td className="py-2.5 px-2 font-semibold text-slate-800 whitespace-nowrap">
                          {row.roomLabel}
                        </td>
                        <td className="py-2.5 px-2 text-slate-600 truncate max-w-[120px]">
                          {row.roomType}
                        </td>
                        <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              row.status === 'Checked In'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : row.status === 'Checked Out'
                                ? 'bg-slate-100 text-slate-600 border-slate-200'
                                : row.status === 'VIP'
                                ? 'bg-purple-50 text-purple-700 border-purple-200'
                                : row.status === 'Pending'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-blue-50 text-blue-700 border-blue-200'
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-3 mt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onNavigate('reports', 'arrivals_departures')}
              className="text-xs font-bold text-[color:var(--ds-primary,#17120F)] hover:text-[color:var(--ds-accent-dark,#B08326)] inline-flex items-center gap-1 transition cursor-pointer"
            >
              <span>View all arrivals</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* TODAY'S DEPARTURES */}
        <div className="bg-white rounded-2xl border border-[#E8DEC8] p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <LogOut className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" />
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[color:var(--ds-primary,#17120F)]">
                  Today&apos;s Departures
                </h2>
              </div>
              {metrics.todaysDepartures.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF6EE] text-[#6E5011] border border-[#E2D6BE]">
                  {metrics.todaysDepartures.length} Due Out
                </span>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-500">
                    <th className="py-2.5 pr-3">Guest Name</th>
                    <th className="py-2.5 px-2">Room</th>
                    <th className="py-2.5 px-2">Checkout Time</th>
                    <th className="py-2.5 px-2">Status</th>
                    <th className="py-2.5 pl-2 text-right">Bill Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {metrics.todaysDepartures.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-xs text-slate-400">
                        No departures scheduled for today
                      </td>
                    </tr>
                  ) : (
                    metrics.todaysDepartures.slice(0, 6).map((row) => (
                      <tr
                        key={row.id}
                        onClick={() => {
                          if (row.hubBooking) {
                            if (row.hubBooking.isCheckedIn && !row.hubBooking.isCheckedOut) {
                              onQuickCheckOut(row.hubBooking);
                            } else {
                              onSelectBooking(row.hubBooking);
                            }
                          }
                        }}
                        className="hover:bg-[#FAF7F0] transition cursor-pointer"
                      >
                        <td className="py-2.5 pr-3 font-bold text-[color:var(--ds-primary,#17120F)]">
                          <div className="truncate max-w-[160px]">{row.guestName}</div>
                        </td>
                        <td className="py-2.5 px-2 font-semibold text-slate-800 whitespace-nowrap">
                          {row.roomLabel}
                        </td>
                        <td className="py-2.5 px-2 text-slate-600 whitespace-nowrap">
                          {row.checkoutTime}
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              row.status === 'Checked Out'
                                ? 'bg-slate-100 text-slate-700 border-slate-200'
                                : row.status === 'Late'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-blue-50 text-blue-700 border-blue-200'
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              row.billStatus === 'Paid'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}
                          >
                            {row.billStatus}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="pt-3 mt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onNavigate('frontDesk', 'checkout')}
              className="text-xs font-bold text-[color:var(--ds-primary,#17120F)] hover:text-[color:var(--ds-accent-dark,#B08326)] inline-flex items-center gap-1 transition cursor-pointer"
            >
              <span>View all departures</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
{/* ==================================================================== */}
{/* ROW 4: BOTTOM QUICK ACTIONS                                          */}
{/* ==================================================================== */}
<div className="bg-white rounded-2xl border border-[#E8DEC8] p-4 shadow-2xs">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#7A6A53] mb-3">
          Quick Actions
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 sm:gap-3">
          {/* 1. New Reservation */}
          <button
            type="button"
            onClick={triggerOpenNewReservation}
            className="p-3 rounded-xl border border-[#E8DEC8] bg-[#FDFBF7] hover:bg-[#FAF3E3] hover:border-[color:var(--ds-accent,#C49A3A)] transition flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/70 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
              <PlusCircle className="w-4 h-4" />
            </span>
            <span className="text-xs font-bold text-[color:var(--ds-primary,#17120F)] leading-snug">New Reservation</span>
          </button>

          {/* 2. Walk-in Check In */}
          <button
            type="button"
            onClick={() => onNavigate('frontDesk', 'checkin')}
            className="p-3 rounded-xl border border-[#E8DEC8] bg-[#FDFBF7] hover:bg-[#FAF3E3] hover:border-[color:var(--ds-accent,#C49A3A)] transition flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <span className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 border border-blue-200/70 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
              <UserPlus className="w-4 h-4" />
            </span>
            <span className="text-xs font-bold text-[color:var(--ds-primary,#17120F)] leading-snug">Walk-in Check In</span>
          </button>

          {/* 3. Check Out */}
          <button
            type="button"
            onClick={() => onNavigate('frontDesk', 'checkout')}
            className="p-3 rounded-xl border border-[#E8DEC8] bg-[#FDFBF7] hover:bg-[#FAF3E3] hover:border-[color:var(--ds-accent,#C49A3A)] transition flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <span className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 border border-purple-200/70 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
              <LogOut className="w-4 h-4" />
            </span>
            <span className="text-xs font-bold text-[color:var(--ds-primary,#17120F)] leading-snug">Check Out</span>
          </button>

          {/* 4. Assign Room */}
          <button
            type="button"
            onClick={() => {
              if (unallocatedBookings.length > 0 && cleanAvailableRooms.length > 0) {
                setSelectedUnassignedBookingId(unallocatedBookings[0].id);
                setSelectedAssignRoomNo(cleanAvailableRooms[0].number);
                setAssignModalOpen(true);
              } else {
                onNavigate('calendar');
              }
            }}
            className="p-3 rounded-xl border border-[#E8DEC8] bg-[#FDFBF7] hover:bg-[#FAF3E3] hover:border-[color:var(--ds-accent,#C49A3A)] transition flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <span className="w-8 h-8 rounded-xl bg-teal-50 text-teal-600 border border-teal-200/70 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
              <BedDouble className="w-4 h-4" />
            </span>
            <span className="text-xs font-bold text-[color:var(--ds-primary,#17120F)] leading-snug">Assign Room</span>
          </button>

          {/* 5. Room Move */}
          <button
            type="button"
            onClick={() => {
              if (movableBookings.length > 0 && cleanAvailableRooms.length > 0) {
                setSelectedMoveBookingId(movableBookings[0].id);
                setSelectedMoveTargetRoomNo(cleanAvailableRooms[0].number);
                setKeepOriginalRate(true);
                setRoomMoveModalOpen(true);
              } else {
                onNavigate('calendar');
              }
            }}
            className="p-3 rounded-xl border border-[#E8DEC8] bg-[#FDFBF7] hover:bg-[#FAF3E3] hover:border-[color:var(--ds-accent,#C49A3A)] transition flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 border border-amber-200/70 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
              <ArrowLeftRight className="w-4 h-4" />
            </span>
            <span className="text-xs font-bold text-[color:var(--ds-primary,#17120F)] leading-snug">Room Move</span>
          </button>

          {/* 6. POS Billing */}
          <button
            type="button"
            onClick={() => onNavigate('pos', 'terminal')}
            className="p-3 rounded-xl border border-[#E8DEC8] bg-[#FDFBF7] hover:bg-[#FAF3E3] hover:border-[color:var(--ds-accent,#C49A3A)] transition flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 border border-rose-200/70 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
              <Receipt className="w-4 h-4" />
            </span>
            <span className="text-xs font-bold text-[color:var(--ds-primary,#17120F)] leading-snug">POS Billing</span>
          </button>
        </div>
      </div>
{/* ==================================================================== */}
{/* ASSIGN ROOM MODAL                                                    */}
{/* ==================================================================== */}
{assignModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8DEC8] shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-[color:var(--ds-primary,#17120F)] text-[#FBF4E0] flex items-center justify-between">
              <h3 className="text-sm font-serif font-bold">Assign Room to Reservation</h3>
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="text-[#A89376] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Unallocated Reservation
                </label>
                <select
                  value={selectedUnassignedBookingId}
                  onChange={(e) => setSelectedUnassignedBookingId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  {unallocatedBookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.customerName} ({b.bookingNo}) • {b.checkInDate} → {b.checkOutDate}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Select Clean Available Room
                </label>
                <select
                  value={selectedAssignRoomNo}
                  onChange={(e) => setSelectedAssignRoomNo(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  {cleanAvailableRooms.map((r) => (
                    <option key={r.id} value={r.number}>
                      Room {r.number} — {r.category} ({formatCurrency(r.rate)}/night)
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAssignRoomSubmit}
                  className="px-4 py-2 rounded-xl bg-[color:var(--ds-primary,#17120F)] text-[#F5D88A] font-bold"
                >
                  Confirm Room Assignment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
{/* ==================================================================== */}
{/* ROOM MOVE MODAL                                                      */}
{/* ==================================================================== */}
{roomMoveModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E8DEC8] shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 bg-[color:var(--ds-primary,#17120F)] text-[#FBF4E0] flex items-center justify-between">
              <h3 className="text-sm font-serif font-bold">Room Move (Transfer Guest Room)</h3>
              <button
                type="button"
                onClick={() => setRoomMoveModalOpen(false)}
                className="text-[#A89376] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Select Active / Confirmed Guest Stay
                </label>
                <select
                  value={selectedMoveBookingId}
                  onChange={(e) => setSelectedMoveBookingId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  {movableBookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.customerName} — Currently Room {b.roomNumbers.join(', ')} ({b.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Move To Clean Room</label>
                <select
                  value={selectedMoveTargetRoomNo}
                  onChange={(e) => setSelectedMoveTargetRoomNo(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold"
                >
                  {cleanAvailableRooms.map((r) => (
                    <option key={r.id} value={r.number}>
                      Room {r.number} — {r.category} ({formatCurrency(r.rate)}/night)
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-slate-700 font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={keepOriginalRate}
                  onChange={(e) => setKeepOriginalRate(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Keep guest&apos;s locked booking tariff (complimentary move)</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRoomMoveModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRoomMoveSubmit}
                  className="px-4 py-2 rounded-xl bg-[color:var(--ds-primary,#17120F)] text-[#F5D88A] font-bold"
                >
                  Move Guest Room
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
