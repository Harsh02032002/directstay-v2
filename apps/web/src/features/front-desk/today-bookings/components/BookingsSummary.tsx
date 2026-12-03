import React from 'react';
import { BookOpen, Clock, Users, LogOut, XCircle } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function BookingsSummary({ model }: { model: ScreenModel }) {
  const {
    setStatusFilter, statusFilter, masterBookingsList, countAdvance, countCheckedIn, countCheckedOut,
    countCancelled,
  } = model;

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2.5 sm:gap-4 no-print">
        {/* Total Reservations */}
        <div
          onClick={() => setStatusFilter('All')}
          className={`bg-white p-3 sm:p-4 rounded-2xl border shadow-sm cursor-pointer transition flex flex-col justify-between min-h-[112px] sm:min-h-[124px] ${
            statusFilter === 'All'
              ? 'border-slate-800 ring-2 ring-slate-800/15 shadow-md bg-slate-50/50'
              : 'border-slate-200/80 hover:border-slate-400'
          }`}
        >
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-slate-500 leading-tight">Total Reservations</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
              <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div>
            <div className="text-lg sm:text-2xl font-extrabold text-slate-900 mt-1.5 sm:mt-2 leading-tight">
              {masterBookingsList.length} Stays
            </div>
            <div className="text-[10px] sm:text-[11px] text-slate-500 mt-1 leading-snug">
              All active & saved stays
            </div>
          </div>
        </div>

        {/* Advance Bookings */}
        <div
          onClick={() => setStatusFilter('Advance Booking')}
          className={`bg-white p-3 sm:p-4 rounded-2xl border shadow-sm cursor-pointer transition flex flex-col justify-between min-h-[112px] sm:min-h-[124px] ${
            statusFilter === 'Advance Booking'
              ? 'border-amber-500 ring-2 ring-amber-500/20 shadow-md bg-amber-50/40'
              : 'border-amber-200/80 hover:border-amber-400'
          }`}
        >
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-amber-700 leading-tight">Advance Bookings</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div>
            <div className="text-lg sm:text-2xl font-extrabold text-amber-700 mt-1.5 sm:mt-2 leading-tight">
              {countAdvance} Bookings
            </div>
            <div className="text-[10px] sm:text-[11px] text-amber-600 mt-1 leading-snug">
              Pre-booked & awaiting arrival
            </div>
          </div>
        </div>

        {/* Active Checked-In */}
        <div
          onClick={() => setStatusFilter('Checked In')}
          className={`bg-white p-3 sm:p-4 rounded-2xl border shadow-sm cursor-pointer transition flex flex-col justify-between min-h-[112px] sm:min-h-[124px] ${
            statusFilter === 'Checked In'
              ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-md bg-emerald-50/40'
              : 'border-emerald-200/80 hover:border-emerald-400'
          }`}
        >
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-emerald-700 leading-tight">Active Checked-In</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div>
            <div className="text-lg sm:text-2xl font-extrabold text-emerald-700 mt-1.5 sm:mt-2 leading-tight">
              {countCheckedIn} In-House
            </div>
            <div className="text-[10px] sm:text-[11px] text-emerald-600 mt-1 leading-snug">
              Currently staying in rooms
            </div>
          </div>
        </div>

        {/* Total Checked Out */}
        <div
          onClick={() => setStatusFilter('Checked Out')}
          className={`bg-white p-3 sm:p-4 rounded-2xl border shadow-sm cursor-pointer transition flex flex-col justify-between min-h-[112px] sm:min-h-[124px] ${
            statusFilter === 'Checked Out'
              ? 'border-blue-500 ring-2 ring-blue-500/20 shadow-md bg-blue-50/40'
              : 'border-blue-200/80 hover:border-blue-400'
          }`}
        >
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-blue-700 leading-tight">Total Checked Out</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div>
            <div className="text-lg sm:text-2xl font-extrabold text-blue-700 mt-1.5 sm:mt-2 leading-tight">
              {countCheckedOut} Stays
            </div>
            <div className="text-[10px] sm:text-[11px] text-blue-600 mt-1 leading-snug">
              Departed & room cleaning
            </div>
          </div>
        </div>

        {/* Cancelled Stays */}
        <div
          onClick={() => setStatusFilter('Cancelled')}
          className={`bg-white p-3 sm:p-4 rounded-2xl border shadow-sm cursor-pointer transition flex flex-col justify-between min-h-[112px] sm:min-h-[124px] ${
            statusFilter === 'Cancelled'
              ? 'border-rose-500 ring-2 ring-rose-500/20 shadow-md bg-rose-50/40'
              : 'border-rose-200/80 hover:border-rose-400'
          }`}
        >
          <div className="flex items-start justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-rose-700 leading-tight">Cancelled Stays</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <XCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
          </div>
          <div>
            <div className="text-lg sm:text-2xl font-extrabold text-rose-700 mt-1.5 sm:mt-2 leading-tight">
              {countCancelled} Cancelled
            </div>
            <div className="text-[10px] sm:text-[11px] text-rose-600 mt-1 leading-snug">
              Released room inventory
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
