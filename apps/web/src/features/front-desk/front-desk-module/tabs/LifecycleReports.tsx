import React from 'react';
import { formatCurrency, formatDate } from '../../../../shared/lib/formatters';
import type { ScreenModel } from '../types';

export default function LifecycleReports({ model }: { model: ScreenModel }) {
  const {
    normalizedSubTab, setLifecycleReportType, lifecycleReportType, tasks, bookings, onSelectBooking,
  } = model;

  return (
    <>
      {normalizedSubTab === 'reports' && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Front Desk Lifecycle Reports
              </h3>
              <p className="text-xs text-slate-500">
                Switch between statutory & operational reports below
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pb-2 border-b border-slate-100">
            {[
              { id: 'advance_res', label: 'Advance Reservations' },
              { id: 'arrivals_dep', label: 'Arrivals & Departures' },
              { id: 'inhouse', label: 'In-House Guests' },
              { id: 'noshow_cancel', label: 'No-Shows & Cancellations' },
              { id: 'advance_coll', label: 'Advance Collections' },
              { id: 'outstanding', label: 'Outstanding Payments' },
              { id: 'daily_co', label: 'Daily Checkouts' },
              { id: 'folios', label: 'Guest Folios' },
              { id: 'hk_pending', label: 'Housekeeping Pending' },
            ].map((rt) => (
              <button
                key={rt.id}
                type="button"
                onClick={() => setLifecycleReportType(rt.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  lifecycleReportType === rt.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {rt.label}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto w-full">
          {lifecycleReportType === 'hk_pending' ? (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                  <th className="py-3 px-4">Task #</th>
                  <th className="py-3 px-4">Room</th>
                  <th className="py-3 px-4">Task Type</th>
                  <th className="py-3 px-4">Assigned Staff</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks
                  .filter((t) => t.status !== 'Completed')
                  .map((t) => (
                    <tr key={t.id}>
                      <td className="py-3 px-4 font-bold">{t.id}</td>
                      <td className="py-3 px-4 font-extrabold">{t.roomName}</td>
                      <td className="py-3 px-4">{t.taskType}</td>
                      <td className="py-3 px-4 font-semibold">{t.assignedTo}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                          {t.status}
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-slate-50 text-[10px] uppercase text-slate-500 border-b border-slate-200">
                  <th className="py-2.5 px-2">Booking #</th>
                  <th className="py-2.5 px-2">Guest Name</th>
                  <th className="py-2.5 px-2">Room</th>
                  <th className="py-2.5 px-2">Stay Dates</th>
                  <th className="py-2.5 px-2">Status</th>
                  <th className="py-2.5 px-2">Total (5% GST)</th>
                  <th className="py-2.5 px-2">Paid / Adv</th>
                  <th className="py-2.5 px-2">Refunded</th>
                  <th className="py-2.5 px-2 text-right">Due / Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings
                  .filter((b) => {
                    if (lifecycleReportType === 'advance_res')
                      return !b.isCheckedIn && !b.isCheckedOut && b.status === 'Confirmed';
                    if (lifecycleReportType === 'inhouse')
                      return b.isCheckedIn && !b.isCheckedOut;
                    if (lifecycleReportType === 'noshow_cancel')
                      return b.status === 'Cancelled' || b.status === 'No-Show';
                    if (lifecycleReportType === 'advance_coll') return b.amountPaid > 0;
                    if (lifecycleReportType === 'outstanding') return b.dueAmount > 0;
                    if (lifecycleReportType === 'daily_co') return b.isCheckedOut;
                    return true;
                  })
                  .map((b) => (
                    <tr
                      key={b.id}
                      onClick={() => onSelectBooking(b)}
                      className="hover:bg-slate-50 cursor-pointer"
                    >
                      <td className="py-2.5 px-2 font-bold">#{b.bookingNo.replace(/^#/, '')}</td>
                      <td className="py-2.5 px-2 font-bold">{b.customerName}</td>
                      <td className="py-2.5 px-2 font-extrabold">Rm {b.roomNumbers.join(', ')}</td>
                      <td className="py-2.5 px-2">
                        <div>{formatDate(b.checkInDate)}</div>
                        <div className="text-[10px] text-slate-500">→ {formatDate(b.checkOutDate)}</div>
                      </td>
                      <td className="py-2.5 px-2 font-bold">{b.status}</td>
                      <td className="py-2.5 px-2 font-bold">{formatCurrency(b.totalPayable)}</td>
                      <td className="py-2.5 px-2 font-bold text-emerald-700">
                        {formatCurrency(b.amountPaid)}
                      </td>
                      <td className="py-2.5 px-2 font-extrabold text-purple-700">
                        {(b.refundAmount || 0) > 0 ? `↩ ${formatCurrency(b.refundAmount || 0)}` : '₹0'}
                      </td>
                      <td className="py-2.5 px-2 font-extrabold text-rose-600 text-right">
                        {b.status === 'Cancelled' || b.status === 'No-Show' ? (
                          <span className="text-[11px] font-semibold text-slate-600">
                            {b.cancellationReason || 'Cancelled'}
                          </span>
                        ) : (
                          formatCurrency(b.dueAmount)
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          )}
          </div>
        </div>
      )}
    </>
  );
}
