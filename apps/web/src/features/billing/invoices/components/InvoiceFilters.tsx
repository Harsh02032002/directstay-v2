import React from 'react';
import { Search } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function InvoiceFilters({ model }: { model: ScreenModel }) {
  const {
    search, setSearch, filteredInvoices, invoices, setInvoiceCategoryFilter, invoiceCategoryFilter,
    setDateFilterType, dateFilterType, filterStartDate, setFilterStartDate, filterEndDate,
    setFilterEndDate,
  } = model;

  return (
    <>
      <div className="bg-white border border-luxury-brown-200/50 rounded-xl p-4 shadow-xs space-y-3 no-print">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-3 w-4 h-4 text-luxury-brown-400" />
            <input
              type="text"
              placeholder="Search invoice number, room number, guest name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-luxury-brown-200 rounded-lg text-sm focus:outline-none focus:border-[color:var(--ds-accent-2,#C5A059)] text-luxury-brown-905"
            />
          </div>

          <div className="md:col-span-2 flex items-center justify-end font-mono text-xs text-luxury-brown-500">
            Total of {filteredInvoices.length} matched invoice(s) ({invoices.length} total in system).
          </div>
        </div>

        {/* Sub-Category Filter Badges */}
        <div className="flex items-center gap-2 pt-2 border-t border-luxury-brown-100 flex-wrap">
          <span className="text-[11px] font-mono text-luxury-brown-500 font-bold uppercase mr-1">Filter Invoices:</span>
          <button
            onClick={() => setInvoiceCategoryFilter('All')}
            className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
              invoiceCategoryFilter === 'All'
                ? 'bg-luxury-brown-950 text-luxury-gold-400 shadow-xs'
                : 'bg-luxury-beige-50 text-luxury-brown-700 hover:bg-luxury-beige-100 border border-luxury-brown-200'
            }`}
          >
            All Invoices ({invoices.length})
          </button>
          <button
            onClick={() => setInvoiceCategoryFilter('Booking')}
            className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
              invoiceCategoryFilter === 'Booking'
                ? 'bg-luxury-gold-500 text-luxury-brown-950 shadow-xs'
                : 'bg-luxury-beige-50 text-luxury-brown-700 hover:bg-luxury-beige-100 border border-luxury-brown-200'
            }`}
          >
            Booking Invoices ({invoices.filter(i => i.invoiceType === 'Booking Invoice' && !i.isSuperseded && i.invoiceStatus !== 'Superseded').length})
          </button>
          <button
            onClick={() => setInvoiceCategoryFilter('Checkout')}
            className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
              invoiceCategoryFilter === 'Checkout'
                ? 'bg-luxury-brown-950 text-luxury-gold-400 shadow-xs'
                : 'bg-luxury-beige-50 text-luxury-brown-700 hover:bg-luxury-beige-100 border border-luxury-brown-200'
            }`}
          >
            Checkout Invoices ({invoices.filter(i => i.invoiceType !== 'Booking Invoice' && !i.isSuperseded && i.invoiceStatus !== 'Superseded').length})
          </button>
          <button
            onClick={() => setInvoiceCategoryFilter('Due')}
            className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
              invoiceCategoryFilter === 'Due'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
            }`}
          >
            Balance Due ({invoices.filter(i => !i.isPaid && !i.isSuperseded && i.invoiceStatus !== 'Superseded').length})
          </button>
          <button
            onClick={() => setInvoiceCategoryFilter('Superseded')}
            className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
              invoiceCategoryFilter === 'Superseded'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
            }`}
          >
            Superseded ({invoices.filter(i => i.isSuperseded || i.invoiceStatus === 'Superseded').length})
          </button>
        </div>

        {/* Date-Wise Filter Row (All, Today, Yesterday, This Month, From -> To Date) */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2.5 pt-2.5 border-t border-luxury-brown-100 text-xs flex-wrap">
          <span className="text-[11px] font-mono text-luxury-brown-500 font-bold uppercase mr-1">
            Date-Wise Filter:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {([
              ['All', 'All'],
              ['Today', 'Today'],
              ['Yesterday', 'Yesterday'],
              ['This Month', 'This Month'],
              ['Range', 'From → To Date'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDateFilterType(key)}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border transition-all cursor-pointer ${
                  dateFilterType === key
                    ? 'bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent-light,#E0BD6B)] border-[color:var(--ds-primary,#17120F)] shadow-xs'
                    : 'bg-white text-luxury-brown-700 border-luxury-brown-200 hover:bg-luxury-beige-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {dateFilterType === 'Range' && (
            <div className="flex items-center flex-wrap gap-2 bg-luxury-beige-50 border border-luxury-brown-200 px-2.5 py-1.5 rounded-lg">
              <span className="text-luxury-brown-600 font-semibold">From:</span>
              <input
                type="date"
                value={filterStartDate}
                onChange={e => setFilterStartDate(e.target.value)}
                className="px-2 py-1 border border-luxury-brown-200 rounded bg-white text-luxury-brown-900 font-mono text-xs"
              />
              <span className="text-luxury-brown-600 font-semibold">→ To:</span>
              <input
                type="date"
                value={filterEndDate}
                onChange={e => setFilterEndDate(e.target.value)}
                className="px-2 py-1 border border-luxury-brown-200 rounded bg-white text-luxury-brown-900 font-mono text-xs"
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
