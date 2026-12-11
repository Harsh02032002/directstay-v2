import React from 'react';
import { UserCheck, Search } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function LegacyAdvanceReservation({ model }: { model: ScreenModel }) {
  const {
    effectiveMode, editingCheckIn, arrivalQueueFilter, todayEligibleReservations, filterArrivalDate,
    dateEligibleReservations, eligibleReservations, selectedBooking, setArrivalQueueFilter,
    setFilterArrivalDate, resSearchQuery, setResSearchQuery, bookings, handleSelectAdvanceBooking,
    setSelectedBooking, filteredEligibleReservations, roomType,
  } = model;

  return (
    <>
                {effectiveMode !== 'walkin' && !editingCheckIn && (
                  <div className="space-y-3 bg-[#FAF6EE] p-3.5 rounded-xl border border-[#D4AD50]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-mono text-[color:var(--ds-accent-dark,#8B691E)] uppercase font-bold flex items-center gap-1.5">
                        <UserCheck className="w-4 h-4 text-[color:var(--ds-accent-dark,#8B691E)]" />
                        <span>
                          {arrivalQueueFilter === 'today'
                            ? `Today's Advance Arrivals (${todayEligibleReservations.length})`
                            : arrivalQueueFilter === 'date'
                            ? `Advance Arrivals for ${filterArrivalDate} (${dateEligibleReservations.length})`
                            : `All Advance Bookings (${eligibleReservations.length})`}
                        </span>
                      </label>
                      <div className="flex flex-wrap items-center gap-2">
                        {selectedBooking && (
                          <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                            ✓ Loaded: {selectedBooking.guestName} ({selectedBooking.id})
                          </span>
                        )}
                        <div className="inline-flex items-center gap-1 rounded-lg border border-[color:var(--ds-accent,#C49A3A)]/50 bg-white p-1 text-[10px] font-mono">
                          <button
                            type="button"
                            onClick={() => setArrivalQueueFilter('all')}
                            className={`px-2.5 py-1 rounded font-bold cursor-pointer transition-all ${
                              arrivalQueueFilter === 'all'
                                ? 'bg-[color:var(--ds-accent-dark,#8B691E)] text-white shadow-2xs'
                                : 'text-slate-700 hover:bg-amber-50'
                            }`}
                          >
                            All ({eligibleReservations.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setArrivalQueueFilter('today')}
                            className={`px-2.5 py-1 rounded font-bold cursor-pointer transition-all ${
                              arrivalQueueFilter === 'today'
                                ? 'bg-[color:var(--ds-accent-dark,#8B691E)] text-white shadow-2xs'
                                : 'text-slate-700 hover:bg-amber-50'
                            }`}
                          >
                            Today ({todayEligibleReservations.length})
                          </button>
                          <div className={`flex items-center gap-1 px-2 py-0.5 rounded border transition-all ${
                            arrivalQueueFilter === 'date'
                              ? 'border-[color:var(--ds-accent-dark,#8B691E)] bg-amber-50 text-[color:var(--ds-accent-dark,#8B691E)] font-bold'
                              : 'border-slate-200 text-slate-700 hover:border-amber-300'
                          }`}>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Date:</span>
                            <input
                              type="date"
                              value={filterArrivalDate}
                              onChange={(e) => {
                                setFilterArrivalDate(e.target.value);
                                setArrivalQueueFilter('date');
                              }}
                              className="bg-transparent border-none text-[11px] font-mono font-bold text-slate-900 focus:outline-none cursor-pointer"
                            />
                            {arrivalQueueFilter === 'date' && (
                              <span className="ml-0.5 text-[9px] bg-[color:var(--ds-accent-dark,#8B691E)] text-white px-1.5 py-0.5 rounded-full font-mono font-extrabold">
                                {dateEligibleReservations.length}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={resSearchQuery}
                          onChange={(e) => setResSearchQuery(e.target.value)}
                          placeholder="Filter by Booking ID, Name or Mobile..."
                          className="w-full pl-8 pr-3 py-2 border border-luxury-brown-200 rounded-lg text-xs bg-white text-luxury-brown-950 font-mono focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <select
                          value={selectedBooking?.id || ''}
                          onChange={(e) => {
                            const found = bookings.find((b) => b.id === e.target.value);
                            if (found) {
                              handleSelectAdvanceBooking(found);
                            } else {
                              setSelectedBooking(null);
                            }
                          }}
                          className="w-full px-3 py-2 border border-luxury-brown-300 rounded-lg text-sm bg-white text-luxury-brown-950 font-bold focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                        >
                          <option value="">
                            {filteredEligibleReservations.length === 0
                              ? arrivalQueueFilter === 'today'
                                ? "-- No Advance Bookings Arriving Today (Select Date or click 'All' to view others) --"
                                : arrivalQueueFilter === 'date'
                                ? `-- No Advance Bookings Arriving on ${filterArrivalDate} (Click 'All' or change Date) --`
                                : '-- No Matching Pending Advance Bookings Found --'
                              : '-- Choose Advance Booked Guest to Auto-fill Check-In Form --'}
                          </option>
                          {filteredEligibleReservations.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.id} — {b.guestName} • Rm {b.roomNumber || 'TBD'}{(b.bookedRooms || []).length > 1 ? ` [${(b.bookedRooms || []).length} Rooms]` : ''} ({b.checkInDate} to {b.checkOutDate || 'Open'}) • 📞 {b.mobile} (Adv: ₹{Number(b.advanceAmount || 0).toLocaleString('en-IN')}) [{b.status}]
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>



                    {/* Existing Reservation Details Read-Only Summary Card */}
                    {selectedBooking && (
                      <div className="bg-white border border-[color:var(--ds-accent,#C49A3A)]/50 rounded-xl p-3 space-y-2 animate-fade-in">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFE8DE] pb-1.5">
                          <span className="text-[10px] font-mono uppercase tracking-wider font-bold text-[color:var(--ds-accent-dark,#8B691E)]">
                            Existing Advance Reservation Details (Auto-Loaded — No Duplicate Booking Created)
                          </span>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                            Status: {selectedBooking.status || 'Confirmed'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 text-xs">
                          <div>
                            <span className="text-[9px] font-mono uppercase text-slate-500 block">Booking ID</span>
                            <span className="font-mono font-bold text-[color:var(--ds-primary,#17120F)]">{selectedBooking.id}</span>
                          </div>
                          <div>
                            <span className="text-[9px] font-mono uppercase text-slate-500 block">Booking Date</span>
                            <span className="font-mono font-semibold text-[color:var(--ds-primary,#17120F)]">{selectedBooking.bookingDate || selectedBooking.checkInDate || '—'}</span>
                          </div>
                          <div>
                            <span className="text-[9px] font-mono uppercase text-slate-500 block">Booking Source</span>
                            <span className="font-semibold text-[color:var(--ds-primary,#17120F)]">{selectedBooking.bookingSource || 'Direct'}</span>
                          </div>
                          <div>
                            <span className="text-[9px] font-mono uppercase text-slate-500 block">Guest Name</span>
                            <span className="font-bold text-[color:var(--ds-primary,#17120F)]">{selectedBooking.guestName}</span>
                          </div>
                          <div>
                            <span className="text-[9px] font-mono uppercase text-slate-500 block">Mobile Number</span>
                            <span className="font-mono font-semibold text-[color:var(--ds-primary,#17120F)]">{selectedBooking.mobile}</span>
                          </div>
                          <div>
                            <span className="text-[9px] font-mono uppercase text-slate-500 block">Advance Already Paid</span>
                            <span className="font-mono font-bold text-emerald-700">₹{Number(selectedBooking.advanceAmount || 0).toLocaleString('en-IN')}</span>
                          </div>
                          <div>
                            <span className="text-[9px] font-mono uppercase text-slate-500 block">Arrival Date</span>
                            <span className="font-mono font-semibold text-[color:var(--ds-primary,#17120F)]">{selectedBooking.checkInDate}</span>
                          </div>
                          <div>
                            <span className="text-[9px] font-mono uppercase text-slate-500 block">Departure Date</span>
                            <span className="font-mono font-semibold text-[color:var(--ds-primary,#17120F)]">{selectedBooking.checkOutDate || 'Open Stay'}</span>
                          </div>
                          <div>
                            <span className="text-[9px] font-mono uppercase text-slate-500 block">Room Type</span>
                            <span className="font-semibold text-[color:var(--ds-primary,#17120F)]">{selectedBooking.roomType || roomType || 'Standard'}</span>
                          </div>
                          <div>
                            <span className="text-[9px] font-mono uppercase text-slate-500 block">No. of Rooms</span>
                            <span className="font-mono font-bold text-[color:var(--ds-primary,#17120F)]">
                              {(selectedBooking.bookedRooms && selectedBooking.bookedRooms.length > 0)
                                ? selectedBooking.bookedRooms.length
                                : 1} Room(s)
                            </span>
                          </div>
                          <div className="col-span-2">
                            <span className="text-[9px] font-mono uppercase text-slate-500 block">Assigned Room(s)</span>
                            <span className="font-mono font-bold text-[color:var(--ds-accent-dark,#8B691E)]">
                              {(selectedBooking.bookedRooms && selectedBooking.bookedRooms.length > 1)
                                ? selectedBooking.bookedRooms.map(br => `Rm ${br.roomNumber}`).join(', ')
                                : (selectedBooking.roomNumber ? `Rm ${selectedBooking.roomNumber}` : 'Select Available Room Below')}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
    </>
  );
}
