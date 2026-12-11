import React from 'react';
import { Search, X, LayoutList, Table2, LayoutGrid, Calendar } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function ReservationFilters({ model }: { model: ScreenModel }) {
  const {
    setViewMode, viewMode, search, setSearch, datePopoverRef, setShowDatePopover, dateFilterType,
    datePillSummaryLabel, setDateFilterType, showDatePopover, filterSingleDate, setFilterSingleDate,
    filterStartDate, setFilterStartDate, filterEndDate, setFilterEndDate, segmentFilter, setSegmentFilter,
    statusFilter, setStatusFilter, sortBy, setSortBy,
  } = model;

  return (
    <>
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 no-print">
        {/* Left: List View / Table View / Grid View Switcher */}
        <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl p-1 shadow-2xs self-start">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'list'
                ? 'bg-[#1E1610] text-[#F3D078] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutList className="w-3.5 h-3.5" />
            <span>List View</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'table'
                ? 'bg-[#1E1610] text-[#F3D078] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>Table View</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-[#1E1610] text-[#F3D078] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Grid View</span>
          </button>
        </div>

        {/* Right: Search, Date Range Pill, Segment, Status, Sort */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Input */}
          <div className="relative min-w-[230px] flex-1 sm:flex-initial">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search guest, phone, ID, room..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-7 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)] shadow-2xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Interactive Date-Range Pill + Popover */}
          <div className="relative" ref={datePopoverRef}>
            <div
              onClick={() => setShowDatePopover(prev => !prev)}
              className={`px-3 py-2 bg-white border rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-2xs transition-colors ${
                dateFilterType !== 'All'
                  ? 'border-[color:var(--ds-accent,#C49A3A)] bg-[#FFFDF7] text-[color:var(--ds-accent-dark,#8B691E)]'
                  : 'border-slate-200 text-slate-700 hover:border-slate-300'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)] shrink-0" />
              <span className="truncate max-w-[190px]">{datePillSummaryLabel}</span>
              {dateFilterType !== 'All' && (
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    setDateFilterType('All');
                  }}
                  className="text-slate-400 hover:text-rose-600 ml-0.5 cursor-pointer"
                  title="Clear Date Filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {showDatePopover && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-2xl border border-luxury-brown-200 p-3.5 z-50 space-y-3 text-xs">
                <div className="font-bold text-luxury-brown-950 flex items-center justify-between border-b border-slate-100 pb-2">
                  <span>Filter by Check-In / Stay Date</span>
                  <button
                    type="button"
                    onClick={() => {
                      setDateFilterType('All');
                      setShowDatePopover(false);
                    }}
                    className="text-[11px] text-[color:var(--ds-accent-dark,#8B691E)] hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['All', 'Today', 'Yesterday', 'This Month', 'Date', 'Range'] as const).map(opt => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setDateFilterType(opt)}
                      className={`px-2.5 py-1.5 rounded-lg font-bold text-[11px] border transition-colors cursor-pointer ${
                        dateFilterType === opt
                          ? 'bg-[#1E1610] text-[#F3D078] border-[#1E1610]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {opt === 'All' ? 'All Dates' : opt === 'Date' ? 'Specific Date' : opt === 'Range' ? 'Custom Range' : opt}
                    </button>
                  ))}
                </div>
                {dateFilterType === 'Date' && (
                  <div className="space-y-1 pt-1">
                    <label className="text-[10px] uppercase font-mono font-bold text-slate-500">Pick Date</label>
                    <input
                      type="date"
                      value={filterSingleDate}
                      onChange={e => setFilterSingleDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono text-xs"
                    />
                  </div>
                )}
                {dateFilterType === 'Range' && (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-mono font-bold text-slate-500">From</label>
                      <input
                        type="date"
                        value={filterStartDate}
                        onChange={e => setFilterStartDate(e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-200 rounded-lg font-mono text-[11px]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] uppercase font-mono font-bold text-slate-500">To</label>
                      <input
                        type="date"
                        value={filterEndDate}
                        onChange={e => setFilterEndDate(e.target.value)}
                        className="w-full px-2 py-1.5 border border-slate-200 rounded-lg font-mono text-[11px]"
                      />
                    </div>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setShowDatePopover(false)}
                  className="w-full py-1.5 rounded-lg bg-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] font-bold cursor-pointer"
                >
                  Apply Filter
                </button>
              </div>
            )}
          </div>

          {/* Segment Filter */}
          <select
            value={segmentFilter}
            onChange={e => setSegmentFilter(e.target.value as any)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)] shadow-2xs cursor-pointer"
          >
            <option value="All">All Types</option>
            <option value="Individual">Individual</option>
            <option value="Group">Group Booking</option>
            <option value="Event / Banquet">Event / Banquet</option>
            <option value="Corporate">Corporate</option>
            <option value="Walk-in">Walk-in</option>
            <option value="OTA">OTA</option>
            <option value="Travel Agent">Travel Agent</option>
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)] shadow-2xs cursor-pointer"
          >
            <option value="All">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Upcoming">Upcoming</option>
            {(segmentFilter === 'Event / Banquet' || segmentFilter === 'Group') && <option value="Checked-In">Checked-In</option>}
            {(segmentFilter === 'Event / Banquet' || segmentFilter === 'Group') && <option value="Checked-Out">Checked-Out</option>}
            <option value="Cancelled">Cancelled</option>
            <option value="No-Show">No-Show</option>
          </select>

          {/* Sort Dropdown */}
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as any)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700 focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)] shadow-2xs cursor-pointer"
            title="Sort Reservations"
          >
            <option value="booked_desc">Sort: Newest Booked</option>
            <option value="checkin_asc">Sort: Check-In (Earliest)</option>
            <option value="checkin_desc">Sort: Check-In (Latest)</option>
            <option value="guest_asc">Sort: Guest Name (A–Z)</option>
            <option value="amount_desc">Sort: Folio Amount (High–Low)</option>
            <option value="status">Sort: Status Priority</option>
          </select>
        </div>
      </div>
    </>
  );
}
