import React from 'react';
import { Search } from 'lucide-react';
import type { InvoiceCenterModel } from '../hooks/useInvoiceCenter';
import InvoiceTableRow from './InvoiceTableRow';

export default function InvoiceTable({ model }: { model: InvoiceCenterModel }) {
  const {
    search, setSearch, setGstFilter, gstFilter, gstCounts, filteredInvoices, allFolioInvoices, settings,
  } = model;

  return (
    <>
          {/* Invoices Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-64 sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search Invoice #, Guest, Room #, Booking #..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>

                {/* GST Bills vs Without GST Bills Filter Bar */}
                <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/80 text-xs font-bold gap-1">
                  <button
                    type="button"
                    onClick={() => setGstFilter('all')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      gstFilter === 'all'
                        ? 'bg-slate-900 text-amber-400 shadow-2xs font-extrabold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All Bills ({gstCounts.all})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGstFilter('gst')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                      gstFilter === 'gst'
                        ? 'bg-emerald-700 text-white shadow-2xs font-extrabold'
                        : 'text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block"></span>
                    GST Bills ({gstCounts.withGst})
                  </button>
                  <button
                    type="button"
                    onClick={() => setGstFilter('non_gst')}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                      gstFilter === 'non_gst'
                        ? 'bg-amber-600 text-white shadow-2xs font-extrabold'
                        : 'text-amber-800 hover:bg-amber-50'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-amber-400 inline-block"></span>
                    Without GST Bills ({gstCounts.withoutGst})
                  </button>
                </div>
              </div>

              <div className="text-xs text-slate-500">
                Showing <strong>{filteredInvoices.length}</strong> of <strong>{allFolioInvoices.length}</strong> records • SAC:{' '}
                <strong>{settings.roomSac} (Room)</strong> • <strong>{settings.foodSac} (F&B)</strong>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-slate-200">
                    <th className="py-3.5 px-4">Invoice / Folio No.</th>
                    <th className="py-3.5 px-4">Booking & Room</th>
                    <th className="py-3.5 px-4">Customer / Corporate</th>
                    <th className="py-3.5 px-4">Scope</th>
                    <th className="py-3.5 px-4">Room + Add-Ons</th>
                    <th className="py-3.5 px-4">GST (CGST + SGST)</th>
                    <th className="py-3.5 px-4">Grand Total</th>
                    <th className="py-3.5 px-4">Payment Status</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 px-4 text-center text-slate-500">
                        <div className="font-bold text-slate-700 text-sm mb-1">
                          No Invoices or Folios matched your filter
                        </div>
                        <div className="text-xs">
                          Try clicking &ldquo;All Dates&rdquo; or clearing the search box above.
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredInvoices.map((inv) => <InvoiceTableRow key={inv.id} inv={inv} model={model} />)
                  )}
                </tbody>
              </table>
            </div>
          </div>
    </>
  );
}
