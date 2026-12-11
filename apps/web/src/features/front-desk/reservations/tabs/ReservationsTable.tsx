import React from 'react';
import { extractEventVenueLabel, formatShortHumanDate } from '../../reservationHelpers';
import type { ScreenModel } from '../types';

export default function ReservationsTable({ model }: { model: ScreenModel }) {
  const {
    viewMode, paginatedReservations, setViewingReservationItem, renderStatusPill,
    renderActionDropdownMenu,
  } = model;

  return (
    <>
      {viewMode === 'table' && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#1E1610] text-[#FBF4E0] uppercase text-[10.5px] tracking-wider font-extrabold">
                  <th className="py-3.5 px-3">Booking ID</th>
                  <th className="py-3.5 px-3">Guest &amp; Contact</th>
                  <th className="py-3.5 px-3">Rooms &amp; Category</th>
                  <th className="py-3.5 px-3">Check-In → Check-Out</th>
                  <th className="py-3.5 px-3">Source / Type</th>
                  <th className="py-3.5 px-3">Booked On</th>
                  <th className="py-3.5 px-3 text-right">Total</th>
                  <th className="py-3.5 px-3 text-right">Received</th>
                  <th className="py-3.5 px-3 text-right">Pending</th>
                  <th className="py-3.5 px-3 text-center">Status</th>
                  <th className="py-3.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedReservations.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-10 text-center text-slate-400">
                      No reservations found matching the current filters.
                    </td>
                  </tr>
                ) : (
                  paginatedReservations.map(item => {
                    const bk = item.booking;
                    const eventVenueLabel = extractEventVenueLabel(bk);
                    return (
                      <tr
                        key={bk.id}
                        onClick={() => setViewingReservationItem(item)}
                        className="hover:bg-[#FFFDF7] transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                          {bk.id}
                          <div
                            className={`text-[10px] font-sans font-bold ${
                              item.primarySegment === 'Event / Banquet' ? 'text-purple-700' : 'text-[color:var(--ds-accent-dark,#8B691E)]'
                            }`}
                          >
                            {item.primarySegment}
                          </div>
                          {eventVenueLabel && (
                            <div className="text-[10px] font-sans text-purple-800 truncate max-w-[150px]" title={eventVenueLabel}>
                              {eventVenueLabel}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{bk.guestName}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {bk.mobile || '-'} • {item.paxLabel}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{item.displayRoomsLabel}</div>
                          <div className="text-[10px] uppercase font-bold text-slate-500">{item.categoryLabel}</div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {formatShortHumanDate(bk.checkInDate)} → {bk.checkOutDate ? formatShortHumanDate(bk.checkOutDate) : 'Open'}
                          </div>
                          <div className="text-[10.5px] text-sky-700 font-semibold">
                            {item.nightsCount} {item.nightsCount === 1 ? 'night' : 'nights'} ({item.durationHoursLabel})
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-bold text-slate-800">{bk.bookingSource}</span>
                          {(bk.companyName || bk.travelAgentName) && (
                            <div className="text-[10px] text-[color:var(--ds-accent-dark,#8B691E)] truncate max-w-[140px]">
                              {bk.companyName || bk.travelAgentName}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                          <div>{item.bookedOnDate}</div>
                          <div className="text-[10px] text-slate-400">{item.bookedOnTime}</div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                          ₹{item.financials.totalPayable.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-700 whitespace-nowrap">
                          ₹{item.financials.receivedAmount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold whitespace-nowrap">
                          <span className={item.financials.pendingAmount > 0 ? 'text-rose-600' : 'text-slate-400'}>
                            ₹{item.financials.pendingAmount.toLocaleString('en-IN')}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          {renderStatusPill(item.canonicalStatus)}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap" onClick={e => e.stopPropagation()}>
                          {renderActionDropdownMenu(item)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
