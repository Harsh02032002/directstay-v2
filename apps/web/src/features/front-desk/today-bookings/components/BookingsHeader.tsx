import React from 'react';
import { Clock } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function BookingsHeader({ model }: { model: ScreenModel }) {
  const {
    setDateFilterType, dateFilterType, bookings, filterSingleDate, setFilterSingleDate, filterStartDate,
    setFilterStartDate, filterEndDate, setFilterEndDate, todayStr,
  } = model;

  return (
    <>
      <div className="border-b border-luxury-brown-100 pb-4 flex flex-col md:flex-row justify-between items-start md:items-center no-print">
        <div>
          <span className="text-xs font-mono uppercase tracking-widest text-[color:var(--ds-accent-2,#C5A059)] font-bold block mb-1">
            Real-Time PMS Booking Desk
          </span>
          <h1 className="text-2xl font-serif text-luxury-brown-950 font-semibold tracking-wide flex items-center gap-2">
            Today's Front Office Desk
          </h1>
          <p className="text-xs text-luxury-brown-500">
            Automatically display and manage all advance bookings, live checked-in suites, and historical checkouts
          </p>
        </div>
        <div className="mt-2 md:mt-0 flex flex-wrap items-center gap-2">
          {/* Full Date-Wise Filter Control */}
          <div className="flex flex-wrap items-center gap-1.5 bg-luxury-beige-50 p-1.5 rounded-xl border border-luxury-brown-200 text-xs font-mono">
            <span className="text-[10.5px] font-bold text-luxury-brown-700 uppercase px-1">
              Date Filter:
            </span>
            <button
              type="button"
              onClick={() => setDateFilterType('All')}
              className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                dateFilterType === 'All'
                  ? 'bg-[color:var(--ds-primary,#17120F)] text-[#E5C378] shadow-2xs'
                  : 'text-luxury-brown-700 hover:bg-amber-100/60'
              }`}
            >
              All ({bookings.length})
            </button>
            <button
              type="button"
              onClick={() => setDateFilterType('Today')}
              className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                dateFilterType === 'Today'
                  ? 'bg-[color:var(--ds-primary,#17120F)] text-[#E5C378] shadow-2xs'
                  : 'text-luxury-brown-700 hover:bg-amber-100/60'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setDateFilterType('Yesterday')}
              className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                dateFilterType === 'Yesterday'
                  ? 'bg-[color:var(--ds-primary,#17120F)] text-[#E5C378] shadow-2xs'
                  : 'text-luxury-brown-700 hover:bg-amber-100/60'
              }`}
            >
              Yesterday
            </button>
            <button
              type="button"
              onClick={() => setDateFilterType('Date')}
              className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                dateFilterType === 'Date'
                  ? 'bg-[color:var(--ds-primary,#17120F)] text-[#E5C378] shadow-2xs'
                  : 'text-luxury-brown-700 hover:bg-amber-100/60'
              }`}
            >
              Pick Date
            </button>
            <button
              type="button"
              onClick={() => setDateFilterType('This Month')}
              className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                dateFilterType === 'This Month'
                  ? 'bg-[color:var(--ds-primary,#17120F)] text-[#E5C378] shadow-2xs'
                  : 'text-luxury-brown-700 hover:bg-amber-100/60'
              }`}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => setDateFilterType('Range')}
              className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                dateFilterType === 'Range'
                  ? 'bg-[color:var(--ds-primary,#17120F)] text-[#E5C378] shadow-2xs'
                  : 'text-luxury-brown-700 hover:bg-amber-100/60'
              }`}
            >
              From → To
            </button>

            {dateFilterType === 'Date' && (
              <input
                type="date"
                value={filterSingleDate}
                onChange={(e) => setFilterSingleDate(e.target.value)}
                className="px-2 py-0.5 ml-1 border border-luxury-brown-300 rounded text-xs bg-white text-luxury-brown-900 font-bold"
              />
            )}

            {dateFilterType === 'Range' && (
              <div className="flex items-center gap-1 ml-1">
                <input
                  type="date"
                  value={filterStartDate}
                  onChange={(e) => setFilterStartDate(e.target.value)}
                  className="px-2 py-0.5 border border-luxury-brown-300 rounded text-xs bg-white text-luxury-brown-900"
                />
                <span className="text-luxury-brown-500">→</span>
                <input
                  type="date"
                  value={filterEndDate}
                  onChange={(e) => setFilterEndDate(e.target.value)}
                  className="px-2 py-0.5 border border-luxury-brown-300 rounded text-xs bg-white text-luxury-brown-900"
                />
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-luxury-brown-500 bg-luxury-beige-50 px-3 py-1.5 rounded-lg border border-luxury-gold-500/10 font-mono">
            <Clock className="w-3.5 h-3.5 text-luxury-gold-500 animate-spin-slow" />
            <span>Operational Clock: <strong>{todayStr} (12:00 PM)</strong></span>
          </div>
        </div>
      </div>
    </>
  );
}
