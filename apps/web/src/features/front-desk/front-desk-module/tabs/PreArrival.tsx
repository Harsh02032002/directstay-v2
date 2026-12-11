import React from 'react';
import { LogIn, Edit3, Printer } from 'lucide-react';
import { formatCurrency, formatDate, getDayName } from '../../../../shared/lib/formatters';
import type { ScreenModel } from '../types';

export default function PreArrival({ model }: { model: ScreenModel }) {
  const {
    normalizedSubTab, preArrivalBookings, rooms, openBookingForEdit, onOpenCheckIn, onPrintGrc,
    onOpenRecordPayment, setCancelModalBooking, setCancelMode, setCancelRefundAmt, setCancelReason,
  } = model;

  return (
    <>
      {normalizedSubTab === 'prearrival' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-[#FAF6EE]">
            <div>
              <h3 className="text-sm font-extrabold text-[#263449]">
                Pre-Arrival Verification, Expected Arrival Time & Room Readiness Desk
              </h3>
              <p className="text-xs text-[#5A6B82]">
                Verify guest identity, check room cleaning readiness, collect advance deposits, or mark No-Show
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#F5E3B8] text-[#7A5813] border border-[#D4AD50] text-xs font-bold whitespace-nowrap shrink-0">
              {preArrivalBookings.length} Upcoming Arrivals
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                  <th className="py-3 px-3 whitespace-nowrap">Booking #</th>
                  <th className="py-3 px-3 whitespace-nowrap">Guest & Contact</th>
                  <th className="py-3 px-3 whitespace-nowrap">Arrival Date & Day</th>
                  <th className="py-3 px-2.5 whitespace-nowrap">ETA</th>
                  <th className="py-3 px-3 whitespace-nowrap">Room & Prep Status</th>
                  <th className="py-3 px-3 whitespace-nowrap">Advance Deposit</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Pre-Arrival Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {preArrivalBookings.map((b) => {
                  const assignedRmObj = rooms.find((r) => b.roomNumbers.includes(r.number));
                  const isRoomClean = !assignedRmObj || assignedRmObj.cleaningStatus === 'Clean';
                  return (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-3 px-3 font-bold whitespace-nowrap">
                        <div>#{b.bookingNo.replace(/^#/, '')}</div>
                        <div className="text-[10px] text-amber-700 font-semibold">{b.source}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-900">{b.customerName}</div>
                        <div className="text-[11px] text-slate-500">
                          +91 {b.mobile} • {b.numGuests} Guests
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-bold text-slate-900">{formatDate(b.checkInDate)}</div>
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                          {getDayName(b.checkInDate)}
                        </span>
                      </td>
                      <td className="py-3 px-2.5 font-semibold text-blue-800 whitespace-nowrap">
                        {b.expectedArrivalTime || '12:00 PM'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-extrabold text-slate-900">
                          Room {b.roomNumbers.join(', ')}
                        </div>
                        <span
                          className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                            isRoomClean
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {isRoomClean ? '✓ Room Clean & Ready' : '⚠ Cleaning Required'}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-bold text-emerald-700">
                          Paid: {formatCurrency(b.amountPaid)}
                        </div>
                        <div className="text-[10px] text-rose-600 font-semibold">
                          Pending: {formatCurrency(b.dueAmount)}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openBookingForEdit(b)}
                            className="px-2 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                            title="Edit Reservation Dates, Rooms & Guest Details"
                          >
                            <Edit3 className="w-3 h-3 shrink-0" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenCheckIn(b)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <LogIn className="w-3 h-3 shrink-0" />
                            <span>Check-In</span>
                          </button>
                          {onPrintGrc && (
                            <button
                              type="button"
                              onClick={() => onPrintGrc(b)}
                              className="px-2.5 py-1.5 rounded-lg bg-[color:var(--ds-primary,#17120F)] hover:bg-slate-800 text-[color:var(--ds-accent-light,#E0BD6B)] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                              title="Print Guest Registration Card (GRC)"
                            >
                              <Printer className="w-3 h-3 shrink-0" />
                              <span>Print GRC</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenRecordPayment(b)}
                            className="px-2 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-[11px] inline-flex items-center cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <span>+ Advance</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCancelModalBooking(b);
                              setCancelMode('Cancelled');
                              setCancelRefundAmt(b.amountPaid);
                              setCancelReason('Guest requested cancellation prior to arrival');
                            }}
                            className="px-2 py-1.5 rounded-lg border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 font-bold text-[11px] inline-flex items-center cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <span>Cancel & Refund</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCancelModalBooking(b);
                              setCancelMode('No-Show');
                              setCancelRefundAmt(0);
                              setCancelReason('Guest did not arrive before cutoff time (No-Show)');
                            }}
                            className="px-2 py-1.5 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] inline-flex items-center cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <span>No-Show</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
