import React from 'react';
import { X } from 'lucide-react';
import { formatHumanDate } from '../utils/calendarDates';
import type { CalendarBookingModel } from '../types';

export default function NoShowBookings({ model }: { model: CalendarBookingModel }) {
  const {
    showNoShowModal, setShowNoShowModal, setNoShowTab, noShowTab, noShowBookings, overdueBookings,
    handleReinstateNoShow, openBookingActionModal, handleMarkStatus,
  } = model;

  return (
    <>
      {showNoShowModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-amber-400">
                  No-Show &amp; Overdue Arrivals Register
                </h3>
                <p className="text-[11px] text-slate-300">
                  Manage marked No-Show bookings and overdue un-checked-in reservations
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNoShowModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 pt-3 border-b border-slate-100 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setNoShowTab('noshow')}
                className={`px-3.5 py-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                  noShowTab === 'noshow'
                    ? 'border-[color:var(--ds-accent,#C49A3A)] text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                No-Show Bookings ({noShowBookings.length})
              </button>
              <button
                type="button"
                onClick={() => setNoShowTab('overdue')}
                className={`px-3.5 py-2 text-xs font-bold border-b-2 transition cursor-pointer ${
                  noShowTab === 'overdue'
                    ? 'border-[color:var(--ds-accent,#C49A3A)] text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Overdue Arrivals ({overdueBookings.length})
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 flex-1">
              {noShowTab === 'noshow' ? (
                noShowBookings.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl">
                    No reservations are marked as No-Show.
                  </div>
                ) : (
                  noShowBookings.map((b) => (
                    <div
                      key={b.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-slate-900">{b.guestName}</span>
                          <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                            No-Show
                          </span>
                          <span className="text-[11px] font-mono text-slate-400">{b.id}</span>
                        </div>
                        <div className="text-xs text-slate-600">
                          Room {b.roomNumber || 'Unallocated'} • {formatHumanDate(b.checkInDate)} → {formatHumanDate(b.checkOutDate)} • Advance ₹{b.advanceAmount || 0}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleReinstateNoShow(b)}
                          className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs cursor-pointer"
                        >
                          Reinstate Booking
                        </button>
                      </div>
                    </div>
                  ))
                )
              ) : overdueBookings.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl">
                  Zero overdue un-checked-in arrivals.
                </div>
              ) : (
                overdueBookings.map((b) => (
                  <div
                    key={b.id}
                    className="p-4 rounded-2xl border border-amber-200 bg-amber-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-900">{b.guestName}</span>
                        <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-950 text-[10px] font-bold">
                          Missed Check-In: {formatHumanDate(b.checkInDate)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-600">
                        Room {b.roomNumber || 'Unallocated'} • {b.mobile} • {b.bookingSource}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowNoShowModal(false);
                          openBookingActionModal(b, 'edit');
                        }}
                        className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs cursor-pointer"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMarkStatus(b, 'No-Show')}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer"
                      >
                        Mark No-Show
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
