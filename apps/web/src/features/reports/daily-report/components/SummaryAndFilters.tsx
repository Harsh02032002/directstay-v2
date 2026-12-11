import React from 'react';
import { Calendar, Download, Printer, FileSpreadsheet, Search, TrendingUp } from 'lucide-react';
import { useDailyReport } from '../context';

type DatePreset = 'today' | 'singleDate' | 'thisWeek' | 'thisMonth' | 'custom';
type FilterDateType = 'checkin' | 'checkout' | 'stay';

export function SummaryAndFilters() {
  const { hotelSettings, refTodayDate, setRefTodayDate, datePreset, setDatePreset, singleDate, setSingleDate, customStartDate, setCustomStartDate, customEndDate, setCustomEndDate, filterDateType, setFilterDateType, searchTerm, setSearchTerm, bookingTypeFilter, setBookingTypeFilter, paymentMethodFilter, setPaymentMethodFilter, setCurrentPage, activeRange, aggregates, handlePrint, handleCSVExport, handleExcelExport } = useDailyReport();
  return (
    <>
      {/* ----------------- BRANDING HEADER (PRINT ONLY) ----------------- */}
      <div className="hidden print:block mb-6 border-b-2 border-luxury-brown-900 pb-4">
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-serif text-luxury-brown-900 font-bold tracking-tight">
              {hotelSettings?.name || 'GRAND PAVILION'}
            </h1>
            <p className="text-[10px] uppercase font-mono tracking-widest text-[color:var(--ds-accent-2,#C5A059)] font-bold mt-1">
              Official Daily Operations & Financial Audit Statement
            </p>
          </div>
          <div className="text-right text-[10px] font-mono text-gray-600">
            <p>Report Period: {activeRange.start} to {activeRange.end}</p>
            <p>Filter Criteria: {filterDateType.toUpperCase()} Date</p>
            <p>System Time: {new Date().toLocaleString()}</p>
            <p>Property Manager: Raghu Sir</p>
          </div>
        </div>
      </div>

      {/* ----------------- TITLE HEADER ----------------- */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center border-b border-luxury-beige-100 pb-4 no-print gap-4">
        <div>
          <span className="text-xs uppercase font-mono tracking-widest text-[color:var(--ds-accent-2,#C5A059)] font-bold block mb-1">
            DirectStay Business Intelligence
          </span>
          <h1 className="text-2xl font-serif text-luxury-brown-950 font-semibold tracking-wide">
            Daily Report Dashboard
          </h1>
          <p className="text-xs text-luxury-brown-500">
            Generate and audit professional financial registers, food sales, water logs, and multi-channel booking lists.
          </p>
        </div>

        {/* Global Reference Date Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-mono font-bold uppercase text-luxury-brown-500">Selected Date:</span>
            <input
              type="date"
              value={refTodayDate}
              onChange={(e) => {
                setRefTodayDate(e.target.value);
                setSingleDate(e.target.value);
              }}
              className="px-2.5 py-1.5 border border-luxury-brown-200 bg-white rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-luxury-gold-500"
            />
          </div>
        </div>
      </div>

      {/* ----------------- KPI REPORT CARDS (TOP SUMMARY) ----------------- */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 md:gap-4 no-print">
        <div className="bg-white border border-luxury-beige-200 p-4 rounded-xl shadow-2xs flex flex-col justify-between">
          <div className="text-gray-400 text-[10px] uppercase font-mono font-bold tracking-wider">
            Total Business
          </div>
          <div className="text-xl md:text-2xl font-bold font-serif text-luxury-brown-950 mt-1">
            ₹{Number(aggregates.totalBusiness || 0).toLocaleString()}
          </div>
          <div className="text-[9px] text-luxury-gold-600 font-mono mt-1 flex items-center gap-1 font-semibold">
            <TrendingUp className="w-3 h-3 text-luxury-gold-500" /> Revenue ledger
          </div>
        </div>

        <div className="bg-white border border-emerald-100 p-4 rounded-xl shadow-2xs flex flex-col justify-between">
          <div className="text-emerald-600 text-[10px] uppercase font-mono font-bold tracking-wider">
            Cash Received
          </div>
          <div className="text-xl md:text-2xl font-bold font-serif text-emerald-800 mt-1">
            ₹{Number(aggregates.totalCashReceived || 0).toLocaleString()}
          </div>
          <div className="text-[9px] text-gray-400 font-mono mt-1">
            In hand drawer cash
          </div>
        </div>

        <div className="bg-white border border-blue-100 p-4 rounded-xl shadow-2xs flex flex-col justify-between">
          <div className="text-blue-600 text-[10px] uppercase font-mono font-bold tracking-wider">
            UPI Received
          </div>
          <div className="text-xl md:text-2xl font-bold font-serif text-blue-800 mt-1">
            ₹{Number(aggregates.totalUPIReceived || 0).toLocaleString()}
          </div>
          <div className="text-[9px] text-gray-400 font-mono mt-1">
            Instant digital UPI bank
          </div>
        </div>

        <div className="bg-white border border-amber-100 p-4 rounded-xl shadow-2xs flex flex-col justify-between">
          <div className="text-amber-600 text-[10px] uppercase font-mono font-bold tracking-wider">
            Card & Bank
          </div>
          <div className="text-xl md:text-2xl font-bold font-serif text-amber-800 mt-1">
            ₹{(aggregates.totalCardReceived + aggregates.totalBankTransfer).toLocaleString()}
          </div>
          <div className="text-[9px] text-gray-400 font-mono mt-1">
            Credit cards / Bank transfers
          </div>
        </div>

        <div className="bg-[#9E2A2B]/5 border border-[#9E2A2B]/10 p-4 rounded-xl shadow-2xs flex flex-col justify-between col-span-2 md:col-span-1">
          <div className="text-[#9E2A2B] text-[10px] uppercase font-mono font-bold tracking-wider">
            Pending Balance
          </div>
          <div className="text-xl md:text-2xl font-bold font-serif text-[#9E2A2B] mt-1">
            ₹{Number(aggregates.totalPendingPayment || 0).toLocaleString()}
          </div>
          <div className="text-[9px] text-[#9E2A2B]/70 font-mono mt-1 font-semibold">
            Outstanding receivables
          </div>
        </div>
      </div>

      {/* ----------------- ADVANCE BOOKING SUMMARY CARDS ----------------- */}
      <div className="bg-luxury-beige-50/40 border border-luxury-gold-500/15 p-4 rounded-2xl space-y-3 no-print">
        <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-luxury-brown-700 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#9E2A2B]"></span>
          Advance Booking Financials
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          <div className="bg-white border border-luxury-beige-200/60 p-3 rounded-xl shadow-3xs flex flex-col justify-between">
            <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-luxury-brown-500">Total Advance Bookings</span>
            <span className="text-lg font-bold font-serif text-luxury-brown-900 mt-0.5">{aggregates.totalAdvanceBookingsCount}</span>
            <span className="text-[8px] text-luxury-brown-400 font-mono mt-0.5">Reservations count</span>
          </div>

          <div className="bg-white border border-emerald-100 p-3 rounded-xl shadow-3xs flex flex-col justify-between">
            <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-emerald-600">Advance Received</span>
            <span className="text-lg font-bold font-serif text-emerald-800 mt-0.5">₹{Number(aggregates.totalAdvanceAmountReceived || 0).toLocaleString()}</span>
            <span className="text-[8px] text-emerald-600 font-mono mt-0.5">Amount in bank</span>
          </div>

          <div className="bg-white border border-rose-100 p-3 rounded-xl shadow-3xs flex flex-col justify-between">
            <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-rose-600">Pending Advance</span>
            <span className="text-lg font-bold font-serif text-rose-800 mt-0.5">₹{Number(aggregates.pendingAdvanceAmount || 0).toLocaleString()}</span>
            <span className="text-[8px] text-rose-600 font-mono mt-0.5">Receivable balance</span>
          </div>

          <div className="bg-white border border-emerald-50 p-3 rounded-xl shadow-3xs flex flex-col justify-between">
            <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-emerald-700">Cash Received</span>
            <span className="text-lg font-bold font-serif text-emerald-800 mt-0.5">₹{Number(aggregates.advanceCashReceived || 0).toLocaleString()}</span>
            <span className="text-[8px] text-emerald-600/70 font-mono mt-0.5">Cash advance</span>
          </div>

          <div className="bg-white border border-blue-50 p-3 rounded-xl shadow-3xs flex flex-col justify-between">
            <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-blue-700">UPI Received</span>
            <span className="text-lg font-bold font-serif text-blue-800 mt-0.5">₹{Number(aggregates.advanceUPIReceived || 0).toLocaleString()}</span>
            <span className="text-[8px] text-blue-600/70 font-mono mt-0.5">UPI advance</span>
          </div>

          <div className="bg-white border border-amber-50 p-3 rounded-xl shadow-3xs flex flex-col justify-between">
            <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-amber-700">Card/Bank Received</span>
            <span className="text-lg font-bold font-serif text-amber-800 mt-0.5">₹{Number(aggregates.advanceCardBankReceived || 0).toLocaleString()}</span>
            <span className="text-[8px] text-amber-600/70 font-mono mt-0.5">Plastic/wire advance</span>
          </div>

          <div className="bg-luxury-brown-900 border border-luxury-gold-500/20 p-3 rounded-xl shadow-3xs flex flex-col justify-between col-span-2 sm:col-span-1">
            <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-luxury-gold-300">Total Advance Value</span>
            <span className="text-lg font-bold font-serif text-luxury-gold-100 mt-0.5">₹{Number(aggregates.totalAdvanceBookingValue || 0).toLocaleString()}</span>
            <span className="text-[8px] text-luxury-brown-300 font-mono mt-0.5">Sum of all bills</span>
          </div>
        </div>
      </div>

      {/* ----------------- FILTERS BAR (NO PRINT) ----------------- */}
      <div className="bg-white border rounded-2xl p-4 md:p-5 shadow-sm space-y-4 no-print">
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          
          {/* Preset Buttons */}
          <div className="lg:col-span-5 space-y-1">
            <label className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-500 block">
              Report Timeline Preset
            </label>
            <div className="flex flex-wrap gap-1 bg-gray-100 p-1 rounded-xl border">
              {[
                { id: 'today', label: 'Today' },
                { id: 'singleDate', label: 'Single Date' },
                { id: 'thisWeek', label: 'This Week' },
                { id: 'thisMonth', label: 'This Month' },
                { id: 'custom', label: 'Custom Range' }
              ].map(preset => (
                <button
                  key={preset.id}
                  onClick={() => {
                    setDatePreset(preset.id as DatePreset);
                    setCurrentPage(1);
                  }}
                  className={`flex-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    datePreset === preset.id
                      ? 'bg-white text-luxury-brown-950 font-bold shadow-xs border'
                      : 'text-gray-600 hover:text-luxury-brown-950'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Date Selectors */}
          <div className="lg:col-span-4">
            {datePreset === 'singleDate' && (
              <div className="space-y-1">
                <label className="text-[10px] uppercase font-mono text-gray-500 block font-bold">Select Date</label>
                <input
                  type="date"
                  value={singleDate}
                  onChange={(e) => {
                    setSingleDate(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 border rounded-xl text-xs font-mono bg-white focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                />
              </div>
            )}

            {datePreset === 'custom' && (
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-mono text-gray-500 block font-bold">Start Date</label>
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => {
                      setCustomStartDate(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-2 py-1.5 border rounded-xl text-xs font-mono bg-white focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-mono text-gray-500 block font-bold">End Date</label>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => {
                      setCustomEndDate(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full px-2 py-1.5 border rounded-xl text-xs font-mono bg-white focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {(datePreset === 'today' || datePreset === 'thisWeek' || datePreset === 'thisMonth') && (
              <div className="bg-luxury-beige-50/50 px-3 py-2.5 rounded-xl border border-dashed border-luxury-brown-100 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[9px] uppercase font-mono text-luxury-brown-400 block font-bold leading-none">
                    Calculated Range
                  </span>
                  <strong className="font-mono text-luxury-brown-900 block mt-0.5">
                    {activeRange.start} <span className="text-luxury-brown-400">to</span> {activeRange.end}
                  </strong>
                </div>
                <Calendar className="w-4 h-4 text-luxury-gold-600" />
              </div>
            )}
          </div>

          {/* Date Type Match Toggle */}
          <div className="lg:col-span-3 space-y-1">
            <label className="text-[10px] uppercase font-mono tracking-wider font-bold text-luxury-brown-500 block">
              Match Range By
            </label>
            <select
              value={filterDateType}
              onChange={(e) => {
                setFilterDateType(e.target.value as FilterDateType);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 border rounded-xl text-xs bg-white focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
            >
              <option value="checkin">Check-in Date</option>
              <option value="checkout">Check-out Date</option>
              <option value="stay">Active Stay Period</option>
            </select>
          </div>

        </div>

        {/* ----------------- SEARCH & SPECIALIZED DROPDOWN FILTERS ----------------- */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-3 border-t border-gray-100">
          
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search Guest, ID, Room, Owner..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 border rounded-xl text-xs bg-white focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
            />
          </div>

          <div>
            <select
              value={bookingTypeFilter}
              onChange={(e) => {
                setBookingTypeFilter(e.target.value as any);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 border rounded-xl text-xs bg-white focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
            >
              <option value="all">All Booking Types</option>
              <option value="Walk-in">Walk-in Desk</option>
              <option value="Advance">Advance reservation</option>
              <option value="OTA">OTA Channels</option>
            </select>
          </div>

          <div>
            <select
              value={paymentMethodFilter}
              onChange={(e) => {
                setPaymentMethodFilter(e.target.value as any);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 border rounded-xl text-xs bg-white focus:ring-1 focus:ring-luxury-gold-500 focus:outline-none"
            >
              <option value="all">All Payment Methods</option>
              <option value="Cash">Cash Ledger</option>
              <option value="UPI">UPI Digital</option>
              <option value="Card">Credit Card</option>
              <option value="Bank">Bank Transfer</option>
            </select>
          </div>

          {/* Export and Print Quick Actions */}
          <div className="flex gap-1">
            <button 
              onClick={handlePrint}
              className="flex-1 py-2 border rounded-xl text-xs font-bold font-sans bg-white hover:bg-gray-50 flex items-center justify-center gap-1 transition-colors border-luxury-brown-300 text-luxury-brown-900 cursor-pointer"
              title="Print PDF"
            >
              <Printer className="w-3.5 h-3.5 text-[#9E2A2B]" /> 
              <span>Print/PDF</span>
            </button>
            <button 
              onClick={handleCSVExport}
              className="px-2.5 border rounded-xl bg-white hover:bg-gray-50 flex items-center justify-center text-luxury-brown-800 transition-colors border-luxury-brown-300 cursor-pointer"
              title="Export CSV"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            </button>
            <button 
              onClick={handleExcelExport}
              className="px-2.5 bg-luxury-brown-950 hover:bg-luxury-brown-800 text-white rounded-xl flex items-center justify-center transition-colors cursor-pointer"
              title="Export Excel"
            >
              <Download className="w-4 h-4 text-luxury-gold-400" />
            </button>
          </div>

        </div>

      </div>
    </>
  );
}
