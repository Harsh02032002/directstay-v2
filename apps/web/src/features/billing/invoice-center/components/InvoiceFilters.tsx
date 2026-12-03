import React from 'react';
import { Building2, FilePlus2, Calendar } from 'lucide-react';
import type { InvoiceCenterModel } from '../hooks/useInvoiceCenter';

export default function InvoiceFilters({ model }: { model: InvoiceCenterModel }) {
  const {
    settings, effectiveSubTab, onSubTabChange, allFolioInvoices, applyDatePreset, datePreset, fromDate,
    setDatePreset, setFromDate, toDate, setToDate,
  } = model;

  return (
    <>
      {/* Header & Prominent Date-Wise Filter Bar */}
      <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3.5 sm:space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              GST Invoice & Folio Billing Center
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Room GST: <strong>{settings.roomGstRate}%</strong> • F&B GST:{' '}
              <strong>{settings.foodGstRate}%</strong> • GST Prefix:{' '}
              <strong>{settings.invoiceNumbering?.gstPrefix || settings.invoicePrefix}</strong> • Non-GST Prefix:{' '}
              <strong>{settings.invoiceNumbering?.nonGstPrefix || 'BOS'}</strong> (Profile Settings → Tax Setup)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {effectiveSubTab === 'create' || effectiveSubTab === 'corporate' ? (
              <button
                type="button"
                onClick={() => onSubTabChange('all')}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition cursor-pointer"
              >
                ← Back to All Invoices
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => onSubTabChange('corporate')}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                effectiveSubTab === 'corporate'
                  ? 'bg-slate-900 text-amber-400 shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 text-blue-600" />
              <span>B2B Corporate GST</span>
            </button>

            <button
              type="button"
              onClick={() => onSubTabChange('create')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                effectiveSubTab === 'create'
                  ? 'bg-amber-600 text-slate-950 shadow-sm'
                  : 'bg-amber-500 hover:bg-amber-600 text-slate-950 shadow-xs'
              }`}
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>+ Generate New Invoice</span>
            </button>
          </div>
        </div>

        {/* PROMINENT DATE-WISE FILTER BAR */}
        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1 mr-1">
              <Calendar className="w-3.5 h-3.5" />
              Date Filter:
            </span>
            {(
              [
                { id: 'all', label: `All Dates (${allFolioInvoices.length})` },
                { id: 'today', label: 'Today' },
                { id: 'yesterday', label: 'Yesterday' },
                { id: 'this_week', label: 'This Week' },
                { id: 'this_month', label: 'This Month' },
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
}
