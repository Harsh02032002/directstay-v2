import React from 'react';
import { formatDdmmyyyy } from '@directstay/shared/dates/reportingDates';
import { CheckCircle } from 'lucide-react';
import { useFinanceModule } from '../context';

export const FinanceModuleHeader: React.FC = () => {
  const {
    onSubTabChange,
    datePreset,
    setDatePreset,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    applyDatePreset,
    toastMsg,
    setToastMsg,
  } = useFinanceModule();
  return (
    <>
      {/* Toast Banner */}
      {toastMsg && (
        <div className="bg-slate-900 text-amber-300 px-5 py-3 rounded-2xl border border-amber-500/40 shadow-xl flex items-center justify-between text-xs font-bold animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toastMsg}</span>
          </div>
          <button
            onClick={() => setToastMsg(null)}
            className="text-slate-400 hover:text-white font-bold ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* Module Title, Global Date Filter & Action Quick Buttons */}
      <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3.5 sm:space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
              <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-amber-700 truncate">
                DirectStay Financial Management & Accounting Hub
              </span>
            </div>
            <h1 className="text-lg sm:text-xl md:text-2xl font-serif font-bold text-slate-900 mt-1 leading-snug">
              Integrated Hotel Accounting, Cashbook, Vouchers & P&L Engine
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Live double-entry hotel financial management — Front Desk Advances, POS Inflows, Vendor Bills, Petty Cash Imprest, Owner Capital & Night Shift Cash Handover
            </p>
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0 w-full md:w-auto">
            <button
              onClick={() => onSubTabChange('income')}
              className="px-3 sm:px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] sm:text-xs font-bold shadow-sm transition cursor-pointer flex items-center justify-center"
            >
              + Misc Income
            </button>
            <button
              onClick={() => onSubTabChange('expenses')}
              className="px-3 sm:px-3.5 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-[11px] sm:text-xs font-bold shadow-sm transition cursor-pointer flex items-center justify-center"
            >
              + Extra Expense
            </button>
            <button
              onClick={() => onSubTabChange('vendors')}
              className="px-3 sm:px-3.5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] sm:text-xs font-bold shadow-sm transition cursor-pointer flex items-center justify-center"
            >
              + Vendor Bill
            </button>
            <button
              onClick={() => onSubTabChange('daily_closing')}
              className="px-3 sm:px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 text-[11px] sm:text-xs font-bold shadow-sm transition cursor-pointer flex items-center justify-center"
            >
              Shift Closing
            </button>
          </div>
        </div>

        {/* GLOBAL DATE FILTER BAR FOR ALL FINANCE MENUS & SUBMENUS (IST Default: Today) */}
        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 mr-1">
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
                onClick={() => applyDatePreset(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  datePreset === p.id
                    ? 'bg-slate-900 text-amber-400 shadow-xs'
                    : 'bg-white hover:bg-amber-100/80 text-slate-700 border border-amber-200/80'
                }`}
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => applyDatePreset('today')}
              className="px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold text-amber-900 bg-amber-100/80 hover:bg-amber-200/80 border border-amber-300 transition cursor-pointer ml-1"
              title="Reset back to today's date"
            >
              Reset to Today
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[11px] font-bold text-slate-600">From → To:</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setDatePreset('custom');
                setFromDate(e.target.value);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white font-bold text-slate-800 text-xs"
              title={`From: ${formatDdmmyyyy(fromDate)}`}
            />
            <span className="text-slate-400 font-bold">→</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setDatePreset('custom');
                setToDate(e.target.value);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white font-bold text-slate-800 text-xs"
              title={`To: ${formatDdmmyyyy(toDate)}`}
            />
            {fromDate && toDate && (
              <span className="text-[10px] font-mono text-slate-600 font-bold bg-white px-2 py-1 rounded border border-amber-200">
                {formatDdmmyyyy(fromDate)} → {formatDdmmyyyy(toDate)}
              </span>
            )}
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => applyDatePreset('all')}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold text-[11px] cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

    </>
  );
};
