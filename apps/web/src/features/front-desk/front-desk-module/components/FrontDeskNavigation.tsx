import React from 'react';
import { Plus, CheckCircle2, UserCheck } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function FrontDeskNavigation({ model }: { model: ScreenModel }) {
  const {
    setEditingId, onSubTabChange, lifecycleBanner, setLifecycleBanner,
  } = model;

  return (
    <>
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3.5 sm:space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              Front Desk — Complete Booking-to-Checkout Guest Lifecycle
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Advance Reservation → Pre-Arrival → Check-In & GRC → In-House & 12:00 PM Daily Stay Prompt → Split-Payment Checkout → Housekeeping Turnaround
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0 w-full md:w-auto">
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                onSubTabChange('reservations');
                setTimeout(() => {
                  document.getElementById('frontdesk-booking-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 80);
              }}
              className="px-3 sm:px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Advance Booking</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                onSubTabChange('walkin');
                setTimeout(() => {
                  document.getElementById('frontdesk-booking-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 80);
              }}
              className="px-3 sm:px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Walk-In Booking</span>
            </button>
          </div>
        </div>

        {lifecycleBanner && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2 text-xs text-emerald-900 font-bold">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{lifecycleBanner}</span>
            </span>
            <button
              type="button"
              onClick={() => setLifecycleBanner(null)}
              className="text-emerald-700 hover:underline text-[11px] whitespace-nowrap shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>
    </>
  );
}
