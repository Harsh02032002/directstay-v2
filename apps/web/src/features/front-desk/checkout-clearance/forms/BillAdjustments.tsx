import React, { useState } from 'react';
import { Info } from 'lucide-react';
import { formatINRDecimal } from '../../../../shared/lib/formatters';
import { CHECKOUT_GST_MODE_LABELS, type CheckoutClearanceModel } from '../hooks/useCheckoutClearance';

export default function BillAdjustments({ model }: { model: CheckoutClearanceModel }) {
  const {
    nights, roomTariffTotal, waterBottleEnabled, extrasTotal, discount, setDiscount,
    isGstLockedByExistingInvoice, existingInvoice, isGstEnabled, gstAmount, isInclusiveGst,
    configuredRoomGst, setIsGstEnabled, setIsInclusiveGst, cgstAmt, sgstAmt, grandTotal, paymentsList,
    alreadyPaid, refundableExcess, netOutstanding, nightsOverride, setNightsOverride, autoNights,
    applyNegotiatedTotal, invoiceGstMode, gstModeChangedFromInvoice, existingBillIsDraft, selectedGstMode,
  } = model;
  const [agreedTotal, setAgreedTotal] = useState('');

  return (
    <>
          {/* SECTION B: BILL ADJUSTMENTS & ADVANCE DEDUCTION */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2 border p-4 rounded-xl bg-slate-50/70">
              <h5 className="font-mono uppercase font-bold text-[color:var(--ds-accent-dark,#8B691E)] border-b pb-1.5">
                Checkout Bill Calculation
              </h5>
              <div className="space-y-1.5">
                <div className="flex justify-between items-center gap-2">
                  <span>
                    Billable Nights
                    {nightsOverride > 0 ? (
                      <button
                        type="button"
                        onClick={() => setNightsOverride(0)}
                        className="ml-1.5 text-[10px] font-bold text-sky-700 underline"
                        title="Use nights from check-in/check-out dates"
                      >
                        Reset to auto ({autoNights})
                      </button>
                    ) : (
                      <span className="ml-1.5 text-[10px] text-slate-500">(auto)</span>
                    )}
                  </span>
                  <span className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="One night less"
                      onClick={() => setNightsOverride(Math.max(1, nights - 1))}
                      className="w-6 h-6 rounded border bg-white font-bold"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={366}
                      aria-label="Billable nights"
                      value={nights}
                      onChange={(e) => {
                        const n = Math.floor(Number(e.target.value));
                        if (Number.isFinite(n) && n >= 1 && n <= 366) setNightsOverride(n);
                      }}
                      className="w-14 px-1 py-1 border rounded text-center font-mono font-bold bg-white"
                    />
                    <button
                      type="button"
                      aria-label="One night more"
                      onClick={() => setNightsOverride(Math.min(366, nights + 1))}
                      className="w-6 h-6 rounded border bg-white font-bold"
                    >
                      +
                    </button>
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Room & Stay Charges ({nights} Night(s)):</span>
                  <span className="font-mono font-bold">{formatINRDecimal(roomTariffTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{waterBottleEnabled ? 'Food (Pre-Tax), Water, Laundry & Fines:' : 'Food (Pre-Tax), Laundry & Extras:'}</span>
                  <span className="font-mono font-bold">{formatINRDecimal(extrasTotal)}</span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-dashed">
                  <span>Discount / Concession (₹):</span>
                  <input
                    type="number"
                    min={0}
                    value={discount}
                    onChange={(e) => setDiscount(Math.max(0, Number(e.target.value)))}
                    className="w-24 px-2 py-1 border rounded text-right font-mono font-bold text-emerald-700 bg-white"
                  />
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span title="Enter the final amount agreed with the guest; the discount is calculated for you.">
                    Guest pays (final ₹):
                  </span>
                  <span className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      placeholder="e.g. 4500"
                      aria-label="Final amount agreed with guest"
                      value={agreedTotal}
                      onChange={(e) => setAgreedTotal(e.target.value)}
                      className="w-24 px-2 py-1 border rounded text-right font-mono font-bold bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (applyNegotiatedTotal(Number(agreedTotal)) !== null) setAgreedTotal('');
                      }}
                      className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-bold"
                    >
                      Apply
                    </button>
                  </span>
                </div>

                {/* GST billing mode: Non-GST / GST Extra / Including GST. When a bill is already made for this
                    stay it opens on that bill's mode; picking another one re-issues the bill at check-out. */}
                <div className="py-2.5 border-t border-b border-dashed space-y-2">
                  {isGstLockedByExistingInvoice && invoiceGstMode && (
                    <div
                      data-testid="checkout-gst-existing-bill"
                      className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-1"
                    >
                      <div className="text-[11px] font-bold text-amber-900 flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {existingBillIsDraft ? 'Draft bill' : 'Bill already made'} ({existingInvoice?.invoiceNumber}):{' '}
                          {CHECKOUT_GST_MODE_LABELS[invoiceGstMode]}
                        </span>
                      </div>
                      <p className="text-[10px] text-amber-800">
                        {existingBillIsDraft
                          ? gstModeChangedFromInvoice
                            ? `The final bill will be made as ${CHECKOUT_GST_MODE_LABELS[selectedGstMode]}.`
                            : 'You can pick another GST mode below. The final bill at check-out uses it.'
                          : gstModeChangedFromInvoice
                          ? `Check-out will mark bill ${existingInvoice?.invoiceNumber || ''} Superseded and make a new bill with a new number.`
                          : 'You can pick another GST mode below. The bill is then re-issued with a new number at check-out.'}
                      </p>
                    </div>
                  )}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase font-bold text-slate-600">
                        GST Billing Mode (3 Options)
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${
                          !isGstEnabled
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : isInclusiveGst
                            ? 'bg-blue-50 text-blue-800 border-blue-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {!isGstEnabled
                          ? 'Non-GST (0%)'
                          : isInclusiveGst
                          ? `Including GST (${configuredRoomGst}%)`
                          : `GST Extra (+${configuredRoomGst}%)`}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        data-testid="checkout-gst-mode-non_gst"
                        onClick={() => {
                          setIsGstEnabled(false);
                          setIsInclusiveGst(false);
                        }}
                        className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                          !isGstEnabled
                            ? 'bg-amber-50 border-amber-400 text-amber-950 font-extrabold shadow-2xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold'
                        }`}
                      >
                        <div className="text-[11px] font-bold">Non-GST</div>
                        <div className="text-[9px] opacity-75">0% Tax</div>
                      </button>
                      <button
                        type="button"
                        data-testid="checkout-gst-mode-gst_extra"
                        onClick={() => {
                          setIsGstEnabled(true);
                          setIsInclusiveGst(false);
                        }}
                        className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                          isGstEnabled && !isInclusiveGst
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-extrabold shadow-2xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold'
                        }`}
                      >
                        <div className="text-[11px] font-bold">GST Extra</div>
                        <div className="text-[9px] opacity-75">+{configuredRoomGst}% on top</div>
                      </button>
                      <button
                        type="button"
                        data-testid="checkout-gst-mode-including_gst"
                        onClick={() => {
                          setIsGstEnabled(true);
                          setIsInclusiveGst(true);
                        }}
                        className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                          isGstEnabled && isInclusiveGst
                            ? 'bg-blue-50 border-blue-400 text-blue-950 font-extrabold shadow-2xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold'
                        }`}
                      >
                        <div className="text-[11px] font-bold">Including GST</div>
                        <div className="text-[9px] opacity-75">Reverse {configuredRoomGst}% split</div>
                      </button>
                    </div>
                  </div>

                  {isGstEnabled && gstAmount > 0 ? (
                    <div className="flex justify-between text-[11px] font-mono text-slate-600">
                      <span>CGST + SGST:</span>
                      <span className="font-bold text-[color:var(--ds-accent-dark,#8B691E)]">
                        {formatINRDecimal(cgstAmt)} + {formatINRDecimal(sgstAmt)} = {formatINRDecimal(gstAmount)}
                      </span>
                    </div>
                  ) : !isGstEnabled ? (
                    <div className="text-[11px] font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg">
                      Bill of Supply — ₹0.00 Tax
                    </div>
                  ) : null}
                </div>

                <div className="flex justify-between font-extrabold text-sm text-[color:var(--ds-primary,#17120F)] pt-1">
                  <span>Grand Total Payable:</span>
                  <span className="font-mono">{formatINRDecimal(grandTotal)}</span>
                </div>
              </div>
            </div>

            {/* Right Column: Advance & Prior Payments Ledger */}
            <div className="space-y-2.5 border p-4 rounded-xl bg-[#FBF4E0]/40 flex flex-col justify-between">
              <div className="space-y-2">
                <h5 className="font-mono uppercase font-bold text-[color:var(--ds-accent-dark,#8B691E)] border-b pb-1.5">
                  Advance & Prior Payments (Auto Carried Forward)
                </h5>
                {paymentsList.length === 0 ? (
                  <p className="text-[11px] text-slate-500 italic">
                    {alreadyPaid > 0
                      ? `Prior Advance Payment: ${formatINRDecimal(alreadyPaid)} linked to folio.`
                      : 'No prior advance or running payment recorded yet.'}
                  </p>
                ) : (
                  <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                    {paymentsList.map((p) => (
                      <div
                        key={p.id}
                        className="flex justify-between items-center text-[11px] bg-white px-2.5 py-1.5 rounded-lg border border-slate-200"
                      >
                        <span>
                          <strong>{p.paymentMethod}</strong> ({p.date}) • {p.transactionId}
                        </span>
                        <span className="font-mono font-bold text-emerald-700">
                          {formatINRDecimal(p.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-200">
                <div className="flex justify-between font-bold text-emerald-700">
                  <span>Total Advance / Paid So Far:</span>
                  <span className="font-mono">- {formatINRDecimal(alreadyPaid)}</span>
                </div>
                {refundableExcess > 0 ? (
                  <div className="flex justify-between font-extrabold text-sm text-indigo-700 bg-indigo-50 p-2 rounded-lg">
                    <span>Excess Advance (Refund Due to Guest):</span>
                    <span className="font-mono">{formatINRDecimal(refundableExcess)}</span>
                  </div>
                ) : (
                  <div className="flex justify-between font-extrabold text-sm text-[#9E2A2B] bg-rose-50 p-2 rounded-lg">
                    <span>Net Outstanding Balance to Clear:</span>
                    <span className="font-mono">{formatINRDecimal(netOutstanding)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
    </>
  );
}
