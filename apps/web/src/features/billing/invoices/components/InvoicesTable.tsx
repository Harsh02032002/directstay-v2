import React from 'react';
import { downloadHotelInvoicePdf, invoiceRecordToPrintHtml } from '@directstay/shared/print/pdfDownload';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import { resolveConsistentInvoiceTotals } from '@directstay/shared/billing/stayBilling';
import { Printer, Download, Edit, UtensilsCrossed } from 'lucide-react';
import { resolveSplitInvoicePrintTargets } from '../utils/printTargets';
import type { ScreenModel } from '../types';

export default function InvoicesTable({ model }: { model: ScreenModel }) {
  const {
    selectedInvoice, filteredInvoices, configuredDefaultGst, handleOpenEditInvoice, checkins, bookings,
    hotelSettings, posOrders, invoices, rooms, setSelectedInvoice,
  } = model;

  return (
    <>
        <div className={`${selectedInvoice ? 'lg:col-span-7' : 'lg:col-span-12'} bg-white border border-luxury-brown-100 rounded-2xl shadow-sm overflow-hidden transition-all`}>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-[color:var(--ds-primary,#17120F)] text-white font-bold font-mono uppercase tracking-wider text-[11px]">
                  <th className="p-3.5 whitespace-nowrap">Invoice No</th>
                  <th className="p-3.5 whitespace-nowrap">Guest Information</th>
                  <th className="p-3.5 text-center whitespace-nowrap">Room</th>
                  <th className="p-3.5 text-right whitespace-nowrap">Grand Total</th>
                  <th className="p-3.5 text-center whitespace-nowrap">Status</th>
                  <th className="p-3.5 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-luxury-brown-100 text-[#263449] font-medium">
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-slate-500 space-y-2">
                      <p className="font-serif font-bold text-sm text-[#263449]">No generated invoices yet.</p>
                      <p className="text-xs text-slate-500">
                        Use the <strong>1-Click Generate Bill</strong> buttons above for any Checked-In Guest, or click <strong>+ Create / Generate Bill</strong> on the top right.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map(inv => (
                    <tr 
                      key={inv.id} 
                      className={`hover:bg-amber-50/40 transition-colors ${
                        selectedInvoice?.id === inv.id ? 'bg-amber-50/70 border-l-4 border-l-[color:var(--ds-accent,#C49A3A)]' : ''
                      }`}
                    >
                      <td className="p-3.5 whitespace-nowrap">
                        <span className="font-mono font-bold text-[#263449] text-xs">{inv.invoiceNumber}</span>
                        <span className="block text-[10px] font-mono text-slate-400 mt-0.5">
                          GST: {inv.gstRate ?? (inv.gst > 0 ? 5 : 0)}%
                        </span>
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <div className="font-serif font-bold text-[#263449] text-sm">{inv.guestName}</div>
                        <span className="text-[10px] text-slate-500 font-mono">Date: {inv.dateCreated}</span>
                      </td>
                      <td className="p-3.5 text-center whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-1 bg-[color:var(--ds-primary,#17120F)] !text-[color:var(--ds-accent,#C49A3A)] rounded-lg font-bold font-mono text-xs whitespace-nowrap">
                          Room {inv.roomNumber}
                        </span>
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-[#263449] text-sm whitespace-nowrap">
                        {(() => {
                          const rt = resolveConsistentInvoiceTotals(inv, configuredDefaultGst);
                          return (
                            <div>
                              <div>₹{rt.grandTotal.toLocaleString('en-IN')}</div>
                              {!rt.isCreditNote && (
                                <div className="text-[10px] font-mono text-slate-500 font-normal">
                                  Paid: ₹{rt.receipts.toLocaleString('en-IN')} • Due: ₹{rt.balance.toLocaleString('en-IN')}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="p-3.5 text-center whitespace-nowrap">
                        <div className="flex flex-col items-center gap-1">
                          {(inv as any).isCreditNote ||
                          inv.invoiceType === 'Credit Note' ||
                          String(inv.invoiceNumber || '').toUpperCase().startsWith('CN/') ? (
                            <>
                              <span className="inline-flex items-center px-2 py-0.5 border font-mono rounded-full text-[9px] font-bold uppercase whitespace-nowrap bg-rose-50 text-rose-800 border-rose-300">
                                CREDIT NOTE
                              </span>
                              <span className="text-[9px] font-mono text-slate-500 block">
                                Reversal (Non-Revenue)
                              </span>
                            </>
                          ) : inv.isSuperseded || inv.invoiceStatus === 'Superseded' ? (
                            <>
                              <span className="inline-flex items-center px-2 py-0.5 border font-mono rounded-full text-[9px] font-bold uppercase whitespace-nowrap bg-rose-50 text-rose-700 border-rose-300">
                                SUPERSEDED
                              </span>
                              {inv.supersededByInvoiceNumber && (
                                <span className="text-[9px] font-mono text-slate-500 block">
                                  Replaced by {inv.supersededByInvoiceNumber}
                                </span>
                              )}
                            </>
                          ) : (
                            <>
                              <span className={`inline-flex items-center px-2 py-0.5 border font-mono rounded-full text-[9px] font-bold uppercase whitespace-nowrap ${
                                (inv.invoiceStatus || (inv.invoiceType === 'Tax Invoice' ? 'Finalized' : 'Generated')) === 'Finalized'
                                  ? 'bg-indigo-50 !text-indigo-800 border-indigo-200'
                                  : 'bg-slate-100 !text-slate-700 border-slate-300'
                              }`}>
                                Inv: {inv.invoiceStatus || (inv.invoiceType === 'Tax Invoice' ? 'Finalized' : 'Generated')}
                              </span>
                              <span className={`inline-flex items-center px-2.5 py-0.5 border font-mono rounded-full text-[10px] font-bold uppercase whitespace-nowrap ${
                                inv.paymentStatus === 'Paid' || inv.isPaid
                                  ? 'bg-emerald-50 !text-[#15805D] border-emerald-200'
                                  : inv.paymentStatus === 'Partially Paid' || (Number(inv.advancePaid || 0) > 0 && !inv.isPaid)
                                  ? 'bg-amber-50 !text-amber-800 border-amber-200'
                                  : 'bg-rose-50 !text-[#D92D4B] border-rose-200'
                              }`}>
                                {inv.paymentStatus || (inv.isPaid ? 'Paid' : Number(inv.advancePaid || 0) > 0 ? 'Partially Paid' : 'Unpaid')}
                              </span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEditInvoice(inv);
                            }}
                            className="px-2.5 py-1.5 bg-white hover:bg-[#FDF8ED] text-[#263449] border border-[color:var(--ds-accent,#C49A3A)] rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
                            title="Edit Invoice Charges, Guest Name, Room, GST, or Discount"
                          >
                            <Edit className="w-3 h-3 text-[color:var(--ds-accent,#C49A3A)]" /> Edit
                          </button>
                          {(() => {
                            const matchedCheckin =
                              checkins.find(c => c.id === inv.checkInId || c.id === inv.bookingId || c.bookingId === inv.bookingId) || null;
                            const matchedBooking = bookings.find(b => b.id === inv.bookingId) || null;
                            // ONLY show Room Bill / Food Bill / Combined buttons when user explicitly split Room & Food during Checkout
                            const isCheckoutSplitSettled = Boolean(
                              !(inv as any).isCreditNote &&
                                ((inv as any).isFoodRoomSplitSettled === true ||
                                  String((inv as any).invoiceScope || '').toLowerCase() === 'room_only' ||
                                  String((inv as any).invoiceScope || '').toLowerCase() === 'food_only')
                            );
                            if (!isCheckoutSplitSettled) {
                              return (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    downloadHotelInvoicePdf(inv, hotelSettings, matchedCheckin || undefined, matchedBooking || undefined, 'all', posOrders);
                                  }}
                                  className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/60 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
                                  title="Download Invoice as PDF"
                                >
                                  <Download className="w-3 h-3 text-[color:var(--ds-accent,#C49A3A)]" /> PDF
                                </button>
                              );
                            }
                            const { companionRoomInv, companionFoodInv, printCombinedHtml } = resolveSplitInvoicePrintTargets({
                              targetInv: inv,
                              invoices,
                              matchedCheckin,
                              matchedBooking,
                              rooms,
                              posOrders,
                              hotelSettings,
                            });
                            return (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openPrintWindow(
                                      invoiceRecordToPrintHtml(companionRoomInv, hotelSettings, matchedCheckin, matchedBooking, 'room_only', posOrders),
                                      true
                                    );
                                  }}
                                  className="px-2.5 py-1.5 bg-slate-700 hover:bg-slate-800 !text-white rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                                  title="Print Room Bill Only (Zero Food details & ₹0 Food amount)"
                                >
                                  <Printer className="w-3 h-3" /> Room Bill
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openPrintWindow(
                                      invoiceRecordToPrintHtml(companionFoodInv, hotelSettings, matchedCheckin, matchedBooking, 'food_only', posOrders),
                                      true
                                    );
                                  }}
                                  className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 !text-white rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                                  title="Print Separate Food Bill (All item-wise dishes & Food GST)"
                                >
                                  <UtensilsCrossed className="w-3 h-3" /> Food Bill
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openPrintWindow(printCombinedHtml(), true);
                                  }}
                                  className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/70 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer inline-flex items-center gap-1"
                                  title="Print Combined Room + Food Invoice"
                                >
                                  <Download className="w-3 h-3 text-[color:var(--ds-accent,#C49A3A)]" /> Combined
                                </button>
                              </>
                            );
                          })()}
                          <button 
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedInvoice(inv);
                            }}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer shadow-2xs transition-colors ${
                              selectedInvoice?.id === inv.id
                                ? 'bg-[color:var(--ds-accent,#C49A3A)] !text-[color:var(--ds-primary,#17120F)]'
                                : 'bg-[color:var(--ds-primary,#17120F)] hover:bg-[#2A211B] !text-white'
                            }`}
                          >
                            View Bill
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
    </>
  );
}
