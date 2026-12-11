import React from 'react';
import { Download, UserPlus } from 'lucide-react';
import { SUB_TABS } from '../shared';
import { useHousekeepingModule } from '../context';

export const Part1Section: React.FC = () => {
  const {
    onSubTabChange,
    autoMarkDirtyOnCheckout,
    onToggleAutoMarkDirty,
    datePreset,
    setDatePreset,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    applyDatePreset,
    openBulkAssignModal,
    handleExportCsv,
    normalizedSub,
  } = useHousekeepingModule();
  return (
    <>
{/* ===================================================================== */}
{/* TOP HEADER BAR: TITLE, SUB-TABS, EXPORT CSV & "+ ASSIGN STAFF"        */}
{/* ===================================================================== */}
<div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/90 shadow-xs space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Housekeeping</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time Room Turnaround • Dirty → Cleaning in Progress → Inspection → Clean/Ready • Front Office Synced
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onToggleAutoMarkDirty && (
              <button
                type="button"
                onClick={() => onToggleAutoMarkDirty(!autoMarkDirtyOnCheckout)}
                title="Automatically mark rooms Dirty and queue cleaning when a guest checks out"
                className={`px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  autoMarkDirtyOnCheckout
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    autoMarkDirtyOnCheckout ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
                <span>Auto-Dirty on Checkout: {autoMarkDirtyOnCheckout ? 'ON' : 'OFF'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs inline-flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-600" />
              <span>Export</span>
            </button>

            <button
              type="button"
              onClick={openBulkAssignModal}
              className="px-4 py-2 rounded-xl bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#b0882e] text-[color:var(--ds-primary,#17120F)] font-extrabold text-xs inline-flex items-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Assign Staff</span>
            </button>
          </div>
        </div>

        {/* Sub-Navigation Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          {SUB_TABS.map((t) => {
            const isActive = normalizedSub === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSubTabChange(t.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-amber-400 shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Date Filter Bar (Asia/Kolkata timezone, Default: Today) */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 font-mono mr-1">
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
                    : 'bg-slate-100 hover:bg-amber-100/80 text-slate-700 border border-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setDatePreset('custom');
                setFromDate(e.target.value);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white font-bold text-slate-800 text-xs"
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
            />
            <button
              type="button"
              onClick={() => applyDatePreset('today')}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold text-[11px] cursor-pointer"
            >
              Reset to Today
            </button>
          </div>
        </div>
      </div>
{/* ===================================================================== */}
{/* MAIN HOUSEKEEPING BOARD, TABLE & BY-ATTENDANT WORKSPACE               */}
{/* ===================================================================== */}
    </>
  );
};
