import React from 'react';
import type { CalendarBookingViewProps } from './types';
import { useCalendarBooking } from './hooks/useCalendarBooking';
import { createCalendarNavigation } from './utils/createCalendarNavigation';
import { createCalendarBookingActions } from './utils/createCalendarBookingActions';
import { createCalendarDragActions } from './utils/createCalendarDragActions';
import { createCalendarEditActions } from './utils/createCalendarEditActions';
import { createCalendarCheckInAction } from './utils/createCalendarCheckInAction';
import { createCalendarCheckoutActions } from './utils/createCalendarCheckoutActions';
import CalendarToolbar from './components/CalendarToolbar';
import MonthlyCalendar from './tabs/MonthlyCalendar';
import DailyCalendar from './tabs/DailyCalendar';
import PriceHistory from './tabs/PriceHistory';
import UnallocatedBookings from './modals/UnallocatedBookings';
import NoShowBookings from './modals/NoShowBookings';
import CalendarMoveConfirmation from './modals/CalendarMoveConfirmation';
import CalendarBookingDetails from './modals/CalendarBookingDetails';
import CreateCalendarBooking from './forms/CreateCalendarBooking';

export default function CalendarBookingView(props: CalendarBookingViewProps) {
  const state = useCalendarBooking(props);
  const navigation = createCalendarNavigation(state);
  const bookingActions = createCalendarBookingActions(navigation);
  const dragActions = createCalendarDragActions(bookingActions);
  const editActions = createCalendarEditActions(dragActions);
  const checkInActions = createCalendarCheckInAction(editActions);
  const model = createCalendarCheckoutActions(checkInActions);
  const {
    isFullscreen, showLegend,
  } = model;

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 bg-slate-50 overflow-y-auto p-3 sm:p-5 space-y-4'
          : 'space-y-4'
      }
    >
      {/* ===================================================================== */}
      {/* TOP CONTROL BAR (Screenshot Reference Layout + DirectStay Gold Theme) */}
      {/* ===================================================================== */}
      <CalendarToolbar model={model} />

      {/* Collapsible Legend Strip */}
      {showLegend && (
        <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex flex-wrap items-center gap-4 text-xs shadow-2xs">
          <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
            Status Legend:
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-sky-900">
            <span className="w-3.5 h-3.5 rounded bg-sky-200 border-l-4 border-sky-600 inline-block" />
            In-House (Checked In)
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-900">
            <span className="w-3.5 h-3.5 rounded bg-amber-200 border-l-4 border-[color:var(--ds-accent,#C49A3A)] inline-block" />
            Confirmed Reservation
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-orange-900">
            <span className="w-3.5 h-3.5 rounded bg-orange-200 border-l-4 border-orange-600 inline-block" />
            Checking Out Today
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
            <span className="w-3.5 h-3.5 rounded bg-slate-200 border-l-4 border-slate-500 inline-block" />
            Checked Out (Completed)
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
            Dirty / Needs Cleaning
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
            Clean &amp; Guest Ready
          </span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* VIEW 1: FULL-WIDTH MONTHLY ROOM AVAILABILITY TIMELINE (TAPE CHART)    */}
      {/* ===================================================================== */}
      <MonthlyCalendar model={model} />

      {/* ===================================================================== */}
      {/* VIEW 2: DAILY OPERATIONAL ROOM AVAILABILITY & ROSTER VIEW             */}
      {/* ===================================================================== */}
      <DailyCalendar model={model} />

      {/* ===================================================================== */}
      {/* VIEW 3: SEASONAL RATES & PRICE OVERRIDES (Preserved Existing Feature) */}
      {/* ===================================================================== */}
      <PriceHistory model={model} />

      {/* ===================================================================== */}
      {/* MODAL A: UNALLOCATED BOOKINGS LIST & 1-CLICK ROOM ASSIGNMENT          */}
      {/* ===================================================================== */}
      <UnallocatedBookings model={model} />

      {/* ===================================================================== */}
      {/* MODAL B: NO-SHOW BOOKINGS & OVERDUE ARRIVALS LIST                     */}
      {/* ===================================================================== */}
      <NoShowBookings model={model} />

      {/* ===================================================================== */}
      {/* MODAL C: DRAG-AND-DROP ROOM & DATE REASSIGNMENT CONFIRMATION          */}
      {/* ===================================================================== */}
      <CalendarMoveConfirmation model={model} />

      {/* ===================================================================== */}
      {/* MODAL D: CLICK BOOKING BAR -> VIEW / EDIT / CHECK-IN / CHECK-OUT      */}
      {/* ===================================================================== */}
      <CalendarBookingDetails model={model} />

      {/* ===================================================================== */}
      {/* MODAL E: NEW RESERVATION / WALK-IN FROM CALENDAR CELL                 */}
      {/* ===================================================================== */}
      <CreateCalendarBooking model={model} />
    </div>
  );
}
