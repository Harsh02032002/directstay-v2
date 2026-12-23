import React from 'react';
import { FilePlus2 } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { isActiveInvoice, resolveInvoiceScope } from '@directstay/shared/billing/stayBilling';
import type { InvoiceCenterModel } from '../hooks/useInvoiceCenter';

export default function CreateInvoice({ model }: { model: InvoiceCenterModel }) {
  const {
    effectiveSubTab, configuredRoomGst, selectedBookingId, setSelectedBookingId, bookings, invoices,
    setCreateWithGst, setSelectedScope, setConfirmExcessRefund, selectedScope, createWithGst, settings,
    targetBooking, createPreview, confirmExcessRefund, onCreateSeparateInvoice, onOpenInvoiceModal,
  } = model;

  return (
    <>
      {/* ===================================================================== */}
      {/* SUB-TAB: SIMPLIFIED + GENERATE NEW INVOICE (`create`)                 */}
      {/* ===================================================================== */}
      {effectiveSubTab === 'create' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-5">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <FilePlus2 className="w-5 h-5 text-amber-500" />
              Generate New / Separate Invoice
            </h3>
            <p className="text-xs text-slate-500">
              Select a guest booking, choose Full Bill or Room Only, and tick GST Invoice to apply Settings GST ({configuredRoomGst}%).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div className="space-y-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  1. Select Guest Booking / Folio
                </label>
                <select
                  value={selectedBookingId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedBookingId(nextId);
                    const b = bookings.find((bk) => bk.id === nextId);
                    if (b) {
                      const existingInvs = invoices.filter(
                        (inv) =>
                          !inv.id.startsWith('FOLIO-') &&
                          (inv.bookingId === b.id || inv.bookingNo === b.bookingNo)
                      );
                      if (existingInvs.length > 0) {
                        const firstNoGst =
                          existingInvs[0].isWithoutGst === true ||
                          (existingInvs[0].gstRate !== undefined && Number(existingInvs[0].gstRate) <= 0) ||
                          (existingInvs[0].gstRate === undefined && Number(existingInvs[0].totalTax || 0) <= 0);
                        setCreateWithGst(!firstNoGst);
                      } else {
                        setCreateWithGst(Boolean(b.gstInvoice && Number(b.taxRate ?? configuredRoomGst) > 0));
                      }
                    }
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-bold bg-white"
                >
                  {bookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      #{String(b.bookingNo).replace(/^#/, '')} — {b.customerName} (Rm {b.roomNumbers.join(', ')}) •{' '}
                      {formatCurrency(b.totalPayable)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  2. Scope (Full Bill / Room Only / Food &amp; Services Bill)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { value: 'Booking + Other Services', label: 'Full Bill' },
                      { value: 'Only Booking', label: 'Room Only' },
                      { value: 'Only Other Services', label: 'Food / Services Bill' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setSelectedScope(opt.value);
                        setConfirmExcessRefund(false);
                      }}
                      className={`py-2.5 px-3 rounded-xl font-bold border text-center cursor-pointer transition ${
                        selectedScope === opt.value
                          ? 'bg-slate-900 text-amber-400 border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Single Clean Checkbox: GST Invoice */}
              <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={createWithGst}
                    onChange={(e) => setCreateWithGst(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded"
                  />
                  <div>
                    <span className="text-xs font-extrabold text-slate-900 block">
                      GST Invoice
                    </span>
                    <span className="text-[11px] text-slate-600">
                      {createWithGst
                        ? `Applies ${settings.roomGstRate}% Room GST & ${settings.foodGstRate}% Food GST from Settings`
                        : '0% Without GST (Bill of Supply)'}
                    </span>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border ${
                    createWithGst
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  {createWithGst ? `${configuredRoomGst}% GST` : '0% No GST'}
                </span>
              </label>
            </div>

            {targetBooking && createPreview && (() => {
              const existingActiveForTarget = invoices.filter(
                (inv) =>
                  !inv.id.startsWith('FOLIO-') &&
                  isActiveInvoice(inv) &&
                  (inv.bookingId === targetBooking.id || inv.bookingNo === targetBooking.bookingNo)
              );
              const { bill, roomTotal, servicesTotal, supersededIds, potentialExcess, hasCharges } =
                createPreview;
              const supersededInvs = existingActiveForTarget.filter((i) =>
                supersededIds.includes(i.id)
              );
              const retainedInvs = existingActiveForTarget.filter(
                (i) => !supersededIds.includes(i.id)
              );

              return (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                  <div className="font-extrabold text-slate-900 text-sm">
                    Live Invoice Preview — #{String(targetBooking.bookingNo).replace(/^#/, '')} ({targetBooking.customerName})
                  </div>

                  {supersededInvs.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-[11px] font-semibold">
                      🔄 Overlapping invoice(s) ({supersededInvs.map((i) => i.invoiceNumber).join(', ')}) will be marked{' '}
                      <strong>Superseded</strong> (audit history preserved, excluded from active revenue) and a{' '}
                      <strong>new sequential Invoice Number</strong> will be issued.
                    </div>
                  )}

                  {selectedScope !== 'Booking + Other Services' &&
                    supersededInvs.some((i) => resolveInvoiceScope(i) === 'Booking + Other Services') &&
                    retainedInvs.length === 0 && (
                      <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] font-semibold">
                        🧾 {selectedScope === 'Only Other Services' ? 'Room' : 'Food / services'} charges from{' '}
                        {supersededInvs.map((i) => i.invoiceNumber).join(', ')} will also get their own new invoice, in the
                        same GST mode as before, so nothing is left without a bill.
                      </div>
                    )}

                  {retainedInvs.length > 0 && (
                    <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-[11px] font-semibold">
                      ✅ Non-overlapping split invoice(s) ({retainedInvs.map((i) => i.invoiceNumber).join(', ')}) remain active with zero duplicate charges or receipts.
                    </div>
                  )}

                  {selectedScope !== 'Only Other Services' && (
                    <div className="flex justify-between">
                      <span className="text-slate-500">Room & Stay Charges ({createPreview.stay.folio.nights}N):</span>
                      <strong className="font-mono">{formatCurrency(roomTotal)}</strong>
                    </div>
                  )}
                  {selectedScope !== 'Only Booking' && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Food (Pre-Tax) / Water / Laundry / Add-Ons:</span>
                        <strong className="font-mono">{formatCurrency(servicesTotal)}</strong>
                      </div>
                      {createPreview.detailedFoodItems.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 space-y-1">
                          <div className="text-[10px] font-extrabold uppercase text-amber-900 flex items-center justify-between">
                            <span>Item-Wise Food Details Included ({createPreview.detailedFoodItems.length} item{createPreview.detailedFoodItems.length > 1 ? 's' : ''})</span>
                            <span>SAC 996331</span>
                          </div>
                          <div className="max-h-28 overflow-y-auto space-y-0.5 text-[11px] font-mono">
                            {createPreview.detailedFoodItems.map((it, idx) => (
                              <div key={idx} className="flex justify-between gap-2 text-slate-700">
                                <span className="truncate" title={it.description}>
                                  {it.itemName} <span className="text-slate-400">({it.qty}×₹{it.rate.toFixed(2)}) [#{it.orderNo}]</span>
                                </span>
                                <strong className="shrink-0 text-slate-900">{formatCurrency(it.amount)}</strong>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                  {bill.discount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Less Discount:</span>
                      <strong className="font-mono">-{formatCurrency(bill.discount)}</strong>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-500">
                      {bill.isGstInvoice
                        ? `GST (CGST ${formatCurrency(bill.cgst)} + SGST ${formatCurrency(bill.sgst)}):`
                        : 'Tax Mode (0% Bill of Supply):'}
                    </span>
                    <strong className="font-mono">{formatCurrency(bill.totalTax)}</strong>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-sm">
                    <span className="font-extrabold text-slate-900">Invoice Grand Total:</span>
                    <strong className="font-extrabold text-emerald-700 font-mono">
                      {formatCurrency(bill.grandTotal)}
                    </strong>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-600">
                    <span>Receipts Applied: {formatCurrency(bill.receipts)}</span>
                    {bill.refundDue > 0 ? (
                      <span className="font-bold text-indigo-700">Refund Due: {formatCurrency(bill.refundDue)}</span>
                    ) : (
                      <span className="font-bold text-rose-600">Balance: {formatCurrency(bill.balance)}</span>
                    )}
                  </div>

                  {potentialExcess > 0 && (
                    <label className="flex items-start gap-2 p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-950 text-[11px] font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmExcessRefund}
                        onChange={(e) => setConfirmExcessRefund(e.target.checked)}
                        className="mt-0.5 accent-indigo-600"
                      />
                      <span>
                        Confirm actual guest refund of <strong>{formatCurrency(potentialExcess)}</strong> (leave unchecked to cap receipts at {formatCurrency(bill.grandTotal - (confirmExcessRefund ? 0 : 0))} with ₹0 Refund Due)
                      </span>
                    </label>
                  )}

                  <div className="pt-2">
                    <button
                      type="button"
                      disabled={!hasCharges}
                      onClick={() => {
                        const effRate = createWithGst ? configuredRoomGst : 0;
                        const confirmedRef = confirmExcessRefund ? potentialExcess : 0;
                        if (onCreateSeparateInvoice) {
                          onCreateSeparateInvoice(
                            targetBooking,
                            selectedScope,
                            createWithGst,
                            effRate,
                            confirmedRef
                          );
                          setConfirmExcessRefund(false);
                        } else {
                          onOpenInvoiceModal(targetBooking, selectedScope);
                        }
                      }}
                      className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                    >
                      <FilePlus2 className="w-4 h-4" />
                      {supersededInvs.length > 0
                        ? `Supersede & Re-Issue (${createWithGst ? `${configuredRoomGst}% GST` : 'No GST'})`
                        : existingActiveForTarget.length > 0
                        ? `Generate Split Invoice (${createWithGst ? `${configuredRoomGst}% GST` : 'No GST'})`
                        : `Generate Official Invoice (${createWithGst ? `${configuredRoomGst}% GST` : 'No GST'})`}
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </>
  );
}
