import React from 'react';
import { Download, Printer, Calendar, Search, ArrowLeft, Star } from 'lucide-react';
import { REPORT_VIEW_TITLES } from '../../reportsCatalog';
import { formatDdmmyyyy } from '@directstay/shared/dates/reportingDates';
import { useReportsModule } from '../context';

export const ReportsModuleHeader: React.FC = () => {
  const {
    onSubTabChange,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    activeDatePreset,
    setActiveDatePreset,
    searchQuery,
    setSearchQuery,
    favouriteIds,
    handleToggleFavourite,
    currentTab,
    currentReportEntry,
    handleSetToday,
    handleSetYesterday,
    handleSetLast7Days,
    handleSetThisMonth,
    handleSetAllTime,
    handleResetToToday,
    handleExportCurrentReport,
  } = useReportsModule();
  return (
    <>
      {/* Report breadcrumb: back to Reports & Graphs + favourite toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 no-print">
        <button
          type="button"
          onClick={() => onSubTabChange('dashboard')}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-amber-400 hover:bg-amber-50 text-xs font-bold text-slate-800 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          All Reports
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-bold text-slate-900 truncate">
            {REPORT_VIEW_TITLES[currentTab] || currentTab}
          </span>
          {currentReportEntry && (
            <button
              type="button"
              onClick={() => handleToggleFavourite(currentReportEntry.id)}
              className="p-1.5 rounded-lg hover:bg-amber-50 cursor-pointer"
              title={
                favouriteIds.includes(currentReportEntry.id)
                  ? 'Remove from favourite reports'
                  : 'Add to favourite reports'
              }
              aria-pressed={favouriteIds.includes(currentReportEntry.id)}
            >
              <Star
                className={`w-4 h-4 ${
                  favouriteIds.includes(currentReportEntry.id)
                    ? 'fill-amber-400 text-amber-500'
                    : 'text-slate-400'
                }`}
              />
            </button>
          )}
        </div>
      </div>

      {/* Header & Date-to-Date Filter (Daily Collection Sheet has its own dedicated single-date toolbar & Excel export) */}
      {currentTab !== 'daily_collection_sheet' && (
      <div className="bg-white p-3.5 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3.5 sm:space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 sm:gap-4">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              Audits, Lifecycle MIS & Statutory Compliance Reports
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              All 9 Guest Lifecycle Reports + Financial Registers, Night Audit Flash, 5% GSTR-1 & Police Sarai C-Form
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 sm:gap-2.5 w-full lg:w-auto">
            {/* Search within this report */}
            <div className="relative w-full sm:w-52">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search guest, booking, room..."
                className="w-full pl-8 pr-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] sm:text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-amber-500"
                aria-label="Search within report"
              />
            </div>

            {/* Quick Date Presets (IST Real-Time) */}
            <div className="flex flex-wrap items-center justify-between sm:justify-start gap-1 bg-slate-100 p-1 rounded-xl text-[11px] sm:text-xs font-bold text-slate-700 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleSetToday}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0 ${
                  activeDatePreset === 'today' ? 'bg-amber-500 text-white shadow-2xs font-extrabold' : 'hover:bg-white text-slate-700'
                }`}
                title="Filter for today (IST)"
              >
                Today
              </button>
              <button
                type="button"
                onClick={handleSetYesterday}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0 ${
                  activeDatePreset === 'yesterday' ? 'bg-amber-500 text-white shadow-2xs font-extrabold' : 'hover:bg-white text-slate-700'
                }`}
                title="Filter for yesterday (IST)"
              >
                Yesterday
              </button>
              <button
                type="button"
                onClick={handleSetLast7Days}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0 ${
                  activeDatePreset === 'last7days' ? 'bg-amber-500 text-white shadow-2xs font-extrabold' : 'hover:bg-white text-slate-700'
                }`}
                title="Filter for last 7 days"
              >
                Last 7 Days
              </button>
              <button
                type="button"
                onClick={handleSetThisMonth}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0 ${
                  activeDatePreset === 'thisMonth' ? 'bg-amber-500 text-white shadow-2xs font-extrabold' : 'hover:bg-white text-slate-700'
                }`}
                title="Filter for entire current month"
              >
                This Month
              </button>
              <button
                type="button"
                onClick={handleSetAllTime}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer shrink-0 ${
                  activeDatePreset === 'allTime' ? 'bg-amber-500 text-white shadow-2xs font-extrabold' : 'hover:bg-white text-slate-700'
                }`}
                title="Show all records without date bounds"
              >
                All Time
              </button>
              <button
                type="button"
                onClick={handleResetToToday}
                className="px-2 py-1 rounded-lg hover:bg-white text-amber-800 text-[10px] font-extrabold transition cursor-pointer shrink-0 border border-amber-200/60"
                title="Reset date filter back to today"
              >
                Reset to Today
              </button>
            </div>

            {/* Date-to-Date Pickers (DD-MM-YYYY format aware) */}
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-start gap-1.5 sm:gap-2 bg-slate-50 border border-slate-200 rounded-xl px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs w-full sm:w-auto">
              <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setActiveDatePreset('custom');
                }}
                className="bg-transparent font-semibold text-slate-800 focus:outline-none min-w-0"
                title={`From Date: ${formatDdmmyyyy(fromDate)}`}
              />
              <span className="text-slate-400 font-bold">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setActiveDatePreset('custom');
                }}
                className="bg-transparent font-semibold text-slate-800 focus:outline-none min-w-0"
                title={`To Date: ${formatDdmmyyyy(toDate)}`}
              />
              <span className="hidden xl:inline text-[10px] font-mono text-slate-500 font-bold bg-white px-1.5 py-0.5 rounded border border-slate-200">
                {formatDdmmyyyy(fromDate)} → {formatDdmmyyyy(toDate)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 sm:px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>Print Register</span>
              </button>

              <button
                type="button"
                onClick={handleExportCurrentReport}
                className="px-3 sm:px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] sm:text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Export CSV / Excel</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      )}
    </>
  );
};
