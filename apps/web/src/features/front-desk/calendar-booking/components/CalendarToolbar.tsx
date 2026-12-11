import React from 'react';
import { Calendar, ChevronLeft, ChevronRight, Plus, Info, UserX } from 'lucide-react';
import { formatHumanDate } from '../utils/calendarDates';
import type { CalendarBookingModel } from '../types';

export default function CalendarToolbar({ model }: { model: CalendarBookingModel }) {
  const {
    setShowUnallocatedModal, unallocatedBookings, setNoShowTab, noShowBookings, overdueBookings,
    setShowNoShowModal, redirectToCheckIn, todayStr, setViewMode, viewMode, handleJumpToday,
    handlePrevPeriod, monthHeaderTitle, selectedDateIso, handleNextPeriod, setShowLegend, showLegend,
  } = model;

  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs px-4 py-3.5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight mr-1">
            Rooms Availability
          </h1>

          {/* Unallocated Bookings Pill Button */}
          <button
            type="button"
            onClick={() => setShowUnallocatedModal(true)}
            className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 font-bold text-xs shadow-xs transition cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 shrink-0" />
            <span>Unallocated Bookings</span>
            <span
              className={`ml-0.5 min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center justify-center ${
                unallocatedBookings.length > 0
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-700 text-slate-200'
              }`}
            >
              {unallocatedBookings.length}
            </span>
          </button>

          {/* No-Show Bookings List Pill Button */}
          <button
            type="button"
            onClick={() => {
              setNoShowTab(noShowBookings.length > 0 ? 'noshow' : overdueBookings.length > 0 ? 'overdue' : 'noshow');
              setShowNoShowModal(true);
            }}
            className="relative inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#b0882e] text-[color:var(--ds-primary,#17120F)] font-bold text-xs shadow-xs transition cursor-pointer"
          >
            <UserX className="w-3.5 h-3.5 shrink-0" />
            <span>No-Show Bookings List</span>
            <span className="ml-0.5 min-w-[20px] h-5 px-1.5 rounded-full bg-white text-slate-900 text-[11px] font-extrabold inline-flex items-center justify-center shadow-2xs">
              {noShowBookings.length + overdueBookings.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              redirectToCheckIn(undefined, undefined, undefined, todayStr);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold text-xs transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Reservation</span>
          </button>
        </div>

        {/* Right View Switcher + Month/Date Navigation */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80">
            <button
              type="button"
              onClick={() => setViewMode('monthly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'monthly'
                  ? 'bg-slate-900 text-amber-400 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('daily')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'daily'
                  ? 'bg-slate-900 text-amber-400 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daily View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('priceHistory')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'priceHistory'
                  ? 'bg-slate-900 text-amber-400 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Seasonal Rates
            </button>
          </div>

          <button
            type="button"
            onClick={handleJumpToday}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-amber-50 hover:border-amber-300 text-slate-800 font-bold text-xs transition cursor-pointer"
          >
            Today
          </button>

          <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-xl px-1.5 py-1">
            <button
              type="button"
              onClick={handlePrevPeriod}
              className="p-1.5 rounded-lg hover:bg-white hover:shadow-2xs text-slate-700 cursor-pointer"
              title={viewMode === 'monthly' ? 'Previous Month' : 'Previous Day'}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-900 min-w-[132px] text-center">
              {viewMode === 'monthly' ? monthHeaderTitle : formatHumanDate(selectedDateIso)}
            </span>
            <button
              type="button"
              onClick={handleNextPeriod}
              className="p-1.5 rounded-lg hover:bg-white hover:shadow-2xs text-slate-700 cursor-pointer"
              title={viewMode === 'monthly' ? 'Next Month' : 'Next Day'}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowLegend((v) => !v)}
            className={`p-2 rounded-xl border transition cursor-pointer ${
              showLegend
                ? 'bg-slate-900 text-amber-400 border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
            title="Toggle Colour Legend"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );
}
