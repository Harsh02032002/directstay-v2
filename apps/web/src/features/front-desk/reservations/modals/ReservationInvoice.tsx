import React from 'react';
import { Send, Printer, Receipt, Download, X, UtensilsCrossed } from 'lucide-react';
import { openWhatsAppChat } from '../../../../shared/lib/formatters';
import { downloadHotelInvoicePdf, invoiceRecordToPrintHtml } from '@directstay/shared/print/pdfDownload';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import type { ScreenModel } from '../types';

export default function ReservationInvoice({ model }: { model: ScreenModel }) {
  const {
    viewingInvoice, configuredDefaultGst, onUpdateInvoices, handleCreateSeparateInvoiceFromViewing,
    setViewingInvoice, hotelSettings, bookings,
  } = model;

  return (
    <>
      {viewingInvoice && (
        <div className="invoice-print-modal-root fixed inset-0 z-50 overflow-y-auto flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 print:static print:block print:p-0 print:m-0 print:bg-white print:overflow-visible">
          <div className="relative bg-white rounded-2xl border border-[color:var(--ds-accent,#C49A3A)]/40 shadow-2xl max-w-3xl w-full overflow-hidden animate-fadeIn my-6 print:my-0 print:max-w-none print:w-full print:rounded-none print:border-none print:shadow-none">
            {/* Top Gold Executive Accent Bar */}
            <div className="h-1.5 w-full bg-gradient-to-r from-[color:var(--ds-accent,#C49A3A)] via-[color:var(--ds-accent-light,#E0BD6B)] to-[color:var(--ds-accent,#C49A3A)]" />

            {/* Modal Screen Header (Hidden in Print) */}
            <div className="bg-gradient-to-r from-[#FFFDF7] to-[#FBF4E0] text-[#263449] py-3.5 px-6 flex flex-wrap justify-between items-center gap-3 border-b border-[color:var(--ds-accent,#C49A3A)]/30 no-print">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-[color:var(--ds-accent,#C49A3A)]/15 text-[color:var(--ds-accent-dark,#8B691E)] rounded-lg border border-[color:var(--ds-accent,#C49A3A)]/30">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-serif font-bold text-[#263449] tracking-wide flex items-center gap-2">
                    {viewingInvoice.gst > 0 ? 'Official GST Tax Invoice' : 'Official Room Bill (No GST)'} <span className="font-mono text-[color:var(--ds-accent-dark,#8B691E)] text-xs font-bold">({viewingInvoice.invoiceNumber})</span>
                  </h3>
                  <p className="text-[11px] text-[#5A6B82] font-mono">
                    GST mode is permanently locked after invoice generation. Need {Number(viewingInvoice.gst || 0) > 0 ? 'No GST' : 'With GST'}? Generate a separate invoice.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border ${
                    Number(viewingInvoice.gst || 0) > 0
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                      : 'bg-amber-50 text-amber-800 border-amber-300'
                  }`}
                >
                  🔒 Locked: {Number(viewingInvoice.gst || 0) > 0 ? `With GST (${viewingInvoice.gstRate || configuredDefaultGst}%)` : 'No GST (0%)'}
                </span>
                {onUpdateInvoices && (
                  <button
                    type="button"
                    onClick={() => handleCreateSeparateInvoiceFromViewing(Number(viewingInvoice.gst || 0) <= 0)}
                    className="px-3 py-1.5 rounded-lg bg-[#263449] hover:bg-[#1b2636] text-white text-xs font-mono font-bold shadow-2xs cursor-pointer transition-all"
                  >
                    + Separate Invoice ({Number(viewingInvoice.gst || 0) > 0 ? 'No GST' : 'With GST'})
                  </button>
                )}

                <button
                  onClick={() => setViewingInvoice(null)}
                  className="text-[#5A6B82] hover:text-[#263449] p-1.5 rounded-lg hover:bg-[color:var(--ds-accent,#C49A3A)]/15 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Invoice Container — Exact Client PDF Replica ("HOTEL M M PRESTIGE" Layout) */}
            <div className="p-4 bg-[#f3f3f3] max-h-[78vh] overflow-y-auto" id="hotel-invoice-printable-tag">
              <iframe
                title={`Invoice ${viewingInvoice.invoiceNumber}`}
                srcDoc={invoiceRecordToPrintHtml(
                  viewingInvoice,
                  hotelSettings,
                  null,
                  bookings.find(b => b.id === viewingInvoice.bookingId) || null
                )}
                className="w-full min-h-[780px] bg-white rounded-lg border border-[#DCE3EC]"
              />
            </div>

            {/* Modal Bottom Actions */}
            <div className="bg-luxury-beige-50 border-t border-luxury-brown-200 p-4 px-6 flex flex-wrap justify-between items-center gap-3 no-print">
              <span className="text-xs text-luxury-brown-600 font-mono">
                Invoice No: <strong>{viewingInvoice.invoiceNumber}</strong>
              </span>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => {
                    const message = `Hello *${viewingInvoice.guestName}*,\n\n` +
                      `Here is your invoice from *${hotelSettings?.name || 'Grand Pavilion'}*:\n\n` +
                      `• Invoice No: ${viewingInvoice.invoiceNumber}\n` +
                      `• Booking ID: ${viewingInvoice.bookingId}\n` +
                      `• Room: ${viewingInvoice.roomNumber}\n` +
                      `• Stay: ${viewingInvoice.checkInDate} to ${viewingInvoice.checkOutDate}\n` +
                      `• Grand Total: ₹${viewingInvoice.finalAmount}\n` +
                      `• Advance Paid: ₹${viewingInvoice.advancePaid || 0}\n` +
                      `• Balance Due: ₹${viewingInvoice.pendingAmount || 0}\n\n` +
                      `Thank you for your stay!\n\n` +
                      `_${hotelSettings?.name || 'Hotel'} Invoicing Desk_`;
                    openWhatsAppChat(viewingInvoice.guestMobile || '7978563771', message);
                  }}
                  className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> Share WhatsApp
                </button>

                <button
                  onClick={() =>
                    downloadHotelInvoicePdf(
                      viewingInvoice,
                      hotelSettings,
                      undefined,
                      bookings.find(b => b.id === viewingInvoice.bookingId)
                    )
                  }
                  className="px-3.5 py-2 bg-[color:var(--ds-primary,#17120F)] hover:bg-[#2A211B] text-[color:var(--ds-accent,#C49A3A)] font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> Download PDF
                </button>

                {((Number(viewingInvoice.foodCharges) || 0) > 0 || (viewingInvoice.ledgerLines || []).some(l => l.kind === 'food' || /Food & Beverage|Food & Restaurant|POS Room Charge|Food Bill/i.test(l.description || ''))) && (
                  <button
                    type="button"
                    onClick={() =>
                      openPrintWindow(
                        invoiceRecordToPrintHtml(
                          viewingInvoice,
                          hotelSettings,
                          null,
                          bookings.find(b => b.id === viewingInvoice.bookingId) || null,
                          'food_only'
                        ),
                        true
                      )
                    }
                    className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
                    title="Print Food Charges Only on a separate official invoice"
                  >
                    <UtensilsCrossed className="w-3.5 h-3.5 text-white" /> Separate Food Bill
                  </button>
                )}

                <button
                  onClick={() =>
                    openPrintWindow(
                      invoiceRecordToPrintHtml(
                        viewingInvoice,
                        hotelSettings,
                        null,
                        bookings.find(b => b.id === viewingInvoice.bookingId) || null
                      ),
                      true
                    )
                  }
                  className="px-4 py-2 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#B0862B] !text-[color:var(--ds-primary,#17120F)] font-bold text-xs rounded-xl flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[color:var(--ds-primary,#17120F)]" /> Print Invoice
                </button>

                <button
                  onClick={() => setViewingInvoice(null)}
                  className="px-3.5 py-2 border border-luxury-brown-200 hover:bg-luxury-beige-100 text-luxury-brown-800 text-xs rounded-xl font-bold transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
