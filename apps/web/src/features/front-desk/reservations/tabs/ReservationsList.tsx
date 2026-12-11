import React from 'react';
import { Plus, CalendarCheck, Clock, Users, BedDouble, ArrowRight, Moon, Phone, Calendar } from 'lucide-react';
import { extractEventVenueLabel, formatDisplayTime12h, formatShortHumanDate } from '../../reservationHelpers';
import type { ScreenModel } from '../types';

export default function ReservationsList({ model }: { model: ScreenModel }) {
  const {
    viewMode, paginatedReservations, segmentFilter, handleNewBookingClick, hotelSettings,
    setViewingReservationItem, renderSourceIconBadge, renderStatusPill, renderActionDropdownMenu,
  } = model;

  return (
    <>
      {viewMode === 'list' && (
        <div className="space-y-3">
          {/* Bold Rounded Header Bar on Desktop */}
          <div className="hidden lg:grid lg:grid-cols-12 items-center bg-[#1E1610] text-[#FBF4E0] rounded-2xl px-5 py-3.5 text-[11px] font-extrabold uppercase tracking-wider shadow-sm border border-[color:var(--ds-accent,#C49A3A)]/30">
            <div className="col-span-2">Guest &amp; Contact</div>
            <div className="col-span-2">Rooms</div>
            <div className="col-span-4 text-center flex items-center justify-center gap-3">
              <span>Check-In</span>
              <ArrowRight className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
              <span>Check-Out</span>
            </div>
            <div className="col-span-1">Source</div>
            <div className="col-span-1">Booked On</div>
            <div className="col-span-1 text-center">Status</div>
            <div className="col-span-1 text-right pr-1">Actions</div>
          </div>

          {paginatedReservations.length === 0 ? (
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-12 text-center space-y-2.5 shadow-2xs">
              <CalendarCheck className="w-10 h-10 text-luxury-brown-300 mx-auto" />
              <div className="text-sm font-bold text-luxury-brown-800">
                {segmentFilter === 'Event / Banquet'
                  ? 'No Event / Banquet bookings match your active filters'
                  : 'No reservations match your active filters'}
              </div>
              <p className="text-xs text-slate-500">
                Try clearing the search query, status filter, or date range.
              </p>
              {segmentFilter === 'Event / Banquet' && (
                <button
                  type="button"
                  onClick={handleNewBookingClick}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#b0882e] text-[color:var(--ds-primary,#17120F)] text-xs font-bold shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Event Booking</span>
                </button>
              )}
            </div>
          ) : (
            paginatedReservations.map(item => {
              const bk = item.booking;
              const eventVenueLabel = extractEventVenueLabel(bk);
              const inTimeStr = formatDisplayTime12h(bk.checkInTime, hotelSettings?.checkInTime || '12:00 PM');
              const outTimeStr = formatDisplayTime12h(bk.checkOutTime, hotelSettings?.checkOutTime || '11:00 AM');
              return (
                <div
                  key={bk.id}
                  onClick={() => setViewingReservationItem(item)}
                  className="bg-white hover:bg-[#FFFDF9] border border-slate-200/90 hover:border-[color:var(--ds-accent,#C49A3A)]/60 rounded-2xl px-4 sm:px-5 py-4 shadow-2xs hover:shadow-md transition-all cursor-pointer"
                >
                  {/* Desktop Row Layout */}
                  <div className="hidden lg:grid lg:grid-cols-12 items-center gap-3">
                    {/* Col 1: Guest & Contact */}
                    <div className="col-span-2 min-w-0 space-y-1">
                      <div className="font-bold text-sm text-slate-900 truncate" title={bk.guestName}>
                        {bk.guestName}
                      </div>
                      <div className="flex items-center gap-1 text-xs text-slate-600 font-mono truncate">
                        <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{bk.mobile ? `(+91) ${bk.mobile}` : 'No Mobile'}</span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10.5px] font-bold">
                          <Users className="w-3 h-3 text-slate-500" />
                          {item.paxLabel}
                        </span>
                        {item.primarySegment !== 'Individual' && (
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                              item.primarySegment === 'Event / Banquet'
                                ? 'bg-purple-50 text-purple-800 border-purple-200'
                                : 'bg-[#FBF4E0] text-[color:var(--ds-accent-dark,#8B691E)] border-[color:var(--ds-accent,#C49A3A)]/30'
                            }`}
                          >
                            {item.primarySegment}
                          </span>
                        )}
                      </div>
                      {eventVenueLabel && (
                        <div className="text-[10.5px] font-semibold text-purple-800 truncate" title={eventVenueLabel}>
                          Venue / Event: {eventVenueLabel}
                        </div>
                      )}
                      <div className="text-[10px] font-mono text-slate-400 truncate">#{bk.id}</div>
                    </div>

                    {/* Col 2: Rooms & Multi-Room Group Info */}
                    <div className="col-span-2 min-w-0">
                      <div className="flex items-start gap-2">
                        <BedDouble className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-extrabold text-xs text-slate-900 leading-snug" title={item.roomNumbers.join(', ')}>
                            {item.displayRoomsLabel}
                          </div>
                          <div className="text-[10.5px] font-bold uppercase tracking-wide text-slate-500 truncate mt-0.5">
                            {item.categoryLabel}
                          </div>
                          {item.roomCount > 1 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {item.roomNumbers.slice(0, 4).map(rn => (
                                <span
                                  key={rn}
                                  className="px-1.5 py-0.5 text-[9.5px] font-mono font-bold rounded bg-indigo-50 text-indigo-800 border border-indigo-200"
                                >
                                  Rm {rn}
                                </span>
                              ))}
                              {item.roomNumbers.length > 4 && (
                                <span className="text-[9.5px] font-mono font-bold text-indigo-700">
                                  +{item.roomNumbers.length - 4}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Col 3: Check-In -> Duration -> Check-Out */}
                    <div className="col-span-4 flex items-center justify-center gap-2">
                      <div className="bg-emerald-50/90 border border-emerald-200/80 rounded-xl px-3 py-2 flex items-center gap-2 min-w-[126px]">
                        <Calendar className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <div>
                          <div className="text-[11.5px] font-extrabold text-slate-900 whitespace-nowrap">
                            {formatShortHumanDate(bk.checkInDate)}
                          </div>
                          <div className="text-[10px] font-semibold text-emerald-700">{inTimeStr}</div>
                        </div>
                      </div>

                      <div className="flex flex-col items-center justify-center px-1 shrink-0 text-center">
                        <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-sky-700 whitespace-nowrap">
                          <Moon className="w-2.5 h-2.5" />
                          {item.nightsCount} {item.nightsCount === 1 ? 'night' : 'nights'}
                        </span>
                        <div className="w-12 flex items-center justify-center text-slate-400 my-0.5">
                          <div className="h-[1.5px] flex-1 bg-slate-300" />
                          <ArrowRight className="w-3 h-3 -ml-1 text-slate-400" />
                        </div>
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-500 whitespace-nowrap">
                          <Clock className="w-2.5 h-2.5" />
                          {item.durationHoursLabel}
                        </span>
                      </div>

                      <div className="bg-rose-50/80 border border-rose-200/80 rounded-xl px-3 py-2 flex items-center gap-2 min-w-[126px]">
                        <Calendar className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        <div>
                          <div className="text-[11.5px] font-extrabold text-slate-900 whitespace-nowrap">
                            {bk.checkOutDate ? formatShortHumanDate(bk.checkOutDate) : 'Open Stay'}
                          </div>
                          <div className="text-[10px] font-semibold text-rose-700">{outTimeStr}</div>
                        </div>
                      </div>
                    </div>

                    {/* Col 4: Source */}
                    <div className="col-span-1 min-w-0">
                      <div className="flex items-center gap-2">
                        {renderSourceIconBadge(bk.bookingSource, item.primarySegment)}
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate" title={bk.bookingSource}>
                            {bk.bookingSource === 'Walk-in' ? 'Walkin' : bk.bookingSource}
                          </div>
                          {(bk.companyName || bk.travelAgentName) && (
                            <div className="text-[10px] text-[color:var(--ds-accent-dark,#8B691E)] font-semibold truncate">
                              {bk.companyName || bk.travelAgentName}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Col 5: Booked On + Compact Settlement Indicator */}
                    <div className="col-span-1 min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1 text-[11.5px] font-bold text-slate-800 whitespace-nowrap">
                        <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{item.bookedOnDate}</span>
                      </div>
                      <div className="flex items-center gap-1 text-[10.5px] text-slate-500 whitespace-nowrap">
                        <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{item.bookedOnTime}</span>
                      </div>
                      <div className="text-[10px] font-mono pt-0.5">
                        <span className="text-emerald-700 font-bold">₹{item.financials.receivedAmount.toLocaleString('en-IN')}</span>
                        {item.financials.pendingAmount > 0 && (
                          <span className="text-rose-600 font-bold ml-1">
                            • Due ₹{item.financials.pendingAmount.toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Col 6: Status Pill */}
                    <div className="col-span-1 text-center">
                      {renderStatusPill(item.canonicalStatus)}
                    </div>

                    {/* Col 7: Actions Menu */}
                    <div className="col-span-1 flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
                      {renderActionDropdownMenu(item)}
                    </div>
                  </div>

                  {/* Mobile / Tablet Responsive Card Layout */}
                  <div className="lg:hidden space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-slate-900">{bk.guestName}</span>
                          {renderStatusPill(item.canonicalStatus)}
                        </div>
                        <div className="text-xs font-mono text-slate-600 mt-0.5">
                          (+91) {bk.mobile || '-'} • {item.paxLabel} • <span className="text-slate-400">#{bk.id}</span>
                        </div>
                      </div>
                      <div onClick={e => e.stopPropagation()}>{renderActionDropdownMenu(item)}</div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2.5 py-1 rounded-lg bg-[#1E1610] text-[#F3D078] font-bold flex items-center gap-1.5">
                        <BedDouble className="w-3.5 h-3.5" />
                        {item.displayRoomsLabel} • {item.categoryLabel}
                      </span>
                      <span
                        className={`px-2 py-1 rounded-lg font-semibold ${
                          item.primarySegment === 'Event / Banquet'
                            ? 'bg-purple-50 text-purple-800 border border-purple-200'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {bk.bookingSource} ({item.primarySegment})
                      </span>
                      {eventVenueLabel && (
                        <span className="px-2 py-1 rounded-lg bg-purple-50/70 text-purple-900 border border-purple-200/70 font-semibold">
                          Venue: {eventVenueLabel}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2">
                        <span className="text-[10px] uppercase font-bold text-emerald-700 block">Check-In</span>
                        <strong className="text-slate-900">{formatShortHumanDate(bk.checkInDate)}</strong>
                        <span className="text-[10px] text-slate-500 block">{inTimeStr}</span>
                      </div>
                      <div className="bg-rose-50 border border-rose-200 rounded-xl p-2">
                        <span className="text-[10px] uppercase font-bold text-rose-700 block">
                          Check-Out ({item.nightsCount}N)
                        </span>
                        <strong className="text-slate-900">
                          {bk.checkOutDate ? formatShortHumanDate(bk.checkOutDate) : 'Open Stay'}
                        </strong>
                        <span className="text-[10px] text-slate-500 block">{outTimeStr}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs font-mono">
                      <span className="text-slate-500">Booked: {item.bookedOnDate}</span>
                      <div>
                        <span className="text-emerald-700 font-bold">Paid ₹{item.financials.receivedAmount.toLocaleString('en-IN')}</span>
                        <span className="mx-1.5 text-slate-300">|</span>
                        <span className={item.financials.pendingAmount > 0 ? 'text-rose-600 font-bold' : 'text-slate-500'}>
                          Due ₹{item.financials.pendingAmount.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </>
  );
}
