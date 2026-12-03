import React from 'react';
import { CreditCard, Sparkles } from 'lucide-react';
import { formatCurrency, formatDate } from '../../../../shared/lib/formatters';
import { useReportsModule } from '../context';

export const GuestLifecycleTabs: React.FC = () => {
  const {
    onOpenRecordPayment,
    fromDate,
    toDate,
    currentTab,
    advanceBookings,
    expectedArrivals,
    scheduledDepartures,
    inhouseBookings,
    checkedOutBookings,
    cancelledOrNoShow,
    advanceCollections,
    pendingDuesBookings,
    pendingHousekeeping,
  } = useReportsModule();
  return (
    <>
      {/* 2. ADVANCE RESERVATIONS REPORT */}
      {currentTab === 'advance_reservations' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              1. Advance Reservations Register (Confirmed Upcoming Bookings)
            </h3>
            <span className="text-xs font-bold text-blue-700">
              {advanceBookings.length} Confirmed Advance Bookings in Range
            </span>
          </div>
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Booking #</th>
                <th className="py-3 px-4">Guest & Mobile</th>
                <th className="py-3 px-4">Allocated Rooms</th>
                <th className="py-3 px-4">Check-In → Check-Out</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Total Tariff (5% GST)</th>
                <th className="py-3 px-4">Advance Paid</th>
                <th className="py-3 px-4">Balance Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {advanceBookings.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    No confirmed advance bookings found in the selected date range ({formatDate(fromDate)} to{' '}
                    {formatDate(toDate)}).
                  </td>
                </tr>
              ) : (
                advanceBookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 px-4 font-bold">{b.bookingNo}</td>
                    <td className="py-3 px-4 font-bold">
                      {b.customerName} <div className="text-[10px] text-slate-500">+91 {b.mobile}</div>
                    </td>
                    <td className="py-3 px-4 font-extrabold">Rm {b.roomNumbers.join(', ')}</td>
                    <td className="py-3 px-4">
                      {formatDate(b.checkInDate)} → {formatDate(b.checkOutDate)} ({b.nights}N)
                    </td>
                    <td className="py-3 px-4 font-semibold text-amber-800">{b.source}</td>
                    <td className="py-3 px-4 font-bold">{formatCurrency(b.totalPayable)}</td>
                    <td className="py-3 px-4 font-bold text-emerald-700">
                      {formatCurrency(b.amountPaid)}
                    </td>
                    <td className="py-3 px-4 font-bold text-rose-600">{formatCurrency(b.dueAmount)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table></div>
        </div>
      )}

      {/* 3. ARRIVALS AND DEPARTURES REPORT */}
      {currentTab === 'arrivals_departures' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 bg-emerald-50/60 flex items-center justify-between">
              <h3 className="text-sm font-bold text-emerald-950">Expected Arrivals in Period</h3>
              <span className="px-2 py-0.5 rounded bg-emerald-200 text-emerald-900 font-bold text-[10px]">
                {expectedArrivals.length} Arrivals
              </span>
            </div>
            <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                  <th className="py-2.5 px-3">Booking</th>
                  <th className="py-2.5 px-3">Guest</th>
                  <th className="py-2.5 px-3">Room</th>
                  <th className="py-2.5 px-3">Arrival Date</th>
                  <th className="py-2.5 px-3">Advance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expectedArrivals.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No arrivals scheduled between {formatDate(fromDate)} and {formatDate(toDate)}.
                    </td>
                  </tr>
                ) : (
                  expectedArrivals.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 px-3 font-bold">{b.bookingNo}</td>
                      <td className="py-2.5 px-3 font-bold">{b.customerName}</td>
                      <td className="py-2.5 px-3 font-bold">Rm {b.roomNumbers.join(', ')}</td>
                      <td className="py-2.5 px-3">{formatDate(b.checkInDate)}</td>
                      <td className="py-2.5 px-3 text-emerald-700 font-bold">
                        {formatCurrency(b.amountPaid)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table></div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 bg-rose-50/60 flex items-center justify-between">
              <h3 className="text-sm font-bold text-rose-950">Scheduled Departures in Period</h3>
              <span className="px-2 py-0.5 rounded bg-rose-200 text-rose-900 font-bold text-[10px]">
                {scheduledDepartures.length} Departures
              </span>
            </div>
            <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                  <th className="py-2.5 px-3">Booking</th>
                  <th className="py-2.5 px-3">Guest</th>
                  <th className="py-2.5 px-3">Room</th>
                  <th className="py-2.5 px-3">Departure Date</th>
                  <th className="py-2.5 px-3">Balance Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scheduledDepartures.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No departures scheduled between {formatDate(fromDate)} and {formatDate(toDate)}.
                    </td>
                  </tr>
                ) : (
                  scheduledDepartures.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 px-3 font-bold">{b.bookingNo}</td>
                      <td className="py-2.5 px-3 font-bold">{b.customerName}</td>
                      <td className="py-2.5 px-3 font-bold">Rm {b.roomNumbers.join(', ')}</td>
                      <td className="py-2.5 px-3">{formatDate(b.checkOutDate)}</td>
                      <td className="py-2.5 px-3 text-rose-600 font-extrabold">
                        {formatCurrency(b.dueAmount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table></div>
          </div>
        </div>
      )}

      {/* 4. IN-HOUSE GUESTS REPORT */}
      {currentTab === 'inhouse_guests' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              In-House Occupied Rooms & Guest Folio Register
            </h3>
            <span className="text-xs font-bold text-emerald-700">
              {inhouseBookings.length} Active In-House Folios in Range
            </span>
          </div>
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Room #</th>
                <th className="py-3 px-4">Guest Name & Occupants</th>
                <th className="py-3 px-4">Check-In Time</th>
                <th className="py-3 px-4">Departure Date</th>
                <th className="py-3 px-4">Room + POS Charges</th>
                <th className="py-3 px-4">Paid</th>
                <th className="py-3 px-4">Running Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inhouseBookings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    No active in-house guests for the selected date range ({formatDate(fromDate)} to{' '}
                    {formatDate(toDate)}).
                  </td>
                </tr>
              ) : (
                inhouseBookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 px-4 font-extrabold text-slate-900">
                      Room {b.roomNumbers.join(', ')}
                    </td>
                    <td className="py-3 px-4 font-bold">
                      {b.customerName} ({b.numGuests} Guests)
                      {b.isOpenStay && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[9px] font-bold">
                          Open Stay (12 PM Auto)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600">{b.checkInTime}</td>
                    <td className="py-3 px-4">{formatDate(b.checkOutDate)}</td>
                    <td className="py-3 px-4 font-bold">{formatCurrency(b.totalPayable)}</td>
                    <td className="py-3 px-4 text-emerald-700 font-bold">
                      {formatCurrency(b.amountPaid)}
                    </td>
                    <td className="py-3 px-4 font-extrabold text-rose-600">
                      {formatCurrency(b.dueAmount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table></div>
        </div>
      )}

      {/* 5. NO-SHOWS AND CANCELLATIONS REPORT */}
      {currentTab === 'noshows_cancellations' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              No-Shows, Cancellations & Authorized Refund Audit Report
            </h3>
            <span className="text-xs font-bold text-rose-600">
              {cancelledOrNoShow.length} Cancelled / No-Show Records in Range
            </span>
          </div>
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Booking #</th>
                <th className="py-3 px-4">Guest Name</th>
                <th className="py-3 px-4">Stay Dates</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Advance Collected</th>
                <th className="py-3 px-4">Refund Issued</th>
                <th className="py-3 px-4">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cancelledOrNoShow.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Zero cancellations or no-shows in the selected period ({formatDate(fromDate)} to{' '}
                    {formatDate(toDate)}).
                  </td>
                </tr>
              ) : (
                cancelledOrNoShow.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 px-4 font-bold">{b.bookingNo}</td>
                    <td className="py-3 px-4 font-bold">{b.customerName}</td>
                    <td className="py-3 px-4">
                      {formatDate(b.checkInDate)} → {formatDate(b.checkOutDate)}
                    </td>
                    <td className="py-3 px-4">{b.source}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">
                        {b.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold">{formatCurrency(b.amountPaid)}</td>
                    <td className="py-3 px-4 font-bold text-amber-700">
                      {formatCurrency(b.refundAmount || 0)}
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {b.cancellationReason || 'Guest travel plan changed'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table></div>
        </div>
      )}

      {/* 6. ADVANCE COLLECTIONS REPORT */}
      {currentTab === 'advance_collections' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Advance Booking Deposits & Pre-Check-In Collection Ledger
            </h3>
            <span className="text-xs font-bold text-emerald-700">
              Total Deposits in Range:{' '}
              {formatCurrency(advanceCollections.reduce((s, b) => s + b.amountPaid, 0))}
            </span>
          </div>
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Booking #</th>
                <th className="py-3 px-4">Guest Name</th>
                <th className="py-3 px-4">Booking Date</th>
                <th className="py-3 px-4">Total Booking Value</th>
                <th className="py-3 px-4">Advance Deposit Paid</th>
                <th className="py-3 px-4">Carried Forward to Checkout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {advanceCollections.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No advance deposits collected between {formatDate(fromDate)} and {formatDate(toDate)}.
                  </td>
                </tr>
              ) : (
                advanceCollections.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 px-4 font-bold">{b.bookingNo}</td>
                    <td className="py-3 px-4 font-bold">{b.customerName}</td>
                    <td className="py-3 px-4">{b.bookedOn || b.checkInDate}</td>
                    <td className="py-3 px-4 font-bold">{formatCurrency(b.totalPayable)}</td>
                    <td className="py-3 px-4 font-extrabold text-emerald-700">
                      {formatCurrency(b.amountPaid)}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                        ✓ Linked to Folio #{b.billId}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table></div>
        </div>
      )}

      {/* 7. OUTSTANDING PAYMENTS / PENDING DUES REPORT */}
      {currentTab === 'pending_dues' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 font-bold text-sm text-rose-700 flex items-center justify-between">
            <span>Outstanding Payments & Unsettled Guest Folios in Period</span>
            <span>
              Total Pending Recovery:{' '}
              {formatCurrency(pendingDuesBookings.reduce((s, b) => s + b.dueAmount, 0))}
            </span>
          </div>
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Booking #</th>
                <th className="py-3 px-4">Guest Name</th>
                <th className="py-3 px-4">Room #</th>
                <th className="py-3 px-4">Total Payable</th>
                <th className="py-3 px-4">Paid So Far</th>
                <th className="py-3 px-4">Balance Due</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pendingDuesBookings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Zero outstanding payment balances found for bookings in the period ({formatDate(fromDate)} to{' '}
                    {formatDate(toDate)}).
                  </td>
                </tr>
              ) : (
                pendingDuesBookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 px-4 font-bold">{b.bookingNo}</td>
                    <td className="py-3 px-4 font-bold">{b.customerName}</td>
                    <td className="py-3 px-4 font-bold">Room {b.roomNumbers.join(', ')}</td>
                    <td className="py-3 px-4">{formatCurrency(b.totalPayable)}</td>
                    <td className="py-3 px-4 text-emerald-700 font-semibold">
                      {formatCurrency(b.amountPaid)}
                    </td>
                    <td className="py-3 px-4 font-extrabold text-rose-600">
                      {formatCurrency(b.dueAmount)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenRecordPayment(b)}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CreditCard className="w-3 h-3" />
                        Settle Now
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table></div>
        </div>
      )}

      {/* 8. DAILY CHECKOUTS REPORT */}
      {currentTab === 'daily_checkouts' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Completed Daily Checkouts & Final Bill Clearance Register
            </h3>
            <span className="text-xs font-bold text-slate-600">
              {checkedOutBookings.length} Completed Checkouts in Range
            </span>
          </div>
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Invoice / Bill ID</th>
                <th className="py-3 px-4">Guest Name</th>
                <th className="py-3 px-4">Rooms Vacated</th>
                <th className="py-3 px-4">Check-Out Timestamp</th>
                <th className="py-3 px-4">Final Bill (Incl. 5% GST)</th>
                <th className="py-3 px-4">Total Paid</th>
                <th className="py-3 px-4">Post-Checkout Room Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {checkedOutBookings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No guest checkouts recorded between {formatDate(fromDate)} and {formatDate(toDate)}.
                  </td>
                </tr>
              ) : (
                checkedOutBookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 px-4 font-mono font-bold">INV-{b.billId}</td>
                    <td className="py-3 px-4 font-bold">{b.customerName}</td>
                    <td className="py-3 px-4 font-bold">Rm {b.roomNumbers.join(', ')}</td>
                    <td className="py-3 px-4 text-slate-600">{b.checkOutTime}</td>
                    <td className="py-3 px-4 font-bold">{formatCurrency(b.totalPayable)}</td>
                    <td className="py-3 px-4 font-extrabold text-emerald-700">
                      {formatCurrency(b.amountPaid)}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                        Dirty → Housekeeping Queued
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table></div>
        </div>
      )}

      {/* 9. HOUSEKEEPING PENDING REPORT */}
      {currentTab === 'housekeeping_pending' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Pending Housekeeping & Post-Checkout Turnaround Report
            </h3>
            <span className="text-xs font-bold text-amber-700">
              {pendingHousekeeping.length} Rooms Awaiting Cleaning / Inspection
            </span>
          </div>
          <div className="overflow-x-auto w-full"><table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                <th className="py-3 px-4">Task #</th>
                <th className="py-3 px-4">Room & Category</th>
                <th className="py-3 px-4">Task Type</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-4">Assigned Staff</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pendingHousekeeping.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    All housekeeping tasks completed! No pending room cleanings.
                  </td>
                </tr>
              ) : (
                pendingHousekeeping.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 px-4 font-bold">{t.id}</td>
                    <td className="py-3 px-4 font-extrabold">
                      {t.roomName} <span className="text-slate-400">({t.category})</span>
                    </td>
                    <td className="py-3 px-4 font-semibold">{t.taskType}</td>
                    <td className="py-3 px-4 text-slate-600">{t.description}</td>
                    <td className="py-3 px-4 font-bold">{t.assignedTo}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table></div>
        </div>
      )}

    </>
  );
};
