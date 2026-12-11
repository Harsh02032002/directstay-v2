import React from 'react';
import { Printer, Download, Calendar, ChevronLeft, ChevronRight, Search, FileSpreadsheet, Edit3, Check, DollarSign } from 'lucide-react';
import { getTodayIst, addDaysIst } from '@directstay/shared/dates/reportingDates';

const localTodayStr = () => getTodayIst();

export interface HeaderAndControlsProps {
  isRefreshing: boolean;
  handlePrint: () => void;
  handleDownloadExcel: () => void;
  handleDownloadCsv: () => void;
  isEditingCounter: boolean;
  setIsEditingCounter: (v: boolean) => void;
  dateMode: 'single' | 'range';
  setDateMode: (m: 'single' | 'range') => void;
  selectedDate: string;
  setSelectedDate: React.Dispatch<React.SetStateAction<string>>;
  fromDate: string;
  setFromDate: React.Dispatch<React.SetStateAction<string>>;
  toDate: string;
  setToDate: React.Dispatch<React.SetStateAction<string>>;
  handleShiftDate: (days: number) => void;
  formattedDisplayDate: string;
  searchTerm: string;
  setSearchTerm: (s: string) => void;
  openingBalance: number;
  setOpeningBalance: (n: number) => void;
  ownerHandover: number;
  setManualOwnerHandover: (n: number | null) => void;
  ownerName: string;
  activeExpenseNote: string;
  setCustomNote: (s: string) => void;
  handleSaveCounterState: () => void;
}

