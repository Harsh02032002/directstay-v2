import React from 'react';
import { Printer } from 'lucide-react';
import type { InvoiceCenterModel } from '../hooks/useInvoiceCenter';

export default function InvoiceQuickPreview({ model }: { model: InvoiceCenterModel }) {
  const {
    bookings, effectiveSubTab, selectedBookingId, setSelectedBookingId, setSelectedScope, selectedScope,
    targetBooking, onOpenInvoiceModal,
  } = model;

  return (
    <>
          {/* Quick Preview Bar */}
          {bookings.length > 0 && (
            <div className="bg-amber-50/70 border border-amber-200/80 text-slate-900 p-4 sm:p-5 rounded-2xl shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-700">
                  {effectiveSubTab === 'booking_only'
                    ? 'Only Booking Bills (Pure Room Booking Folios)'
                    : effectiveSubTab === 'combined'
                    ? 'Booking + POS / Food / Extra Services Invoices'
                    : effectiveSubTab === 'unpaid'
                    ? 'Unpaid & Pending Folio Balances'
                    : 'All GST Invoices & Active Guest Folios'}
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Quick Folio Preview & Print PDF
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={selectedBookingId}
                  onChange={(e) => setSelectedBookingId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs font-bold text-slate-900 shadow-xs"
                >
                  {bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      #{String(b.bookingNo).replace(/^#/, '')} — {b.customerName} (Rm {b.roomNumbers.join(', ')})
                    </option>
                  ))}
                </select>

                <div className="flex items-center bg-white p-1 rounded-xl border border-amber-300 shadow-xs">
                  {(['Only Booking', 'Booking + Other Services'] as const).map((scope) => (
                    <button
                      key={scope}
                      type="button"
                      onClick={() => setSelectedScope(scope)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        selectedScope === scope ? 'bg-amber-500 text-slate-950' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {scope === 'Only Booking' ? 'Room Only' : 'Full Bill'}
                    </button>
                  ))}
                </div>

                {targetBooking && (
                  <button
                    type="button"
                    onClick={() => onOpenInvoiceModal(targetBooking, selectedScope)}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Printer className="w-4 h-4" />
                    Preview & Print PDF
                  </button>
                )}
              </div>
            </div>
          )}
    </>
  );
}
