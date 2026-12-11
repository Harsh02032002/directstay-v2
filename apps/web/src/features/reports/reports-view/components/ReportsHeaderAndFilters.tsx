import React from 'react';
import { TrendingUp, Printer, ShieldAlert, FileSpreadsheet, GlassWater, Landmark, DollarSign, Clock, Receipt, Activity, CalendarDays, ChevronRight } from 'lucide-react';
import type { ReportType } from '../types';
import { useReportsView } from '../context';

export const ReportsHeaderAndFilters: React.FC = () => {
  const {
    reportType,
    setReportType,
    refTodayDate,
    setRefTodayDate,
    dateFilterPreset,
    setDateFilterPreset,
    customStartDate,
    setCustomStartDate,
    customEndDate,
    setCustomEndDate,
    excludedDates,
    setExcludedDates,
    taxMonth,
    setTaxMonth,
    setLedgerSearch,
    computedRangeStart,
    computedRangeEnd,
    datesInRange,
    selectedDates,
    toggleDateSelection,
    selectAllDates,
    deselectAllDates,
    handleExportPDF,
    handleExportExcel,
  } = useReportsView();
  return (
    <>
      {/* ----------------- BRANDING HEADER (PRINT ONLY) ----------------- */}
      <div className="hidden print:block mb-6 border-b-2 border-luxury-brown-900 pb-4">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-serif text-luxury-brown-900 font-bold tracking-tight">DirectStay Grand Resort</h1>
            <p className="text-[10px] uppercase font-mono tracking-widest text-luxury-gold-600 font-bold mt-1">Official Management Audit & Compliance Statement</p>
          </div>
          <div className="text-right text-[10px] font-mono text-gray-600">
            <p>System Time: {new Date().toLocaleString()}</p>
            <p>Audit Mode: Live Database Pull</p>
            <p>Audit Officer: Duty Manager</p>
          </div>
        </div>
      </div>

      {/* ----------------- TAB SELECTOR (NO PRINT) ----------------- */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center border-b border-luxury-beige-100 pb-4 no-print gap-4">
        <div>
          <span className="text-xs uppercase font-mono tracking-widest text-[color:var(--ds-accent-2,#C5A059)] font-bold block mb-1">DirectStay Financial Intelligence</span>
          <h1 className="text-2xl font-serif text-luxury-brown-950 font-semibold tracking-wide">Operations Audit & Compliance Reports</h1>
          <p className="text-xs text-luxury-brown-500">Examine daily ledger journals, audit night reconciliations, track pending guest payments, and download tax GST files.</p>
        </div>

        {/* Categories Scroller */}
        <div className="flex flex-wrap gap-1 p-1 bg-luxury-beige-100/60 rounded-xl max-w-full border">
          {[
            { id: 'dailyCollectionSheet', label: 'Daily Collection Sheet (Manager)', icon: FileSpreadsheet, color: 'text-amber-600', isHighlight: true },
            { id: 'cashReport', label: 'Daily Cash', icon: DollarSign, color: 'text-emerald-600' },
            { id: 'nightAudit', label: 'Night Audit', icon: Clock, color: 'text-indigo-600' },
            { id: 'pendingReport', label: 'Pending Dues', icon: ShieldAlert, color: 'text-rose-600' },
            { id: 'otaReport', label: 'OTA Payments', icon: Activity, color: 'text-blue-500' },
            { id: 'gstReport', label: 'GST Tax', icon: Receipt, color: 'text-amber-600' },
            { id: 'revenueReport', label: 'Revenue Journal', icon: TrendingUp, color: 'text-emerald-700' },
            { id: 'sarai', label: 'Police Sarai', icon: Landmark, color: 'text-luxury-brown-600' },
            { id: 'waterLogs', label: 'Water Logs', icon: GlassWater, color: 'text-sky-500' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setReportType(tab.id as ReportType);
                setLedgerSearch('');
              }}
              className={`px-3 py-2 text-[11px] font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                reportType === tab.id 
                  ? 'bg-luxury-brown-950 text-white font-bold shadow-xs' 
                  : 'text-luxury-brown-700 hover:bg-white/60'
              }`}
            >
              <tab.icon className={`w-3.5 h-3.5 ${reportType === tab.id ? 'text-luxury-gold-400' : tab.color}`} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ----------------- SYSTEM DATE TOGGLE & INFO (NO PRINT) ----------------- */}
      <div className="bg-luxury-beige-50/50 border border-luxury-beige-200 rounded-xl p-4 shadow-2xs flex flex-col md:flex-row justify-between items-start md:items-center gap-3 no-print">
        <div className="flex items-center gap-2.5">
          <CalendarDays className="w-5 h-5 text-luxury-gold-600" />
          <div className="text-xs">
            <p className="font-bold text-luxury-brown-950">Active Database Clock Reference</p>
            <p className="text-luxury-brown-500">All reports are generated based on this reference "Today" date.</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold text-luxury-brown-700 font-mono">Custom Ref:</span>
            <input
              type="date"
              value={refTodayDate}
              onChange={(e) => setRefTodayDate(e.target.value)}
              className="px-2.5 py-1.5 border border-luxury-brown-200 bg-white rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-luxury-gold-500"
            />
          </div>
        </div>
      </div>

      {/* ----------------- DYNAMIC FILTERS PANEL (NO PRINT) ----------------- */}
      <div className="bg-white border rounded-xl p-5 shadow-xs space-y-4 no-print">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          
          {/* Preset Buttons */}
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-500 block">Report Filter Preset</span>
            <div className="flex flex-wrap gap-1 bg-gray-100 p-0.5 rounded-lg border">
              {[
                { id: 'today', label: 'Today Only' },
                { id: 'yesterday', label: 'Yesterday' },
                { id: 'thisWeek', label: 'This Week' },
                { id: 'thisMonth', label: 'This Month' },
                { id: 'custom', label: 'Custom Date Range' }
              ].map(preset => (
                <button
                  key={preset.id}
                  onClick={() => {
                    setDateFilterPreset(preset.id as any);
                    setExcludedDates([]); // reset exclusions
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-all cursor-pointer ${
                    dateFilterPreset === preset.id
                      ? 'bg-white text-luxury-brown-950 font-bold shadow-xs border'
                      : 'text-gray-600 hover:text-luxury-brown-950'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Date-to-Date Range Inputs (Always visible so any report can be filtered & exported From Date to To Date) */}
          <div className="flex items-center gap-3 bg-luxury-beige-50 p-2.5 rounded-lg border border-luxury-gold-300/60">
            <div className="flex flex-col">
              <span className="text-[9px] uppercase font-mono font-bold text-luxury-brown-700">From Date</span>
              <input
                type="date"
                value={computedRangeStart}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomStartDate(val);
                  if (dateFilterPreset !== 'custom') {
                    setCustomEndDate(computedRangeEnd >= val ? computedRangeEnd : val);
                  } else if (customEndDate < val) {
                    setCustomEndDate(val);
                  }
                  setDateFilterPreset('custom');
                  setExcludedDates([]);
                }}
                className="px-2 py-1 border rounded-md text-xs font-mono bg-white focus:outline-none"
              />
            </div>
            <ChevronRight className="w-4 h-4 text-luxury-brown-400 mt-3" />
            <div className="flex flex-col">
              <span className="text-[9px] uppercase font-mono font-bold text-luxury-brown-700">To Date</span>
              <input
                type="date"
                value={computedRangeEnd}
                onChange={(e) => {
                  const val = e.target.value;
                  if (dateFilterPreset !== 'custom') {
                    setCustomStartDate(computedRangeStart <= val ? computedRangeStart : val);
                  } else if (customStartDate > val) {
                    setCustomStartDate(val);
                  }
                  setCustomEndDate(val);
                  setDateFilterPreset('custom');
                  setExcludedDates([]);
                }}
                className="px-2 py-1 border rounded-md text-xs font-mono bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* GST Specific selection */}
          {reportType === 'gstReport' && (
            <div className="flex flex-col bg-amber-50/50 p-2.5 rounded-lg border border-amber-100">
              <span className="text-[9px] uppercase font-mono text-amber-800 font-bold">Select Active Tax Filing Month</span>
              <input
                type="month"
                value={taxMonth}
                onChange={(e) => setTaxMonth(e.target.value)}
                className="px-2 py-1 border border-amber-200 bg-white rounded-md text-xs font-mono focus:outline-none mt-1"
              />
            </div>
          )}

          {/* Export Action Buttons */}
          <div className="flex items-center gap-2 self-stretch lg:self-auto">
            <button 
              onClick={handleExportPDF}
              className="flex-1 lg:flex-none px-4 py-2 border rounded-lg text-xs font-bold font-sans bg-white hover:bg-gray-50 flex items-center justify-center gap-1.5 transition-colors cursor-pointer border-luxury-brown-300 text-luxury-brown-900"
            >
              <Printer className="w-4 h-4 text-[#9E2A2B]" /> 
              Print PDF
            </button>
            <button 
              onClick={handleExportExcel}
              className="flex-1 lg:flex-none px-4 py-2 bg-luxury-brown-950 hover:bg-luxury-brown-800 text-white rounded-lg text-xs font-bold font-sans flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-luxury-gold-400" /> 
              Export Excel
            </button>
          </div>

        </div>

        {/* ----------------- MULTIPLE DATES SELECTOR / COMPLIANCE (NO PRINT) ----------------- */}
        <div className="border-t border-gray-100 pt-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-2">
            <div>
              <span className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-500 block">Select Multiple Dates to Include in Audit Report</span>
              <p className="text-[11px] text-luxury-brown-500">
                Currently analyzing <strong className="text-luxury-brown-950">{selectedDates.length} of {datesInRange.length}</strong> dates in range ({computedRangeStart} to {computedRangeEnd}).
              </p>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={selectAllDates}
                className="px-2 py-1 text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-800 font-mono rounded cursor-pointer"
              >
                ✓ Select All
              </button>
              <button 
                onClick={deselectAllDates}
                className="px-2 py-1 text-[10px] bg-slate-100 hover:bg-slate-200 text-slate-800 font-mono rounded cursor-pointer"
              >
                ✗ Deselect All
              </button>
            </div>
          </div>

          {/* Date Pills Scrolling Selection Wrapper */}
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 bg-luxury-brown-50/50 rounded-xl border border-luxury-brown-100 scrollbar">
            {datesInRange.map(date => {
              const isSelected = !excludedDates.includes(date);
              return (
                <button
                  key={date}
                  onClick={() => toggleDateSelection(date)}
                  className={`px-2.5 py-1 text-[10px] font-mono rounded-lg border transition-all flex items-center gap-1 cursor-pointer ${
                    isSelected 
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-bold' 
                      : 'bg-white border-gray-200 text-gray-400 font-medium hover:border-gray-300'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-emerald-500' : 'bg-gray-300'}`}></span>
                  {date}
                </button>
              );
            })}
          </div>
        </div>

      </div>
    </>
  );
};
