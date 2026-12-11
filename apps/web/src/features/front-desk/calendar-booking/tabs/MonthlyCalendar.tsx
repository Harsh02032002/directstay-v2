import React from 'react';
import { showToast } from '@directstay/shared/lib/toast';
import { ChevronRight, ChevronDown, ChevronUp, Maximize2, Minimize2, Search } from 'lucide-react';
import { TimelineBarItem } from '../types';
import { formatHumanDate, isRoomDirtyState, isRoomOutOfOrderState } from '../utils/calendarDates';
import type { CalendarBookingModel } from '../types';

export default function MonthlyCalendar({ model }: { model: CalendarBookingModel }) {
  const {
    viewMode, monthHeaderTitle, monthRangeLabel, roomSearch, setRoomSearch, categoryFilter,
    setCategoryFilter, uniqueCategories, setIsFullscreen, isFullscreen, timelineScrollRef, monthDates,
    toggleAllCategories, collapsedCategories, todayColRef, setSelectedDate, setViewMode, rooms,
    filteredRoomsByCat, setCollapsedCategories, dailySummaryByDate, roomTimelineBars,
    isRoomBlockedOnNight, dragHoverKey, todayStr, allowBackDatedCheckIn, handleDragOverCell,
    handleDropOnCell, handleEmptyCellClick, handleDragStart, handleDragEnd, openBookingActionModal,
  } = model;

  return (
    <>
      {viewMode === 'monthly' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
          {/* Timeline Subheader */}
          <div className="px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-slate-50/50">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                {monthHeaderTitle} Timeline
              </h2>
              <p className="text-[11px] text-slate-500">
                {monthRangeLabel} • Drag reservation bars to reassign rooms and dates • Click any bar to View, Edit, Check In or Check Out
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={roomSearch}
                  onChange={(e) => setRoomSearch(e.target.value)}
                  placeholder="Search room or floor..."
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:border-amber-500 w-40 sm:w-44"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">All Categories ({uniqueCategories.length})</option>
                {uniqueCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setIsFullscreen((v) => !v)}
                className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition cursor-pointer"
                title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Timeline'}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Horizontally Scrollable Full-Month Matrix */}
          <div ref={timelineScrollRef} className="overflow-x-auto w-full relative">
            <table className="w-full border-collapse table-fixed select-none" style={{ minWidth: `${210 + monthDates.length * 56}px` }}>
              <thead>
                <tr className="border-b border-slate-200 bg-white">
                  <th className="sticky left-0 z-40 bg-white w-[210px] min-w-[210px] max-w-[210px] px-3.5 py-2.5 text-left border-r border-slate-200 shadow-[3px_0_6px_rgba(15,23,42,0.06)]">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">Room Type</span>
                      <button
                        type="button"
                        onClick={toggleAllCategories}
                        className="w-6 h-6 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 inline-flex items-center justify-center cursor-pointer border border-amber-200/70"
                        title="Expand / Collapse All Categories"
                      >
                        {uniqueCategories.every((c) => collapsedCategories[c]) ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronUp className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </th>

                  {monthDates.map((md) => (
                    <th
                      key={md.iso}
                      ref={md.isToday ? todayColRef : undefined}
                      onClick={() => {
                        setSelectedDate(md.date);
                        setViewMode('daily');
                      }}
                      title={`Open Daily View for ${formatHumanDate(md.iso)}`}
                      className={`w-[56px] min-w-[56px] max-w-[56px] z-20 py-2 px-1 text-center border-r border-slate-100 cursor-pointer transition ${
                        md.isToday
                          ? 'bg-amber-50/90 border-x-2 border-x-[color:var(--ds-accent,#C49A3A)]'
                          : md.isWeekend
                          ? 'bg-[#FBF8F1]'
                          : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div
                        className={`text-[9.5px] font-bold tracking-wider ${
                          md.isToday
                            ? 'text-[#9A7420]'
                            : md.isWeekend
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {md.monthShort}
                      </div>
                      <div className="my-0.5 flex items-center justify-center">
                        <span
                          className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-extrabold ${
                            md.isToday
                              ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white shadow-xs'
                              : md.isWeekend
                              ? 'text-amber-800'
                              : 'text-slate-900'
                          }`}
                        >
                          {md.dayNum}
                        </span>
                      </div>
                      <div
                        className={`text-[9px] font-bold ${
                          md.isToday
                            ? 'text-[#9A7420]'
                            : md.isWeekend
                            ? 'text-amber-600'
                            : 'text-slate-400'
                        }`}
                      >
                        {md.dayShort}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {rooms.length === 0 ? (
                  <tr>
                    <td
                      colSpan={monthDates.length + 1}
                      className="py-14 text-center text-xs text-slate-400"
                    >
                      No rooms configured yet. Add rooms in Room Management to view the availability timeline.
                    </td>
                  </tr>
                ) : (
                  Array.from(filteredRoomsByCat.entries()).map(([catName, catRooms]) => {
                    const isCollapsed = Boolean(collapsedCategories[catName]);
                    return (
                      <React.Fragment key={`cat-grp-${catName}`}>
                        {/* Category Header Row with Available Inventory Count per Date */}
                        <tr className="bg-slate-100/85 border-y border-slate-200/90">
                          <td
                            onClick={() =>
                              setCollapsedCategories((prev) => ({
                                ...prev,
                                [catName]: !prev[catName],
                              }))
                            }
                            className="sticky left-0 z-30 w-[210px] min-w-[210px] max-w-[210px] bg-slate-100 px-3.5 py-2 border-r border-slate-200 cursor-pointer hover:bg-slate-200/70 transition shadow-[3px_0_6px_rgba(15,23,42,0.06)]"
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                {isCollapsed ? (
                                  <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                                )}
                                <span className="text-xs font-extrabold text-slate-900 truncate">
                                  {catName}
                                </span>
                              </div>
                              <span className="text-[10px] font-bold text-slate-500 shrink-0">
                                ({catRooms.length})
                              </span>
                            </div>
                          </td>

                          {monthDates.map((md) => {
                            const availInCat =
                              dailySummaryByDate[md.iso]?.byCategoryAvailable[catName] ?? catRooms.length;
                            return (
                              <td
                                key={`cat-${catName}-${md.iso}`}
                                className={`w-[56px] min-w-[56px] max-w-[56px] py-1.5 text-center border-r border-slate-200/60 ${
                                  md.isToday ? 'bg-amber-100/50 border-x border-x-[color:var(--ds-accent,#C49A3A)]/50' : ''
                                }`}
                              >
                                <span
                                  className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[11px] font-extrabold ${
                                    availInCat === 0
                                      ? 'bg-rose-100 text-rose-700'
                                      : md.isPast
                                      ? 'bg-slate-300/80 text-slate-700'
                                      : availInCat <= 2
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-emerald-50 text-emerald-700'
                                  }`}
                                  title={`${availInCat} of ${catRooms.length} ${catName} available on ${formatHumanDate(md.iso)}`}
                                >
                                  {availInCat}
                                </span>
                              </td>
                            );
                          })}
                        </tr>

                        {/* Individual Room Rows */}
                        {!isCollapsed &&
                          catRooms.map((room) => {
                            const barsForRoom: TimelineBarItem[] =
                              roomTimelineBars.get(room.number) || [];
                            const barsByStartCol = new Map<number, TimelineBarItem>(
                              barsForRoom.map((b) => [b.startColIdx, b] as [number, TimelineBarItem])
                            );
                            const dirtyNow = isRoomDirtyState(room);
                            const oooNow = isRoomOutOfOrderState(room);

                            return (
                              <tr
                                key={room.id}
                                className="border-b border-slate-100 hover:bg-slate-50/40 transition-colors"
                              >
                                {/* Sticky Room Label Cell */}
                                <td className="sticky left-0 z-30 w-[210px] min-w-[210px] max-w-[210px] bg-white px-3.5 py-2 border-r border-slate-200 shadow-[3px_0_6px_rgba(15,23,42,0.06)] overflow-hidden">
                                  <div className="flex items-center justify-between gap-1.5">
                                    <div className="min-w-0">
                                      <div className="text-xs font-bold text-slate-800 truncate">
                                        Room {room.number}
                                      </div>
                                      <div className="text-[10px] text-slate-400 truncate">
                                        {room.floor || '1st Floor'} • ₹{room.rate}
                                      </div>
                                    </div>
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold shrink-0 ${
                                        oooNow
                                          ? 'bg-rose-100 text-rose-700'
                                          : dirtyNow
                                          ? 'bg-amber-100 text-amber-800'
                                          : 'bg-emerald-50 text-emerald-700'
                                      }`}
                                      title={`Housekeeping: ${room.cleaningStatus || 'Clean'} • Status: ${room.status}`}
                                    >
                                      {oooNow
                                        ? 'Blocked'
                                        : room.cleaningStatus === 'In Progress'
                                        ? 'Cleaning'
                                        : room.cleaningStatus === 'Needs Inspection' ||
                                          room.cleaningStatus === 'Inspection'
                                        ? 'Inspect'
                                        : dirtyNow
                                        ? 'Dirty'
                                        : 'Clean'}
                                    </span>
                                  </div>
                                </td>

                                {/* Date Cells + Continuous Multi-Day Booking Bars */}
                                {monthDates.map((md, colIdx) => {
                                  const cellKey = `${room.number}:${md.iso}`;
                                  const barStartingHere = barsByStartCol.get(colIdx);
                                  const blkToday = isRoomBlockedOnNight(room, md.iso);
                                  const isHoverTarget = dragHoverKey === cellKey;
                                  const isPastDate = md.iso < todayStr;
                                  const isPastDateBlocked = isPastDate && !allowBackDatedCheckIn;

                                  return (
                                    <td
                                      key={cellKey}
                                      onDragOver={isPastDateBlocked ? undefined : (e) => handleDragOverCell(e, cellKey)}
                                      onDrop={isPastDateBlocked ? undefined : (e) => handleDropOnCell(e, room, md.iso)}
                                      onClick={() => {
                                        if (isPastDateBlocked) {
                                          showToast('Backdated bookings are disabled in Hotel Settings. Enable "Allow Back-Dated Check-In" to book past dates.', 'warning');
                                          return;
                                        }
                                        handleEmptyCellClick(room, md.iso);
                                      }}
                                      title={
                                        isPastDateBlocked
                                          ? `${formatHumanDate(md.iso)} (Past Date — Booking Closed)`
                                          : isPastDate
                                          ? `${formatHumanDate(md.iso)} (Backdated Booking Enabled)`
                                          : undefined
                                      }
                                      className={`relative h-11 w-[56px] min-w-[56px] max-w-[56px] p-0 border-r border-slate-100 transition-colors ${
                                        isHoverTarget
                                          ? 'bg-emerald-100/80 ring-2 ring-inset ring-emerald-500'
                                          : md.isToday
                                          ? 'bg-amber-50/45 border-x border-x-[color:var(--ds-accent,#C49A3A)]/40'
                                          : blkToday
                                          ? 'bg-rose-50/50'
                                          : isPastDateBlocked
                                          ? 'bg-slate-100/40 text-slate-400 cursor-not-allowed select-none'
                                          : isPastDate
                                          ? 'bg-amber-50/25 hover:bg-emerald-50/40 cursor-pointer'
                                          : md.isWeekend
                                          ? 'bg-[#FBF8F1]/40 hover:bg-emerald-50/40 cursor-pointer'
                                          : 'hover:bg-emerald-50/40 cursor-pointer'
                                      }`}
                                    >
                                      {/* Today subtle vertical centerline */}
                                      {md.isToday && (
                                        <div className="pointer-events-none absolute inset-y-0 left-1/2 w-[1.5px] bg-[color:var(--ds-accent,#C49A3A)]/35 z-0" />
                                      )}

                                      {/* Maintenance / Blocked Indicator when no booking bar */}
                                      {blkToday && !barStartingHere && (
                                        <div
                                          className="mx-0.5 my-1.5 h-7 rounded bg-rose-100/90 border border-rose-300 text-[9px] font-bold text-rose-800 flex items-center justify-center truncate px-1"
                                          title={room.outOfOrderReason || 'Blocked / Maintenance'}
                                        >
                                          Blocked
                                        </div>
                                      )}

                                      {/* Continuous Multi-Day Booking Bar */}
                                      {barStartingHere && (() => {
                                        const { booking: bk, spanCols, barStatus, startsBeforeMonth, endsAfterMonth } =
                                          barStartingHere;
                                        const isDraggable = barStatus !== 'checked_out';
                                        const colorStyles =
                                          barStatus === 'checked_in'
                                            ? 'bg-sky-100 hover:bg-sky-200/95 border-sky-400 border-l-4 border-l-sky-600 text-sky-950'
                                            : barStatus === 'due_out'
                                            ? 'bg-orange-100 hover:bg-orange-200/95 border-orange-400 border-l-4 border-l-orange-600 text-orange-950'
                                            : barStatus === 'confirmed'
                                            ? 'bg-amber-100 hover:bg-amber-200/95 border-amber-400 border-l-4 border-l-[color:var(--ds-accent,#C49A3A)] text-amber-950'
                                            : 'bg-slate-200/95 hover:bg-slate-300/90 border-slate-300 border-l-4 border-l-slate-500 text-slate-700';

                                        return (
                                          <div
                                            draggable={isDraggable}
                                            onDragStart={(e) => handleDragStart(e, bk, room.number)}
                                            onDragEnd={handleDragEnd}
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              openBookingActionModal(bk, 'details');
                                            }}
                                            style={{
                                              width: `calc(${spanCols * 100}% - 6px)`,
                                              left: '3px',
                                            }}
                                            title={`${bk.guestName} (${bk.id})\nRoom ${room.number} • ${bk.checkInDate} → ${bk.checkOutDate} (${bk.nights || 1}N)\nStatus: ${
                                              barStatus === 'checked_in'
                                                ? 'Checked In'
                                                : barStatus === 'due_out'
                                                ? 'Due Out Today'
                                                : barStatus === 'checked_out'
                                                ? 'Checked Out'
                                                : 'Confirmed'
                                            }${isDraggable ? '\nDrag to reassign room or dates • Click for actions' : ''}`}
                                            className={`absolute top-1.5 bottom-1.5 z-10 border shadow-2xs px-2 flex items-center gap-1.5 overflow-hidden transition ${colorStyles} ${
                                              startsBeforeMonth ? 'rounded-r-lg' : endsAfterMonth ? 'rounded-l-lg' : 'rounded-lg'
                                            } ${isDraggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
                                          >
                                            <span className="w-4 h-4 rounded-full bg-slate-900/80 text-white text-[9px] font-extrabold inline-flex items-center justify-center shrink-0">
                                              {bk.guestName?.trim()?.[0]?.toUpperCase() || 'G'}
                                            </span>
                                            <span className="text-[11px] font-bold truncate leading-tight min-w-0">
                                              {bk.guestName}
                                            </span>
                                            {spanCols >= 2 && (
                                              <span className="ml-auto text-[9.5px] font-semibold opacity-75 shrink-0">
                                                {bk.nights || spanCols}N
                                              </span>
                                            )}
                                          </div>
                                        );
                                      })()}
                                    </td>
                                  );
                                })}
                              </tr>
                            );
                          })}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>

              {/* Bottom Summary Rows: Available Inventory, Total Occupied & Occupancy % */}
              <tfoot className="bg-slate-50 border-t-2 border-slate-200 text-[11px]">
                <tr className="border-b border-slate-200/80">
                  <td className="sticky left-0 z-30 w-[210px] min-w-[210px] max-w-[210px] bg-slate-100 px-3.5 py-2 font-bold text-emerald-800 border-r border-slate-200 shadow-[3px_0_6px_rgba(15,23,42,0.06)]">
                    Available Inventory
                  </td>
                  {monthDates.map((md) => {
                    const s = dailySummaryByDate[md.iso];
                    return (
                      <td
                        key={`ft-avail-${md.iso}`}
                        className={`w-[56px] min-w-[56px] max-w-[56px] py-2 text-center font-extrabold border-r border-slate-200/60 ${
                          md.isToday ? 'bg-amber-100/60 text-amber-950' : 'text-emerald-700'
                        }`}
                      >
                        {s?.available ?? rooms.length}
                      </td>
                    );
                  })}
                </tr>

                <tr className="border-b border-slate-200/80">
                  <td className="sticky left-0 z-30 w-[210px] min-w-[210px] max-w-[210px] bg-slate-100 px-3.5 py-2 font-bold text-slate-800 border-r border-slate-200 shadow-[3px_0_6px_rgba(15,23,42,0.06)]">
                    Total Occupied
                  </td>
                  {monthDates.map((md) => {
                    const s = dailySummaryByDate[md.iso];
                    return (
                      <td
                        key={`ft-occ-${md.iso}`}
                        className={`w-[56px] min-w-[56px] max-w-[56px] py-2 text-center font-bold border-r border-slate-200/60 ${
                          md.isToday ? 'bg-amber-100/60 text-amber-950' : 'text-slate-700'
                        }`}
                      >
                        {s?.occupied ?? 0}/{rooms.length}
                      </td>
                    );
                  })}
                </tr>

                <tr>
                  <td className="sticky left-0 z-30 w-[210px] min-w-[210px] max-w-[210px] bg-slate-100 px-3.5 py-2 font-bold text-slate-800 border-r border-slate-200 shadow-[3px_0_6px_rgba(15,23,42,0.06)]">
                    Occupancy%
                  </td>
                  {monthDates.map((md) => {
                    const pct = dailySummaryByDate[md.iso]?.occupancyPct ?? 0;
                    return (
                      <td
                        key={`ft-pct-${md.iso}`}
                        className={`w-[56px] min-w-[56px] max-w-[56px] py-2 text-center font-extrabold border-r border-slate-200/60 ${
                          md.isToday
                            ? 'bg-amber-100/60 text-[#9A7420]'
                            : pct >= 70
                            ? 'text-emerald-700'
                            : pct > 0
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {pct}%
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
