import React from 'react';
import { Room } from '@directstay/shared/types/pms';
import { AlertTriangle, X, LogIn, LogOut, Edit3, Eye, BedDouble } from 'lucide-react';
import { extractBookingRooms, isRoomDirtyState, isRoomOutOfOrderState, formatHumanDate, addDaysStr } from '../utils/calendarDates';
import type { CalendarBookingModel } from '../types';

export default function CalendarBookingDetails({ model }: { model: CalendarBookingModel }) {
  const {
    activeBookingModal, isBookingCheckedIn, isBookingCheckedOut, hubBookings, rooms,
    setActiveBookingModal, setBookingModalMode, bookingModalMode, canAuthoriseRoomOverride,
    checkInOverrideConfirmed, setCheckInOverrideConfirmed, currentRole, checkInOverrideReason,
    setCheckInOverrideReason, onSelectHubBooking, handleCheckInFromModal, onOpenCheckInHub,
    handleMarkStatus, handleCheckOutFromModal, handleSaveBookingEdit, editGuestName, setEditGuestName,
    editGuestMobile, setEditGuestMobile, editCheckInDate, setEditCheckInDate, editCheckOutDate,
    setEditCheckOutDate, editRoomNumber, setEditRoomNumber, findOverlappingBooking, editRoomAmount,
    setEditRoomAmount, editAdvanceAmount, setEditAdvanceAmount, editNotes, setEditNotes,
  } = model;

  return (
    <>
      {activeBookingModal && (() => {
        const assignedRooms = extractBookingRooms(activeBookingModal);
        const checkedIn = isBookingCheckedIn(activeBookingModal);
        const checkedOut = isBookingCheckedOut(activeBookingModal);
        const matchedHub = hubBookings.find((hb) => hb.id === activeBookingModal.id);
        const unreadyAssignedRooms = assignedRooms
          .map((rn) => rooms.find((r) => r.number === rn))
          .filter((r): r is Room => Boolean(r && (isRoomDirtyState(r) || isRoomOutOfOrderState(r))));

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
              <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-amber-400">
                      {activeBookingModal.guestName}
                    </h3>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-slate-200">
                      {checkedOut ? 'Checked Out' : checkedIn ? 'In-House' : activeBookingModal.status}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Booking #{activeBookingModal.id} • Room {assignedRooms.join(', ') || 'Unallocated'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveBookingModal(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Mode Tabs */}
              <div className="px-5 pt-2.5 border-b border-slate-100 flex items-center gap-3 bg-slate-50/60">
                <button
                  type="button"
                  onClick={() => setBookingModalMode('details')}
                  className={`pb-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                    bookingModalMode === 'details'
                      ? 'border-[color:var(--ds-accent,#C49A3A)] text-slate-900'
                      : 'border-transparent text-slate-500'
                  }`}
                >
                  Stay Summary &amp; Actions
                </button>
                {!checkedOut && (
                  <button
                    type="button"
                    onClick={() => setBookingModalMode('edit')}
                    className={`pb-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                      bookingModalMode === 'edit'
                        ? 'border-[color:var(--ds-accent,#C49A3A)] text-slate-900'
                        : 'border-transparent text-slate-500'
                    }`}
                  >
                    Edit Dates / Room / Rate
                  </button>
                )}
              </div>

              {bookingModalMode === 'details' ? (
                <div className="p-5 overflow-y-auto space-y-4 text-xs">
                  <div className="grid grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <div>
                      <div className="text-[10px] uppercase font-bold text-slate-400">Check-In</div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {formatHumanDate(activeBookingModal.checkInDate)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-bold text-slate-400">Check-Out</div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        {formatHumanDate(activeBookingModal.checkOutDate)} ({activeBookingModal.nights || 1}N)
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-bold text-slate-400">Contact &amp; Source</div>
                      <div className="font-semibold text-slate-800 mt-0.5">
                        {activeBookingModal.mobile || '-'} • {activeBookingModal.bookingSource}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase font-bold text-slate-400">Room Tariff &amp; Advance</div>
                      <div className="font-bold text-slate-900 mt-0.5">
                        ₹{Number(activeBookingModal.bookingAmount || 0).toLocaleString('en-IN')} (Paid ₹{Number(activeBookingModal.advanceAmount || 0).toLocaleString('en-IN')})
                      </div>
                      {Number((activeBookingModal as any).extraPersonChargeApplied || 0) > 0 && (
                        <div className="text-[11px] font-bold text-purple-800 mt-0.5 font-mono">
                          + Extra Person: ₹{Number((activeBookingModal as any).extraPersonChargeApplied || 0).toLocaleString('en-IN')}
                          {(activeBookingModal as any).extraPersonCount && (activeBookingModal as any).extraPersonRate
                            ? ` (${(activeBookingModal as any).extraPersonCount}×₹${(activeBookingModal as any).extraPersonRate}×${(activeBookingModal as any).extraPersonNights || activeBookingModal.nights || 1}N)`
                            : ''}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Dirty / Out-of-Order Warning + Authorised Override for Pending Check-In */}
                  {!checkedIn && !checkedOut && unreadyAssignedRooms.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 space-y-2">
                      <div className="flex items-center gap-1.5 font-bold text-rose-900">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                        <span>
                          Housekeeping Alert:{' '}
                          {unreadyAssignedRooms
                            .map((r) => `Room ${r.number} is ${r.cleaningStatus || r.status}`)
                            .join(', ')}
                        </span>
                      </div>
                      {canAuthoriseRoomOverride ? (
                        <div className="space-y-2 pt-1">
                          <label className="flex items-center gap-2 font-semibold text-rose-900 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checkInOverrideConfirmed}
                              onChange={(e) => setCheckInOverrideConfirmed(e.target.checked)}
                              className="accent-rose-600"
                            />
                            <span>Authorised Override ({currentRole}): Permit check-in before cleaning</span>
                          </label>
                          {checkInOverrideConfirmed && (
                            <input
                              type="text"
                              value={checkInOverrideReason}
                              onChange={(e) => setCheckInOverrideReason(e.target.value)}
                              placeholder="Mandatory override reason..."
                              className="w-full px-3 py-1.5 rounded-lg border border-rose-300 bg-white text-xs"
                            />
                          )}
                        </div>
                      ) : (
                        <p className="text-[11px] text-rose-700">
                          Check-in is locked until Housekeeping marks this room Clean &amp; Ready, or a Manager/Admin authorises an override.
                        </p>
                      )}
                    </div>
                  )}

                  {/* Primary Action Buttons */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    {matchedHub && onSelectHubBooking && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveBookingModal(null);
                          onSelectHubBooking(matchedHub);
                        }}
                        className="col-span-2 py-2.5 px-3 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-4 h-4 text-amber-600" />
                        <span>View Full Folio, Payments &amp; Documents</span>
                      </button>
                    )}

                    {!checkedIn && !checkedOut && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleCheckInFromModal(false)}
                          className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <LogIn className="w-4 h-4" />
                          <span>Quick Check In</span>
                        </button>
                        {matchedHub && onOpenCheckInHub ? (
                          <button
                            type="button"
                            onClick={() => handleCheckInFromModal(true)}
                            className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <BedDouble className="w-4 h-4" />
                            <span>Full GRC Check-In</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setBookingModalMode('edit')}
                            className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                            <span>Edit Booking</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleMarkStatus(activeBookingModal, 'No-Show')}
                          className="py-2 px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold cursor-pointer"
                        >
                          Mark No-Show
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMarkStatus(activeBookingModal, 'Cancelled')}
                          className="py-2 px-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold cursor-pointer"
                        >
                          Cancel Reservation
                        </button>
                      </>
                    )}

                    {checkedIn && !checkedOut && (
                      <>
                        <button
                          type="button"
                          onClick={() => setBookingModalMode('edit')}
                          className="py-2.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-800 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                          <span>Extend / Shift Room</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleCheckOutFromModal}
                          className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>Check Out &amp; Bill</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveBookingEdit} className="p-5 overflow-y-auto space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Guest Name *</label>
                      <input
                        type="text"
                        required
                        value={editGuestName}
                        onChange={(e) => setEditGuestName(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Mobile *</label>
                      <input
                        type="text"
                        required
                        value={editGuestMobile}
                        onChange={(e) => setEditGuestMobile(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Check-In Date *</label>
                      <input
                        type="date"
                        required
                        value={editCheckInDate}
                        onChange={(e) => {
                          setEditCheckInDate(e.target.value);
                          if (editCheckOutDate <= e.target.value) {
                            setEditCheckOutDate(addDaysStr(e.target.value, 1));
                          }
                        }}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Check-Out Date *</label>
                      <input
                        type="date"
                        required
                        min={addDaysStr(editCheckInDate, 1)}
                        value={editCheckOutDate}
                        onChange={(e) => setEditCheckOutDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Assigned Room</label>
                    <select
                      value={editRoomNumber}
                      onChange={(e) => setEditRoomNumber(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                    >
                      <option value="">-- Unallocated (Assign Later) --</option>
                      {rooms.map((rm) => {
                        const overlap = findOverlappingBooking(
                          rm.number,
                          editCheckInDate,
                          editCheckOutDate,
                          activeBookingModal.id
                        );
                        return (
                          <option key={rm.number} value={rm.number} disabled={Boolean(overlap)}>
                            Room {rm.number} — {rm.category} (₹{rm.rate}/N){' '}
                            {overlap
                              ? `[Booked: ${overlap.guestName}]`
                              : isRoomDirtyState(rm)
                              ? '[Dirty]'
                              : '[Available]'}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Room Subtotal (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={editRoomAmount}
                        onChange={(e) => setEditRoomAmount(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-600 block mb-1">Advance Paid (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={editAdvanceAmount}
                        onChange={(e) => setEditAdvanceAmount(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Notes</label>
                    <input
                      type="text"
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setBookingModalMode('details')}
                      className="flex-1 py-2.5 rounded-xl border border-slate-200 font-bold cursor-pointer"
                    >
                      Back
                    </button>
                    <button
                      type="submit"
                      className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold cursor-pointer"
                    >
                      Save Reservation Changes
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        );
      })()}
    </>
  );
}
