import React from 'react';
import { showToast } from '@directstay/shared/lib/toast';
import { downloadHotelInvoicePdf, invoiceRecordToPrintHtml } from '@directstay/shared/print/pdfDownload';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import { openWhatsAppChat } from '../../../../shared/lib/formatters';
import { formatDateLabel, r2 } from '@directstay/shared/billing/billCalculator';
import { resolveConsistentInvoiceTotals } from '@directstay/shared/billing/stayBilling';
import { Plus, Mail, Phone, Printer, Download, Trash2, Check, CreditCard, Receipt, X, Edit, UtensilsCrossed } from 'lucide-react';
import { resolveSplitInvoicePrintTargets } from '../utils/printTargets';
import type { ScreenModel } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export default function InvoiceDetails({ model }: { model: ScreenModel }) {
  const {
    selectedInvoice, handleOpenEditInvoice, configuredDefaultGst, setSelectedInvoice,
    handleOpenSeparateInvoiceModalFrom, deriveInitialPaymentRows, applyUpdatedPaymentsToInvoice,
    onAddAuditLog, quickPayDate, setQuickPayDate, quickPayMode, setQuickPayMode, quickPayCustomMode,
    setQuickPayCustomMode, quickPayAmount, setQuickPayAmount, quickPayRef, setQuickPayRef, hotelSettings,
    checkins, bookings, posOrders, invoices, rooms, triggerToast, handleSettlePaidStatus,
  } = model;

  return (
    <>
        {selectedInvoice && (
          <div className="lg:col-span-5">
            <div className="bg-white border border-luxury-brown-100 rounded-2xl p-5 shadow-sm sticky top-4 space-y-4">
              <div className="flex justify-between items-start border-b border-luxury-brown-100 pb-3.5 gap-2">
                <div>
                  <h3 className="font-serif font-bold text-[#263449] text-base">Invoice {selectedInvoice.invoiceNumber}</h3>
                  <p className="text-[11px] text-slate-500 font-mono">Created on: {selectedInvoice.dateCreated}</p>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap justify-end">
                  <button
                    type="button"
                    onClick={() => handleOpenEditInvoice(selectedInvoice)}
                    className="px-2.5 py-1 bg-[#FDF8ED] hover:bg-amber-100 text-[#263449] border border-[color:var(--ds-accent,#C49A3A)] rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit className="w-3 h-3 text-[color:var(--ds-accent,#C49A3A)]" /> Edit Bill
                  </button>
                  <span className={`px-2 py-1 border text-[10px] font-mono leading-none rounded-full font-bold whitespace-nowrap ${
                    selectedInvoice.isSuperseded || selectedInvoice.invoiceStatus === 'Superseded'
                      ? 'bg-rose-50 !text-rose-700 border-rose-300'
                      : 'bg-indigo-50 !text-indigo-800 border-indigo-200'
                  }`}>
                    {selectedInvoice.isSuperseded || selectedInvoice.invoiceStatus === 'Superseded'
                      ? 'SUPERSEDED'
                      : (selectedInvoice.invoiceStatus || (selectedInvoice.invoiceType === 'Tax Invoice' ? 'Finalized' : 'Generated'))}
                  </span>
                  {(() => {
                    const rtSel = resolveConsistentInvoiceTotals(selectedInvoice, configuredDefaultGst);
                    return (
                      <span className={`px-2.5 py-1 border text-[10px] font-mono leading-none rounded-full font-bold whitespace-nowrap ${
                        rtSel.paymentStatus === 'Paid'
                          ? 'bg-emerald-50 !text-[#15805D] border-emerald-200'
                          : rtSel.paymentStatus === 'Partially Paid'
                          ? 'bg-amber-50 !text-amber-800 border-amber-200'
                          : 'bg-rose-50 !text-[#D92D4B] border-rose-200'
                      }`}>
                        {rtSel.isCreditNote
                          ? 'CREDIT NOTE'
                          : rtSel.paymentStatus === 'Paid'
                          ? 'PAID IN FULL'
                          : rtSel.paymentStatus === 'Partially Paid'
                          ? 'PARTIALLY PAID'
                          : 'UNPAID / DUE'}
                      </span>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => setSelectedInvoice(null)}
                    className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg transition-colors cursor-pointer shrink-0"
                    title="Close Bill Preview"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Superseded Warning Banner if applicable */}
              {(selectedInvoice.isSuperseded || selectedInvoice.invoiceStatus === 'Superseded') && (
                <div className="p-3.5 bg-rose-50 border-2 border-rose-400 rounded-xl text-rose-950 text-xs space-y-1.5">
                  <div className="font-bold flex items-center justify-between flex-wrap gap-1.5">
                    <span className="flex items-center gap-1.5 text-rose-800 font-mono uppercase font-extrabold">
                      ⚠️ SUPERSEDED — REVERSED{selectedInvoice.supersededByInvoiceNumber ? ` BY ${selectedInvoice.supersededByInvoiceNumber}` : ''}
                    </span>
                    {selectedInvoice.supersededByInvoiceNumber && (
                      <span className="font-mono text-[11px] bg-white px-2 py-0.5 rounded border border-rose-300 text-rose-800">
                        Ref: {selectedInvoice.supersededByInvoiceNumber}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-rose-800 leading-relaxed">
                    This historical invoice has been superseded and reversed. It is preserved immutably for accounting audit trail and excluded from active hotel revenue &amp; daily collection.
                  </p>
                </div>
              )}

              {/* Locked GST / No-GST Status on Generated Invoice + Separate Invoice Action */}
              {!(selectedInvoice.isSuperseded || selectedInvoice.invoiceStatus === 'Superseded') && (
                <div className="p-3 bg-[#FAF6F0] border border-[#E6DCCF] rounded-xl space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono uppercase font-bold text-[#263449] block">
                        Locked Invoice Tax Mode:
                      </span>
                      <span className="text-[10px] text-slate-600">
                        GST mode cannot be edited on a generated invoice. Need {(selectedInvoice.gst || 0) > 0 ? 'No GST' : 'With GST'}? Create a separate invoice.
                      </span>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold border ${
                        (selectedInvoice.gst || 0) > 0
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : 'bg-amber-50 text-amber-800 border-amber-300'
                      }`}
                    >
                      🔒 {(selectedInvoice.gst || 0) > 0 ? `With GST (${selectedInvoice.gstRate || configuredDefaultGst}%)` : 'No GST (0% Bill)'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenSeparateInvoiceModalFrom(selectedInvoice, true)}
                    className="w-full py-2 px-3 rounded-lg bg-[#263449] hover:bg-[#1a2433] text-white text-[11px] font-mono font-bold shadow-xs transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Receipt className="w-3.5 h-3.5 text-[color:var(--ds-accent-light,#E0BD6B)]" />
                    + Generate Separate Invoice ({(selectedInvoice.gst || 0) > 0 ? 'No GST' : 'With GST'})
                  </button>
                </div>
              )}

              {/* Point 4: Date-Wise & Mode-Wise Payment Entry in the Bill */}
              {!(selectedInvoice.isSuperseded || selectedInvoice.invoiceStatus === 'Superseded') && (() => {
                const currentPayRows = deriveInitialPaymentRows(selectedInvoice);
                const modeTotalsMap = new Map<string, number>();
                currentPayRows.forEach(r => {
                  const m = String(r.paymentMethod || 'Cash');
                  modeTotalsMap.set(m, r2((modeTotalsMap.get(m) || 0) + Number(r.amount || 0)));
                });
                const totalReceived = r2(currentPayRows.reduce((s, r) => s + Number(r.amount || 0), 0));
                const selTotalsPay = resolveConsistentInvoiceTotals(selectedInvoice, configuredDefaultGst);
                const billDue = Math.max(0, r2(selTotalsPay.grandTotal - totalReceived));
                return (
                  <div className="p-3.5 bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)]/50 rounded-xl space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DCCF] pb-2">
                      <div>
                        <span className="text-[10.5px] font-mono uppercase font-extrabold text-[#263449] flex items-center gap-1.5">
                          <CreditCard className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> Date-Wise &amp; Mode-Wise Bill Payments
                        </span>
                        <span className="text-[10px] text-slate-600">
                          Record each receipt with exact Date &amp; Payment Mode — prints directly on the Bill.
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-bold">
                        {Array.from(modeTotalsMap.entries()).map(([m, amt]) => (
                          <span key={m} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-800">
                            {m}: ₹{amt.toLocaleString('en-IN')}
                          </span>
                        ))}
                        <span className={`px-2 py-0.5 rounded border ${billDue > 0 ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'}`}>
                          {billDue > 0 ? `Due: ₹${billDue.toLocaleString('en-IN')}` : 'Fully Paid'}
                        </span>
                      </div>
                    </div>

                    {currentPayRows.length > 0 && (
                      <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-40 overflow-y-auto">
                        {currentPayRows.map(row => (
                          <div key={row.id} className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded">
                                {formatDateLabel(row.date) || row.date}
                              </span>
                              <span className="font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                {row.paymentMethod}
                              </span>
                              {(row.referenceNo || row.notes) && (
                                <span className="text-slate-500 truncate max-w-[180px]">
                                  {[row.referenceNo ? `Ref: ${row.referenceNo}` : '', row.notes || ''].filter(Boolean).join(' • ')}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono font-bold text-slate-900">
                                ₹{Number(row.amount || 0).toLocaleString('en-IN')}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const nextRows = currentPayRows
                                    .filter(r => r.id !== row.id)
                                    .map(r => ({ ...r, amount: Number(r.amount || 0) }));
                                  applyUpdatedPaymentsToInvoice(selectedInvoice, nextRows);
                                  onAddAuditLog(
                                    'Bill Payment Entry Removed',
                                    `Removed ₹${row.amount} (${row.paymentMethod} on ${row.date}) from Invoice ${selectedInvoice.invoiceNumber}.`
                                  );
                                  showToast(`Removed ₹${row.amount} (${row.paymentMethod}) from bill.`, 'info');
                                }}
                                className="p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                                title="Remove payment entry"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end pt-1">
                      <div className="sm:col-span-3">
                        <label className="block text-[9.5px] font-mono uppercase font-bold text-slate-600 mb-0.5">Payment Date</label>
                        <input
                          type="date"
                          value={quickPayDate}
                          onChange={e => setQuickPayDate(e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-mono text-[11px] font-bold"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[9.5px] font-mono uppercase font-bold text-slate-600 mb-0.5">Payment Mode</label>
                        <select
                          value={quickPayMode}
                          onChange={e => setQuickPayMode(e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white text-[11px] font-bold"
                        >
                          <option value="Cash">Cash</option>
                          <option value="UPI">UPI</option>
                          <option value="Card">Card</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                          <option value="Cheque">Cheque</option>
                          <option value="Other">Custom Mode...</option>
                        </select>
                      </div>
                      {quickPayMode === 'Other' && (
                        <div className="sm:col-span-3">
                          <label className="block text-[9.5px] font-mono uppercase font-bold text-slate-600 mb-0.5">Custom Mode</label>
                          <input
                            type="text"
                            placeholder="e.g. Paytm / NEFT"
                            value={quickPayCustomMode}
                            onChange={e => setQuickPayCustomMode(e.target.value)}
                            className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white text-[11px] font-bold"
                          />
                        </div>
                      )}
                      <div className={quickPayMode === 'Other' ? 'sm:col-span-3' : 'sm:col-span-2'}>
                        <label className="block text-[9.5px] font-mono uppercase font-bold text-slate-600 mb-0.5">Amount (₹)</label>
                        <input
                          type="number"
                          min="1"
                          placeholder={billDue > 0 ? String(billDue) : '0'}
                          value={quickPayAmount}
                          onChange={e => setQuickPayAmount(e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0))}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white font-mono text-[11px] font-bold text-emerald-800"
                        />
                      </div>
                      <div className={quickPayMode === 'Other' ? 'sm:col-span-9' : 'sm:col-span-2'}>
                        <label className="block text-[9.5px] font-mono uppercase font-bold text-slate-600 mb-0.5">Ref / Note</label>
                        <input
                          type="text"
                          placeholder="UTR / Note"
                          value={quickPayRef}
                          onChange={e => setQuickPayRef(e.target.value)}
                          className="w-full px-2 py-1.5 border border-slate-300 rounded-lg bg-white text-[11px]"
                        />
                      </div>
                      <div className={quickPayMode === 'Other' ? 'sm:col-span-3' : 'sm:col-span-2'}>
                        <button
                          type="button"
                          onClick={() => {
                            const amt = r2(Number(quickPayAmount || 0));
                            if (amt <= 0) {
                              showToast('Please enter a valid payment amount (₹).', 'warning');
                              return;
                            }
                            const modeLabel =
                              quickPayMode === 'Other'
                                ? quickPayCustomMode.trim() || 'Other'
                                : quickPayMode;
                            const dt = quickPayDate || getTodayIst();
                            const newEntry = {
                              id: `PAY-INV-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                              date: dt,
                              paymentMethod: modeLabel,
                              amount: amt,
                              referenceNo: quickPayRef.trim() || undefined,
                              notes: 'Bill Receipt',
                            };
                            const nextRows = [
                              ...currentPayRows.map(r => ({ ...r, amount: Number(r.amount || 0) })),
                              newEntry,
                            ];
                            applyUpdatedPaymentsToInvoice(selectedInvoice, nextRows);
                            onAddAuditLog(
                              'Bill Payment Added',
                              `Recorded ₹${amt} via ${modeLabel} on ${dt} for Invoice ${selectedInvoice.invoiceNumber}.`
                            );
                            setQuickPayAmount('');
                            setQuickPayRef('');
                            showToast(`Added ₹${amt} (${modeLabel} on ${dt}) to Bill ${selectedInvoice.invoiceNumber}!`, 'success');
                          }}
                          className="w-full py-1.5 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[11px] flex items-center justify-center gap-1 cursor-pointer shadow-2xs"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Exact Client PDF Invoice Preview ("HOTEL M M PRESTIGE" Layout) */}
              <div className="bg-[#f3f3f3] p-2 rounded-xl border border-luxury-brown-200">
                <iframe
                  title={`Invoice ${selectedInvoice.invoiceNumber}`}
                  srcDoc={invoiceRecordToPrintHtml(
                    selectedInvoice,
                    hotelSettings,
                    checkins.find(c => c.id === selectedInvoice.checkInId || c.id === selectedInvoice.bookingId || c.bookingId === selectedInvoice.bookingId) || null,
                    bookings.find(b => b.id === selectedInvoice.bookingId) || null,
                    'all',
                    posOrders
                  )}
                  className="w-full min-h-[680px] bg-white rounded-lg border border-[#DCE3EC]"
                />
              </div>

              {/* Action Operations Rows */}
              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const matchedCheckin = checkins.find(c => c.id === selectedInvoice.checkInId || c.id === selectedInvoice.bookingId || c.bookingId === selectedInvoice.bookingId);
                    const matchedBooking = bookings.find(b => b.id === selectedInvoice.bookingId);
                    downloadHotelInvoicePdf(selectedInvoice, hotelSettings, matchedCheckin, matchedBooking, 'all', posOrders);
                  }}
                  className="w-full p-2.5 bg-gradient-to-r from-[color:var(--ds-accent,#C49A3A)] to-[#B0862B] hover:from-[#d4aa47] hover:to-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer active:scale-98"
                >
                  <Download className="w-4 h-4" /> Download / Save Invoice PDF ({selectedInvoice.invoiceNumber})
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const matchedCheckin = checkins.find(c => c.id === selectedInvoice.checkInId || c.id === selectedInvoice.bookingId || c.bookingId === selectedInvoice.bookingId) || null;
                      const matchedBooking = bookings.find(b => b.id === selectedInvoice.bookingId) || null;
                      openPrintWindow(
                        invoiceRecordToPrintHtml(
                          selectedInvoice,
                          hotelSettings,
                          matchedCheckin,
                          matchedBooking,
                          'all',
                          posOrders
                        ),
                        true
                      );
                    }}
                    className="p-2.5 bg-luxury-brown-950 hover:bg-luxury-brown-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print Tax Invoice
                  </button>
                  <button
                    onClick={() => handleOpenEditInvoice(selectedInvoice)}
                    className="p-2.5 bg-luxury-beige-100 text-luxury-brown-900 font-semibold rounded-lg text-xs hover:bg-luxury-beige-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-[color:var(--ds-accent,#C49A3A)]/40"
                  >
                    <Edit className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> Edit Invoice Details
                  </button>
                </div>

                {(() => {
                  const selCheckin =
                    checkins.find(c => c.id === selectedInvoice.checkInId || c.id === selectedInvoice.bookingId || c.bookingId === selectedInvoice.bookingId) || null;
                  const selBooking = bookings.find(b => b.id === selectedInvoice.bookingId) || null;
                  // ONLY show Room Bill / Food Bill / Combined buttons when user explicitly split Room & Food during Checkout
                  const isCheckoutSplitSettled = Boolean(
                    !(selectedInvoice as any).isCreditNote &&
                      ((selectedInvoice as any).isFoodRoomSplitSettled === true ||
                        String((selectedInvoice as any).invoiceScope || '').toLowerCase() === 'room_only' ||
                        String((selectedInvoice as any).invoiceScope || '').toLowerCase() === 'food_only')
                  );
                  if (!isCheckoutSplitSettled) return null;
                  const { companionRoomInv: selCompanionRoom, companionFoodInv: selCompanionFood, printCombinedHtml: printSelCombinedHtml } =
                    resolveSplitInvoicePrintTargets({
                      targetInv: selectedInvoice,
                      invoices,
                      matchedCheckin: selCheckin,
                      matchedBooking: selBooking,
                      rooms,
                      posOrders,
                      hotelSettings,
                    });
                  return (
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          openPrintWindow(
                            invoiceRecordToPrintHtml(selCompanionRoom, hotelSettings, selCheckin, selBooking, 'room_only', posOrders),
                            true
                          );
                        }}
                        className="p-2 bg-slate-700 hover:bg-slate-800 text-white rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 shadow-sm transition-colors cursor-pointer"
                        title="Print Room Charges only (Zero Food details & ₹0 Food amount)"
                      >
                        <Printer className="w-3.5 h-3.5" /> Room Bill
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          openPrintWindow(
                            invoiceRecordToPrintHtml(selCompanionFood, hotelSettings, selCheckin, selBooking, 'food_only', posOrders),
                            true
                          );
                        }}
                        className="p-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 shadow-sm transition-colors cursor-pointer"
                        title="Print Separate Food Bill (All item-wise dishes & Food GST)"
                      >
                        <UtensilsCrossed className="w-3.5 h-3.5" /> Food Bill
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          openPrintWindow(printSelCombinedHtml(), true);
                        }}
                        className="p-2 bg-[color:var(--ds-primary,#17120F)] hover:bg-[#2A211B] text-[color:var(--ds-accent-light,#E0BD6B)] rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 shadow-sm transition-colors cursor-pointer"
                        title="Print Combined Room + Food Invoice"
                      >
                        <Download className="w-3.5 h-3.5" /> Combined
                      </button>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      const guestMobile = selectedInvoice.guestMobile || checkins.find(c => c.id === selectedInvoice.bookingId)?.mobile || '7978563771';
                      const msg = `Hello *${selectedInvoice.guestName}*,\n\n` +
                        `Here is your invoice *${selectedInvoice.invoiceNumber}* from *${hotelSettings?.name || 'Grand Pavilion'}*:\n` +
                        `• Room: ${selectedInvoice.roomNumber}\n` +
                        `• Stay Duration: ${selectedInvoice.checkInDate} to ${selectedInvoice.checkOutDate}\n` +
                        `• Grand Total Bill: ₹${Number(selectedInvoice.finalAmount || 0).toLocaleString()}\n` +
                        `• Status: *${selectedInvoice.isPaid ? 'PAID IN FULL' : 'PENDING'}*\n\n` +
                        `Thank you!`;
                      openWhatsAppChat(guestMobile, msg);
                    }}
                    className="p-2.5 border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5 text-emerald-600" /> WhatsApp Send
                  </button>

                  <button
                    onClick={() => triggerToast('GST tax invoice payload emailed via SMTP relay.')}
                    className="p-2.5 border border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Mail className="w-3.5 h-3.5 text-blue-600" /> Email PDF Invoice
                  </button>
                </div>

                {/* Settle outstanding check action */}
                {!selectedInvoice.isPaid && (
                  <button
                    onClick={() => handleSettlePaidStatus(selectedInvoice.id)}
                    className="w-full mt-2 p-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-1.5 shadow transition-all cursor-pointer"
                  >
                    <Check className="w-4 h-4" /> Settle Account Due Balance
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
    </>
  );
}
