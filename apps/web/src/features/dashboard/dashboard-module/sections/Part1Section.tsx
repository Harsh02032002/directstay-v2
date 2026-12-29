import React from 'react';
import { Calendar, Plus, Search, CheckCircle2, ChevronDown, X } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { renderDeltaBadge } from '../shared';
import { useDashboardModule } from '../context';

export const Part1Section: React.FC<{ hideKpis?: boolean }> = ({ hideKpis = false }) => {
  const {
    onSelectBooking,
    onNavigate,
    todayIso,
    selectedDate,
    setSelectedDate,
    searchQuery,
    setSearchQuery,
    searchFocused,
    setSearchFocused,
    searchInputRef,
    dateInputRef,
    actionToast,
    setActionToast,
    metrics,
    dashboardFinanceNote,
    financialKpis,
    displayRevenueDelta,
    displayAdrDelta,
    displayRevParDelta,
    searchResults,
    triggerOpenNewReservation,
  } = useDashboardModule();
  return (
    <>
{/* Subtle Confirmation Banner */}
{actionToast && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-semibold text-emerald-800 flex items-center justify-between shadow-2xs">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            {actionToast}
          </span>
          <button
            type="button"
            onClick={() => setActionToast(null)}
            className="text-emerald-700 hover:text-emerald-950"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
{/* ==================================================================== */}
{/* TOP BAR: Dashboard Title • Global Search • + New Reservation • Date  */}
{/* ==================================================================== */}
<div className="bg-white rounded-2xl border border-[#E8DEC8] px-4 py-3 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
          <h1 className="text-base sm:text-lg font-serif font-extrabold text-[color:var(--ds-primary,#17120F)] shrink-0">
            Dashboard
          </h1>

          {/* Live Global Search */}
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 text-[#9E886B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search guests, rooms, reservations..."
              className="w-full pl-9 pr-14 py-2 rounded-xl bg-[#FAF7F0] border border-[#E5DAC3] text-xs sm:text-[13px] text-[color:var(--ds-primary,#17120F)] placeholder:text-[#9E886B] focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)] focus:bg-white transition"
            />
            <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded border border-[#E2D6BE] bg-white text-[10px] font-mono font-semibold text-[#8C7355] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
              ⌘K
            </span>

            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 rounded-2xl bg-white border border-[#E2D6BE] shadow-xl z-30 overflow-hidden max-h-80 overflow-y-auto">
                {searchResults.matchingBookings.length === 0 &&
                searchResults.matchingRooms.length === 0 ? (
                  <div className="px-4 py-5 text-center text-xs text-slate-500">
                    No matching guests, rooms, or reservations for &ldquo;{searchQuery}&rdquo;
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {searchResults.matchingBookings.map((bk) => (
                      <button
                        key={bk.id}
                        type="button"
                        onMouseDown={() => {
                          onSelectBooking(bk);
                          setSearchQuery('');
                        }}
                        className="w-full px-4 py-2.5 text-left hover:bg-[#FAF6EE] flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[color:var(--ds-primary,#17120F)] truncate">
                            {bk.customerName}{' '}
                            <span className="font-mono text-[11px] text-[#8C7355]">
                              ({bk.bookingNo})
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            Room {bk.roomNumbers.join(', ') || 'TBA'} • {bk.checkInDate} →{' '}
                            {bk.checkOutDate}
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 shrink-0">
                          {bk.status}
                        </span>
                      </button>
                    ))}
                    {searchResults.matchingRooms.map((rm) => (
                      <button
                        key={rm.id}
                        type="button"
                        onMouseDown={() => {
                          onNavigate('rooms', 'status');
                          setSearchQuery('');
                        }}
                        className="w-full px-4 py-2 text-left hover:bg-[#FAF6EE] flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-[color:var(--ds-primary,#17120F)]">
                          Room {rm.number} • <span className="text-slate-500">{rm.category}</span>
                        </div>
                        <span className="text-[10px] font-bold text-[#8C7355]">{rm.status}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={triggerOpenNewReservation}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#1E1610] to-[#2C2017] hover:from-black hover:to-[#1E1610] text-[#F5D88A] border border-[color:var(--ds-accent,#C49A3A)]/50 font-bold text-xs shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[color:var(--ds-accent-2,#DFB962)] stroke-[2.5]" />
            <span>New Reservation</span>
          </button>

          {/* Operational Date Pill */}
          <div className="relative flex items-center gap-1.5 bg-[#FAF7F0] hover:bg-[#F4EFE2] border border-[#E2D6BE] rounded-xl px-3 py-1.5 transition">
            <Calendar className="w-3.5 h-3.5 text-[color:var(--ds-accent-dark,#B08326)] shrink-0 pointer-events-none" />
            <button
              type="button"
              onClick={() => {
                if (dateInputRef.current?.showPicker) {
                  dateInputRef.current.showPicker();
                } else {
                  dateInputRef.current?.focus();
                }
              }}
              className="text-xs font-semibold text-[color:var(--ds-primary,#17120F)] flex items-center gap-1.5 cursor-pointer"
            >
              <span>{metrics.formattedDateLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#8C7355]" />
            </button>
            <input
              ref={dateInputRef}
              type="date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) setSelectedDate(e.target.value);
              }}
              aria-label="Select operational date"
              className="sr-only"
            />
            {selectedDate !== todayIso && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayIso)}
                className="ml-1 px-1.5 py-0.5 rounded bg-[color:var(--ds-accent-2,#DFB962)]/25 text-[#6E5011] text-[10px] font-bold hover:bg-[color:var(--ds-accent-2,#DFB962)]/40 cursor-pointer"
                title="Reset to Today"
              >
                Today
              </button>
            )}
          </div>
        </div>
      </div>
{/* ==================================================================== */}
{/* ROW 1: TOP 6 KPI CARDS                                               */}
{/* ==================================================================== */}
{dashboardFinanceNote && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-950">
          {dashboardFinanceNote}
        </div>
      )}
{!hideKpis && (
<div className="ds-mobile-kpi-row grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3">
        {/* 1. Today's Revenue */}
        <div
          onClick={() => onNavigate('reports', 'daily_sales')}
          className="bg-white rounded-2xl border border-[#E8DEC8] p-4 shadow-2xs hover:border-[color:var(--ds-accent,#C49A3A)] transition cursor-pointer flex flex-col justify-between min-h-[108px]"
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A6A53]">
            Today&apos;s Revenue
          </div>
          <div className="text-2xl font-extrabold text-[color:var(--ds-primary,#17120F)] mt-1 tracking-tight">
            {formatCurrency(financialKpis?.revenue || 0)}
          </div>
          <div className="flex items-center justify-between gap-1.5 mt-2 pt-1.5 border-t border-slate-100 text-[11px] text-slate-500">
            <span className="truncate">
              {displayRevenueDelta.yesterdayValue > 0
                ? `vs Y'day ${formatCurrency(displayRevenueDelta.yesterdayValue)}`
                : 'Room + F&B + Other'}
            </span>
            {displayRevenueDelta.pctChange !== null && renderDeltaBadge(displayRevenueDelta)}
          </div>
        </div>

        {/* 2. ADR Today */}
        <div
          onClick={() => onNavigate('reports', 'daily_sales')}
          className="bg-white rounded-2xl border border-[#E8DEC8] p-4 shadow-2xs hover:border-[color:var(--ds-accent,#C49A3A)] transition cursor-pointer flex flex-col justify-between min-h-[108px]"
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A6A53]">
            ADR Today
          </div>
          <div className="text-2xl font-extrabold text-[color:var(--ds-primary,#17120F)] mt-1 tracking-tight">
            {formatCurrency(financialKpis?.adr || 0)}
          </div>
          <div className="flex items-center justify-between gap-1.5 mt-2 pt-1.5 border-t border-slate-100 text-[11px] text-slate-500">
            <span className="truncate">
              vs Y&apos;day {formatCurrency(displayAdrDelta.yesterdayValue)}
            </span>
            {renderDeltaBadge(displayAdrDelta)}
          </div>
        </div>

        {/* 3. RevPAR Today */}
        <div
          onClick={() => onNavigate('reports', 'daily_sales')}
          className="bg-white rounded-2xl border border-[#E8DEC8] p-4 shadow-2xs hover:border-[color:var(--ds-accent,#C49A3A)] transition cursor-pointer flex flex-col justify-between min-h-[108px]"
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A6A53]">
            RevPAR Today
          </div>
          <div className="text-2xl font-extrabold text-[color:var(--ds-primary,#17120F)] mt-1 tracking-tight">
            {formatCurrency(financialKpis?.revpar || 0)}
          </div>
          <div className="flex items-center justify-between gap-1.5 mt-2 pt-1.5 border-t border-slate-100 text-[11px] text-slate-500">
            <span className="truncate">
              vs Y&apos;day {formatCurrency(displayRevParDelta.yesterdayValue)}
            </span>
            {renderDeltaBadge(displayRevParDelta)}
          </div>
        </div>

        {/* 4. Arrivals Today */}
        <div
          onClick={() => onNavigate('reports', 'arrivals_departures')}
          className="bg-white rounded-2xl border border-[#E8DEC8] p-4 shadow-2xs hover:border-[color:var(--ds-accent,#C49A3A)] transition cursor-pointer flex flex-col justify-between min-h-[108px]"
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A6A53]">
            Arrivals Today
          </div>
          <div className="text-2xl font-extrabold text-[color:var(--ds-primary,#17120F)] mt-1 tracking-tight">
            {metrics.arrivalsTodayCount}
          </div>
          <div className="flex items-center justify-between gap-1.5 mt-2 pt-1.5 border-t border-slate-100 text-[11px] text-slate-500">
            <span>Expected Today</span>
            {metrics.arrivalsCheckedInCount > 0 && (
              <span className="text-[10px] font-bold text-emerald-700">
                {metrics.arrivalsCheckedInCount} Checked In
              </span>
            )}
          </div>
        </div>

        {/* 5. Departures Today */}
        <div
          onClick={() => onNavigate('frontDesk', 'checkout')}
          className="bg-white rounded-2xl border border-[#E8DEC8] p-4 shadow-2xs hover:border-[color:var(--ds-accent,#C49A3A)] transition cursor-pointer flex flex-col justify-between min-h-[108px]"
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A6A53]">
            Departures Today
          </div>
          <div className="text-2xl font-extrabold text-[color:var(--ds-primary,#17120F)] mt-1 tracking-tight">
            {metrics.departuresTodayCount}
          </div>
          <div className="flex items-center justify-between gap-1.5 mt-2 pt-1.5 border-t border-slate-100 text-[11px] text-slate-500">
            <span>Expected Today</span>
            {metrics.departuresCompletedCount > 0 && (
              <span className="text-[10px] font-bold text-slate-600">
                {metrics.departuresCompletedCount} Out
              </span>
            )}
          </div>
        </div>

        {/* 6. In-House Guests */}
        <div
          onClick={() => onNavigate('frontDesk', 'inhouse')}
          className="bg-white rounded-2xl border border-[#E8DEC8] p-4 shadow-2xs hover:border-[color:var(--ds-accent,#C49A3A)] transition cursor-pointer flex flex-col justify-between min-h-[108px]"
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7A6A53]">
            In-House Guests
          </div>
          <div className="text-2xl font-extrabold text-[color:var(--ds-primary,#17120F)] mt-1 tracking-tight flex items-baseline gap-1.5">
            <span>{metrics.inHouseRoomsCount}</span>
            <span className="text-xs font-semibold text-slate-500">
              ({metrics.inHouseGuestsTotal} {metrics.inHouseGuestsTotal === 1 ? 'Guest' : 'Guests'})
            </span>
          </div>
          <div className="flex items-center justify-between gap-1.5 mt-2 pt-1.5 border-t border-slate-100 text-[11px] text-slate-500">
            <span className="truncate">
              {metrics.inHouseRoomsCount} {metrics.inHouseRoomsCount === 1 ? 'Active Stay' : 'Active Stays'} •{' '}
              {metrics.inHouseAdults}A, {metrics.inHouseChildren}C
            </span>
          </div>
        </div>
      </div>
)}
{/* ==================================================================== */}
{/* ROW 2: ROOM STATUS • HOUSEKEEPING • ALERTS & TASKS • SNAPSHOT        */}
{/* ==================================================================== */}
    </>
  );
};
