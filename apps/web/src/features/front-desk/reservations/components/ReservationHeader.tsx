import React from 'react';
import { Plus, FileText, Printer, Calendar, FileSpreadsheet } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function ReservationHeader({ model }: { model: ScreenModel }) {
  const {
    segmentFilter, totalItems, setSegmentFilter, setStatusFilter, handleNewBookingClick, onOpenCalendar,
    handleExportExcel, handlePrintReservationsList, handlePrintBlankGrc,
  } = model;

  return (
    <>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-1 no-print">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-serif text-luxury-brown-950 font-bold tracking-tight">
              {segmentFilter === 'Event / Banquet'
                ? 'Event & Banquet Bookings'
                : segmentFilter === 'Group'
                ? 'Group Bookings'
                : 'Reservations List'}
            </h1>
            <span
              className={`text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
                segmentFilter === 'Event / Banquet'
                  ? 'bg-purple-50 text-purple-800 border-purple-200'
                  : 'bg-[#FBF4E0] text-[color:var(--ds-accent-dark,#8B691E)] border-[color:var(--ds-accent,#C49A3A)]/40'
              }`}
            >
              {totalItems}{' '}
              {segmentFilter === 'Event / Banquet'
                ? totalItems === 1
                  ? 'Event Booking'
                  : 'Event Bookings'
                : totalItems === 1
                ? 'Reservation'
                : 'Reservations'}
            </span>
            {segmentFilter !== 'All' && (
              <button
                type="button"
                onClick={() => {
                  setSegmentFilter('All');
                  setStatusFilter('All');
                }}
                className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 cursor-pointer"
              >
                Show All Reservations
              </button>
            )}
          </div>
          <p className="text-xs text-luxury-brown-500 mt-0.5">
            {segmentFilter === 'Event / Banquet'
              ? 'Banquet halls, weddings, conferences & multi-room event blocks (upcoming & active in-house) synced live with Folio'
              : 'Individual, Group, Event / Banquet, Corporate, Walk-in, OTA & Travel Agent bookings synced live with Stay Overview & Folio'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleNewBookingClick}
            className="px-4 py-2 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#b0882e] text-[color:var(--ds-primary,#17120F)] font-bold rounded-xl text-xs sm:text-sm transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>
              {segmentFilter === 'Event / Banquet'
                ? 'New Event Booking'
                : segmentFilter === 'Group'
                ? 'New Group Booking'
                : 'New Reservation'}
            </span>
          </button>

          {onOpenCalendar && (
            <button
              type="button"
              onClick={onOpenCalendar}
              className="px-3 py-2 bg-white hover:bg-[#FFFDF7] text-luxury-brown-900 border border-luxury-brown-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
              title="Open Stay Overview Timeline"
            >
              <Calendar className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
              <span className="hidden sm:inline">Stay Overview</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportExcel}
            className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
            title="Export filtered reservations to Excel (.csv)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>Excel</span>
          </button>

          <button
            type="button"
            onClick={handlePrintReservationsList}
            className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
            title="Print Reservations List"
          >
            <Printer className="w-3.5 h-3.5 text-slate-600" />
            <span>Print</span>
          </button>

          <button
            type="button"
            onClick={handlePrintBlankGrc}
            className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
            title="Print Blank Guest Registration Card (GRC)"
          >
            <FileText className="w-3.5 h-3.5 text-[color:var(--ds-accent-dark,#8B691E)]" />
            <span>Blank GRC</span>
          </button>
        </div>
      </div>
    </>
  );
}
