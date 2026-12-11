import React from 'react';
import { BedDouble } from 'lucide-react';
import { extractEventVenueLabel, formatDisplayTime12h, formatShortHumanDate } from '../../reservationHelpers';
import type { ScreenModel } from '../types';

export default function ReservationsGrid({ model }: { model: ScreenModel }) {
  const {
    viewMode, paginatedReservations, setViewingReservationItem, renderStatusPill,
    renderActionDropdownMenu,
  } = model;

  return (
    <>
      {viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {paginatedReservations.length === 0 ? (
            <div className="col-span-full bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
              No reservations match your active filters.
            </div>
          ) : (
            paginatedReservations.map(item => {
              const bk = item.booking;
              return (
                <div
                  key={bk.id}
                  onClick={() => setViewingReservationItem(item)}
                  className="bg-white hover:bg-[#FFFDF9] border border-slate-200 hover:border-[color:var(--ds-accent,#C49A3A)]/60 rounded-2xl p-4 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between gap-3.5 cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-base text-slate-900 truncate">{bk.guestName}</div>
                        <div className="text-xs font-mono text-slate-500">
                          (+91) {bk.mobile || '-'} • {item.paxLabel}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
                        {renderStatusPill(item.canonicalStatus)}
                        {renderActionDropdownMenu(item)}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 bg-[#FFFDF7] border border-[color:var(--ds-accent,#C49A3A)]/30 rounded-xl px-3 py-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <BedDouble className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-luxury-brown-950 truncate">
                            {item.displayRoomsLabel}
                          </div>
                          <div className="text-[10px] uppercase font-bold text-slate-500 truncate">
                            {item.categoryLabel}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[10.5px] font-bold px-2 py-0.5 rounded shrink-0 ${
                          item.primarySegment === 'Event / Banquet'
                            ? 'bg-purple-700 text-white'
                            : 'bg-[#1E1610] text-[#F3D078]'
                        }`}
                      >
                        {item.primarySegment}
                      </span>
                    </div>
                    {extractEventVenueLabel(bk) && (
                      <div className="text-[11px] font-semibold text-purple-800 bg-purple-50 border border-purple-200/80 rounded-lg px-2.5 py-1 truncate">
                        Venue / Event: {extractEventVenueLabel(bk)}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-emerald-50/80 border border-emerald-200/80 rounded-xl p-2.5">
                        <span className="text-[10px] font-bold uppercase text-emerald-700 block">Check-In</span>
                        <strong className="text-slate-900">{formatShortHumanDate(bk.checkInDate)}</strong>
                        <span className="text-[10px] text-emerald-700 block">
                          {formatDisplayTime12h(bk.checkInTime, '12:00 PM')}
                        </span>
                      </div>
                      <div className="bg-rose-50/80 border border-rose-200/80 rounded-xl p-2.5">
                        <span className="text-[10px] font-bold uppercase text-rose-700 block">
                          Check-Out ({item.nightsCount}N)
                        </span>
                        <strong className="text-slate-900">
                          {bk.checkOutDate ? formatShortHumanDate(bk.checkOutDate) : 'Open Stay'}
                        </strong>
                        <span className="text-[10px] text-rose-700 block">
                          {formatDisplayTime12h(bk.checkOutTime, '11:00 AM')}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 space-y-2">
                    <div className="grid grid-cols-3 gap-1.5 text-center bg-slate-50 rounded-xl p-2 font-mono">
                      <div>
                        <span className="text-[9.5px] uppercase text-slate-500 block">Total</span>
                        <strong className="text-xs text-slate-900">
                          ₹{item.financials.totalPayable.toLocaleString('en-IN')}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[9.5px] uppercase text-emerald-700 block">Received</span>
                        <strong className="text-xs text-emerald-700">
                          ₹{item.financials.receivedAmount.toLocaleString('en-IN')}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[9.5px] uppercase text-rose-700 block">Pending</span>
                        <strong className="text-xs text-rose-600">
                          ₹{item.financials.pendingAmount.toLocaleString('en-IN')}
                        </strong>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        {bk.bookingSource} • #{bk.id}
                      </span>
                      <span>Booked {item.bookedOnDate}</span>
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