export function HeaderAndControls({
  isRefreshing, handlePrint, handleDownloadExcel, handleDownloadCsv,
  isEditingCounter, setIsEditingCounter, dateMode, setDateMode,
  selectedDate, setSelectedDate, fromDate, setFromDate, toDate, setToDate,
  handleShiftDate, formattedDisplayDate, searchTerm, setSearchTerm,
  openingBalance, setOpeningBalance, ownerHandover, setManualOwnerHandover,
  ownerName, activeExpenseNote, setCustomNote, handleSaveCounterState,
}: HeaderAndControlsProps) {
  return (
    <>
      {/* -------------------- Top Action & Date Bar (Light Luxury Header — Hidden in Print) -------------------- */}
      <div className="bg-gradient-to-br from-[#FFFDF9] via-[#FDF8EC] to-[#F8EED8] border border-[#E6D3A7] rounded-2xl p-5 md:p-6 shadow-sm space-y-5 text-[#1F2937] no-print">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div className="flex items-start gap-3.5">
            <span className="p-3 bg-gradient-to-br from-[color:var(--ds-accent-2,#DFB962)] to-[color:var(--ds-accent,#C49A3A)] rounded-2xl text-white shadow-sm shrink-0">
              <FileSpreadsheet className="w-6 h-6" />
            </span>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl md:text-2xl font-serif font-extrabold tracking-tight text-[#1F2937]">
                  Daily Reception Collection &amp; Settlement Sheet
                </h1>
                <span className="text-[10px] font-mono font-extrabold px-2.5 py-0.5 bg-[#F6E8C3] text-[color:var(--ds-accent-dark,#8B691E)] border border-[#DFC07A] rounded-full uppercase tracking-wider">
                  {isRefreshing ? 'Syncing…' : 'Official Audit Register'}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed max-w-2xl">
                Guest-by-guest room tariff, mode of payment (Cash, UPI, Bank), extra services, kitchen food settlement, and counter cash vault reconciliation.
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#D4A745] to-[#BE8F2E] hover:from-[#C49837] hover:to-[#A87D24] text-white text-xs font-extrabold rounded-xl shadow-sm transition-all cursor-pointer active:scale-98"
            >
              <Printer className="w-4 h-4" />
              <span>Print Landscape Sheet</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-extrabold rounded-xl shadow-2xs transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              <span>Export Excel (.xls)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white hover:bg-[#FDF8EC] text-[#263449] border border-[#DCCBA6] text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#B5822D]" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={() => setIsEditingCounter(!isEditingCounter)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold rounded-xl shadow-2xs border transition-all cursor-pointer ${
                isEditingCounter
                  ? 'bg-amber-100 text-amber-950 border-amber-400'
                  : 'bg-white hover:bg-amber-50 text-[color:var(--ds-accent-dark,#8B691E)] border-[#DFC07A]'
              }`}
            >
              <Edit3 className="w-4 h-4" />
              <span>{isEditingCounter ? 'Done Editing' : 'Edit Balances & Notes'}</span>
            </button>
          </div>
        </div>

        {/* Date Selector Row (Single Day + Date Range) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E6D3A7]/70">
          <div className="flex flex-wrap items-center gap-2">
            {/* Single Day / Date Range Mode Switch */}
            <div className="inline-flex items-center p-0.5 bg-white border border-[#DFC99B] rounded-xl shadow-2xs">
              <button
                type="button"
                onClick={() => setDateMode('single')}
                className={`px-3 py-1.5 text-[11px] font-mono font-bold rounded-lg transition-colors cursor-pointer ${
                  dateMode === 'single'
                    ? 'bg-[color:var(--ds-primary,#17120F)] text-[#F5D88A]'
                    : 'text-[#5A6B82] hover:text-[color:var(--ds-primary,#17120F)]'
                }`}
              >
                Single Day
              </button>
              <button
                type="button"
                onClick={() => {
                  setDateMode('range');
                  setFromDate((prev) => prev || selectedDate);
                  setToDate((prev) => prev || selectedDate);
                }}
                className={`px-3 py-1.5 text-[11px] font-mono font-bold rounded-lg transition-colors cursor-pointer ${
                  dateMode === 'range'
                    ? 'bg-[color:var(--ds-primary,#17120F)] text-[#F5D88A]'
                    : 'text-[#5A6B82] hover:text-[color:var(--ds-primary,#17120F)]'
                }`}
              >
                Date Range
              </button>
            </div>

            {dateMode === 'single' ? (
              <>
                <button
                  type="button"
                  onClick={() => handleShiftDate(-1)}
                  className="p-2 bg-white border border-[#DFC99B] hover:bg-[#FDF8EC] rounded-xl text-[#263449] shadow-2xs transition-colors cursor-pointer"
                  title="Previous Day"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div className="flex items-center gap-2 px-3.5 py-1.5 bg-white border border-[#DFC99B] rounded-xl shadow-2xs">
                  <Calendar className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" />
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="bg-transparent text-xs font-mono font-bold text-[#1F2937] focus:outline-none cursor-pointer"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleShiftDate(1)}
                  className="p-2 bg-white border border-[#DFC99B] hover:bg-[#FDF8EC] rounded-xl text-[#263449] shadow-2xs transition-colors cursor-pointer"
                  title="Next Day"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedDate(localTodayStr())}
                  className="px-3.5 py-2 text-xs font-mono font-bold bg-[#F6E8C3] hover:bg-[#EFE0B4] text-[color:var(--ds-accent-dark,#8B691E)] border border-[#DFC07A] rounded-xl transition-colors cursor-pointer shadow-2xs"
                >
                  Today
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#DFC99B] rounded-xl shadow-2xs">
                  <span className="text-[10px] font-mono font-bold uppercase text-[color:var(--ds-accent-dark,#8B691E)]">From</span>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="bg-transparent text-xs font-mono font-bold text-[#1F2937] focus:outline-none cursor-pointer"
                  />
                </div>
                <span className="text-xs font-bold text-[color:var(--ds-accent-dark,#8B691E)]">→</span>
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#DFC99B] rounded-xl shadow-2xs">
                  <span className="text-[10px] font-mono font-bold uppercase text-[color:var(--ds-accent-dark,#8B691E)]">To</span>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="bg-transparent text-xs font-mono font-bold text-[#1F2937] focus:outline-none cursor-pointer"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const t = localTodayStr();
                    setFromDate(addDaysIst(t, -6));
                    setToDate(t);
                  }}
                  className="px-3 py-2 text-[11px] font-mono font-bold bg-[#F6E8C3] hover:bg-[#EFE0B4] text-[color:var(--ds-accent-dark,#8B691E)] border border-[#DFC07A] rounded-xl transition-colors cursor-pointer shadow-2xs"
                >
                  Last 7 Days
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const t = localTodayStr();
                    setFromDate(`${t.slice(0, 7)}-01`);
                    setToDate(t);
                  }}
                  className="px-3 py-2 text-[11px] font-mono font-bold bg-white hover:bg-[#FDF8EC] text-[#263449] border border-[#DFC99B] rounded-xl transition-colors cursor-pointer shadow-2xs"
                >
                  This Month
                </button>
              </>
            )}
          </div>

          {/* Quick Search */}
          <div className="relative min-w-[240px] flex-1 sm:flex-initial">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search guest name or room..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full text-xs pl-9 pr-3 py-2 bg-white border border-[#DFC99B] rounded-xl focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)] focus:ring-2 focus:ring-[color:var(--ds-accent,#C49A3A)]/20 font-mono text-[#1F2937] placeholder-slate-400 shadow-2xs"
            />
          </div>
        </div>

        {/* Counter Edit Panel (Visible only when Editing) */}
        {isEditingCounter && (
          <div className="bg-white border border-[#DFC07A] p-4 rounded-xl space-y-3 shadow-xs animate-in fade-in duration-200">
            <h3 className="text-xs font-mono font-extrabold text-[color:var(--ds-accent-dark,#8B691E)] uppercase tracking-wider flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> Edit Cash Counter Balances &amp; Settlement Notes
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
              <div>
                <label className="text-[11px] text-slate-600 block mb-1 font-bold">
                  Opening Counter Balance (₹)
                </label>
                <input
                  type="number"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(Number(e.target.value) || 0)}
                  className="w-full p-2.5 bg-[#FDFBF7] border border-[#DCE3EC] rounded-lg font-bold text-[#1F2937] focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)]"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-600 block mb-1 font-bold">
                  Cash Taken by {ownerName} (₹)
                </label>
                <input
                  type="number"
                  value={ownerHandover}
                  onChange={(e) => setManualOwnerHandover(e.target.value === '' ? 0 : Number(e.target.value) || 0)}
                  className="w-full p-2.5 bg-[#FDFBF7] border border-[#DCE3EC] rounded-lg font-bold text-[#1F2937] focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)]"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-600 block mb-1 font-bold">
                  Daily Expense / Handover Note
                </label>
                <input
                  type="text"
                  placeholder={`e.g. 8,500 - CASH TAKEN BY ${ownerName.toUpperCase()}`}
                  value={activeExpenseNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  className="w-full p-2.5 bg-[#FDFBF7] border border-[#DCE3EC] rounded-lg font-mono text-xs uppercase text-[#1F2937] focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)]"
                />
              </div>
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={handleSaveCounterState}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <Check className="w-4 h-4" />
                <span>Save Balances for {formattedDisplayDate}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
