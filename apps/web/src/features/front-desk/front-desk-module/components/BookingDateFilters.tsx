import React from 'react';
import { Search, Calendar } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function BookingDateFilters({ model }: { model: ScreenModel }) {
  const {
    applyFdDatePreset, fdDatePreset, fdFromDate, setFdDatePreset, setFdFromDate, fdToDate, setFdToDate,
    search, setSearch, sourceFilter, setSourceFilter, statusFilter, setStatusFilter, filteredBookings,
    normalizedSubTab,
  } = model;

  return (
    <>
          <div className="p-4 border-b border-slate-100 space-y-3">
            {/* Date-Wise Filter Bar */}
            <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1 mr-1">
                  <Calendar className="w-3.5 h-3.5" />
                  Date Filter:
                </span>
                {(
                  [
                    { id: 'today', label: 'Today' },
                    { id: 'yesterday', label: 'Yesterday' },
                    { id: 'this_week', label: 'This Week' },
                    { id: 'this_month', label: 'This Month' },
                    { id: 'all', label: 'All Dates' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyFdDatePreset(p.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      fdDatePreset === p.id
                        ? 'bg-slate-900 text-amber-400 shadow-xs'
                        : 'bg-white hover:bg-amber-100/80 text-slate-700 border border-amber-200/80'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[11px] font-bold text-slate-600">From → To:</span>
                <input
                  type="date"
                  value={fdFromDate}
                  onChange={(e) => {
                    setFdDatePreset('custom');
                    setFdFromDate(e.target.value);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-bold text-slate-800 text-xs"
                />
                <span className="text-slate-400 font-bold">→</span>
                <input
                  type="date"
                  value={fdToDate}
                  onChange={(e) => {
                    setFdDatePreset('custom');
                    setFdToDate(e.target.value);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-bold text-slate-800 text-xs"
                />
                <button
                  type="button"
                  onClick={() => applyFdDatePreset('today')}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold text-[11px] cursor-pointer"
                >
                  Reset to Today
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, mobile, #booking, room..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-amber-500"
                />
              </div>

              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="ALL">All Booking Sources</option>
                <option value="WALK-IN">WALK-IN</option>
                <option value="MakeMyTrip">MakeMyTrip</option>
                <option value="Booking.com">Booking.com</option>
                <option value="Website">Direct Website</option>
                <option value="Corporate">Corporate</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="ALL">All Booking Statuses</option>
                <option value="Confirmed">Confirmed (Advance)</option>
                <option value="Checked In">Checked In (In-House)</option>
                <option value="Checked Out">Checked Out</option>
                <option value="Cancelled">Cancelled</option>
                <option value="No-Show">No-Show</option>
              </select>
            </div>

            <div className="text-xs text-slate-500 font-medium">
              Showing{' '}
              <strong>
                {
                  filteredBookings.filter((b) => {
                    if (normalizedSubTab === 'inhouse') return b.isCheckedIn && !b.isCheckedOut;
                    if (normalizedSubTab === 'reservations') return !b.isCheckedIn && !b.isCheckedOut;
                    if (normalizedSubTab === 'checkin')
                      return !b.isCheckedIn && !b.isCheckedOut && b.status !== 'Cancelled' && b.status !== 'No-Show';
                    if (normalizedSubTab === 'checkout')
                      return (
                        b.isCheckedIn ||
                        b.isCheckedOut ||
                        b.status === 'Checked In' ||
                        b.status === 'Confirmed'
                      );
                    return true;
                  }).length
                }
              </strong>{' '}
              guest bookings
            </div>
            </div>
          </div>
    </>
  );
}
