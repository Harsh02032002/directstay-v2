import React from 'react';
import { HybridSplitPaymentBox, createInitialHybridRows } from '../.././HybridSplitPaymentBox';
import { isActiveInvoice, isSeparateFoodOnlyInvoiceRecord } from '@directstay/shared/billing/stayBilling';
import { Landmark, Check, CreditCard } from 'lucide-react';
import type { ScreenModel } from '../types';
import AncillaryCharges from '../forms/AncillaryCharges';

export default function CheckoutInvoice({ model }: { model: ScreenModel }) {
  const {
    isCheckoutFormOpen, setIsCheckoutFormOpen, selectedCheckInId, handleCheckInSelected, checkins,
    activeCheckin, calculateStayTotals, invoices, configuredDefaultGst, isGstBillingEnabled,
    setIsGstBillingEnabled, checkoutGstRate, setCheckoutGstRate, discount, setDiscount,
    isAmountOverridden, setIsAmountOverridden, setCheckoutPayAmount, checkoutPayAmount, isFullyPending,
    checkoutPayMethod, setCheckoutHybridRows, setCheckoutPayMethod, checkoutNotes, setCheckoutNotes,
    checkoutHybridRows, handleExecuteCheckout,
  } = model;

  return (
    <>
      {isCheckoutFormOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center bg-black/60 p-4">
          <div className="relative bg-white rounded-2xl border border-luxury-brown-100 shadow-2xl max-w-2xl w-full overflow-hidden no-print flex flex-col max-h-[90vh]">
            
            <div className="bg-luxury-brown-950 text-white p-5 flex justify-between items-center border-b">
              <div>
                <h3 className="text-lg font-serif font-medium text-luxury-gold-300 flex items-center gap-2">
                  <Landmark className="w-5 h-5 text-luxury-gold-400" /> Complete Stay Checkout & Generate GST Invoice
                </h3>
                <p className="text-[10px] text-luxury-brown-200 uppercase tracking-widest font-mono">
                  Calculates 18% standard hoteliery GST automatically
                </p>
              </div>
              <button 
                onClick={() => setIsCheckoutFormOpen(false)}
                className="text-white hover:text-gray-300 p-1 rounded-md"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
              {/* Select active check-in */}
              <div className="space-y-1.5 bg-luxury-beige-50 p-4 rounded-xl border">
                <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Select Active Guest Stay Occupant *</label>
                <select
                  required
                  value={selectedCheckInId}
                  onChange={(e) => handleCheckInSelected(e.target.value)}
                  className="w-full px-3 py-2 border border-luxury-brown-200 bg-white rounded-lg text-sm font-serif font-bold text-luxury-brown-950"
                >
                  <option value="">-- Choose active stay occupant --</option>
                  {checkins.filter(c => !c.checkedOutDateTime).map(c => (
                    <option key={c.id} value={c.id}>
                      Room {c.roomNumber} - {c.guestName} (Checked in: {c.checkInDate})
                    </option>
                  ))}
                </select>
              </div>

              {activeCheckin && (() => {
                const activeTotals = calculateStayTotals(activeCheckin);
                return (
                  <>
                    {/* Tabbed breakdown details */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="p-2.5 bg-gray-50 rounded-xl border text-center">
                        <span className="text-gray-400 text-[9px] uppercase block">Room stay rate</span>
                        <span className="font-bold text-luxury-brown-950">₹{Number(activeCheckin.roomRate || 0).toLocaleString()}/night</span>
                      </div>
                      <div className="p-2.5 bg-gray-50 rounded-xl border text-center relative overflow-hidden flex flex-col justify-center min-h-[50px]">
                        <span className="text-gray-400 text-[9px] uppercase block">Stay nights</span>
                        <span className="font-bold text-luxury-brown-950">
                          {activeTotals.nights} nights
                        </span>
                        {activeTotals.isLateCheckout && (
                          <span className="absolute bottom-0 left-0 right-0 bg-[#9E2A2B] text-[7.5px] text-white uppercase font-mono py-0.5 tracking-tighter">
                            Late Checkout Active (+1 Day)
                          </span>
                        )}
                      </div>
                      {activeCheckin.companyName && (
                        <div className="p-2.5 bg-blue-50/50 rounded-xl border text-center md:col-span-2 col-span-2">
                          <span className="text-blue-500 text-[9px] uppercase block">Corporate Entity Details</span>
                          <span className="font-bold text-blue-900 block truncate">{activeCheckin.companyName}</span>
                          {activeCheckin.gstNumber && <span className="font-mono text-[9px] text-blue-700">GST: {activeCheckin.gstNumber}</span>}
                        </div>
                      )}
                    </div>

                  {/* SECTION A: REGISTER ANCILLARY CHARGES & ROOM DAMAGE / FINE BEFORE CHECKOUT */}
        <AncillaryCharges model={model} />

                  {/* SECTION B: BILLING TOTALS & BREAKDOWN */}
                  {(() => {
                    const math = calculateStayTotals(activeCheckin);
                    return (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Left column: Bill breakdown */}
                        <div className="space-y-2 border p-3 rounded-xl bg-gray-50/50">
                          <h5 className="font-mono uppercase font-bold text-[color:var(--ds-accent-2,#C5A059)] border-b pb-1">Stay Invoice Math</h5>
                          <div className="space-y-1 text-xs">
                            <div className="flex justify-between">
                              <span>Lodging Tariffs ({math.nights} {math.nights === 1 ? 'Night' : 'Nights'}):</span>
                              <span className="font-mono font-bold">₹{math.roomCharges.toLocaleString()}</span>
                            </div>
                            {math.extraPersonTotal > 0 && (
                              <div className="flex justify-between">
                                <span>Extra Person / Guest Charges:</span>
                                <span className="font-mono font-bold">₹{math.extraPersonTotal.toLocaleString()}</span>
                              </div>
                            )}
                            {math.extraBedTotal > 0 && (
                              <div className="flex justify-between text-amber-900">
                                <span>Extra Bed Charges:</span>
                                <span className="font-mono font-bold">₹{math.extraBedTotal.toLocaleString()}</span>
                              </div>
                            )}
                            <div className="flex justify-between">
                              <span>Ancillary Extras Total:</span>
                              <span className="font-mono font-bold">₹{math.extrasTotal.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Subtotal before Tax:</span>
                              <span className="font-mono font-bold">₹{math.subtotal.toLocaleString()}</span>
                            </div>

                            {/* With GST vs No GST Switch (Locked if stay invoice already exists) */}
                            {(() => {
                              const existingStayInv = activeCheckin
                                ? invoices.find(
                                    inv =>
                                      isActiveInvoice(inv) &&
                                      !inv.isSeparateInvoice &&
                                      !isSeparateFoodOnlyInvoiceRecord(inv) &&
                                      (inv.bookingId === activeCheckin.id || inv.checkInId === activeCheckin.id)
                                  )
                                : undefined;
                              if (existingStayInv) {
                                const lockedHasGst =
                                  !existingStayInv.isWithoutGst &&
                                  ((existingStayInv.gstRate !== undefined && Number(existingStayInv.gstRate) > 0) ||
                                    (existingStayInv.gstRate === undefined && Number(existingStayInv.gst || 0) > 0));
                                return (
                                  <div className="py-2 border-t border-b border-dashed my-2 space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[10px] font-mono uppercase font-bold text-gray-600">
                                        Locked Invoice Mode ({existingStayInv.invoiceNumber}):
                                      </span>
                                      <span
                                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                                          lockedHasGst
                                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                            : 'bg-amber-50 text-amber-800 border-amber-300'
                                        }`}
                                      >
                                        🔒 {lockedHasGst ? `With GST (${existingStayInv.gstRate || configuredDefaultGst}%)` : 'No GST (0%)'}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-amber-800">
                                      GST cannot be edited on an existing invoice. Generate a separate invoice if another GST mode is required.
                                    </p>
                                  </div>
                                );
                              }
                              return (
                                <div className="py-2 border-t border-b border-dashed my-2">
                                  <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-gray-800">
                                    <input
                                      type="checkbox"
                                      checked={isGstBillingEnabled}
                                      onChange={e => {
                                        const checked = e.target.checked;
                                        setIsGstBillingEnabled(checked);
                                        if (checked && checkoutGstRate <= 0) {
                                          setCheckoutGstRate(configuredDefaultGst > 0 ? configuredDefaultGst : 5);
                                        }
                                      }}
                                      className="w-4 h-4 accent-emerald-700 rounded cursor-pointer"
                                    />
                                    <span>
                                      GST Invoice ({configuredDefaultGst > 0 ? configuredDefaultGst : 5}% Room GST from Settings)
                                    </span>
                                  </label>
                                </div>
                              );
                            })()}

                            {(() => {
                              const activeRate = isGstBillingEnabled ? checkoutGstRate : 0;
                              if (activeRate <= 0) {
                                return (
                                  <div className="text-[10px] font-mono font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded">
                                    Without GST — Printed as ROOM BILL (₹0 Tax)
                                  </div>
                                );
                              }
                              const halfRate = (activeRate / 2).toFixed(1).replace(/\.0$/, '');
                              const totalGstVal = Number(math.gst || 0);
                              const halfGstVal = parseFloat((totalGstVal / 2).toFixed(2));
                              return (
                                <div className="space-y-1 text-[11px] font-mono text-gray-600">
                                  <div className="flex justify-between">
                                    <span>CGST ({halfRate}%):</span>
                                    <span>₹{halfGstVal.toLocaleString('en-IN')}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span>SGST ({halfRate}%):</span>
                                    <span>₹{halfGstVal.toLocaleString('en-IN')}</span>
                                  </div>
                                  <div className="flex justify-between font-bold text-[color:var(--ds-accent-dark,#8B691E)]">
                                    <span>Total GST ({activeRate}% = CGST + SGST):</span>
                                    <span>₹{totalGstVal.toLocaleString('en-IN')}</span>
                                  </div>
                                </div>
                              );
                            })()}
                            
                            <div className="flex justify-between items-center gap-2 pt-1 border-t border-dashed">
                              <span>Apply Discount (₹):</span>
                              <input
                                type="number"
                                min={0}
                                placeholder="0"
                                value={discount > 0 ? discount : ''}
                                onChange={(e) => setDiscount(e.target.value === '' ? 0 : Number(e.target.value))}
                                className="w-24 px-2 py-0.5 border rounded text-right font-mono text-xs font-bold text-emerald-700 bg-white"
                              />
                            </div>

                            <div className="flex justify-between font-bold text-sm text-luxury-brown-950 border-t pt-1.5 mt-2">
                              <span>Grand Total Bill:</span>
                              <span>₹{Math.max(0, math.grandTotal).toLocaleString()}</span>
                            </div>
                          </div>
                        </div>

                        {/* Right column: Payments & Ledger Balance */}
                        <div className="space-y-2 border p-3 rounded-xl bg-[color:var(--ds-accent-2,#C5A059)]/5">
                          <h5 className="font-mono uppercase font-bold text-[color:var(--ds-accent-2,#C5A059)] border-b pb-1">Payment Ledger Diagnostics</h5>
                          <div className="space-y-1 text-xs">
                            <div className="flex justify-between">
                              <span>Advance Deposit:</span>
                              <span className="font-mono text-emerald-700 font-bold">₹{Number(activeCheckin.advanceAmount || 0).toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Subsequent Payments:</span>
                              <span className="font-mono text-emerald-700 font-bold">
                                ₹{((activeCheckin.payments || []).filter(p => p.paymentType !== 'Advance Deposit').reduce((sum, p) => sum + p.amount, 0)).toLocaleString()}
                              </span>
                            </div>
                            <div className="flex justify-between font-bold text-emerald-700">
                              <span>Total Payments Made:</span>
                              <span className="font-mono">₹{math.totalPaid.toLocaleString()}</span>
                            </div>

                            <div className="flex justify-between font-bold text-sm text-luxury-brown-950 border-t pt-1.5 mt-2">
                              <span>Remaining Due Amount:</span>
                              <span className={`font-mono font-bold ${math.dueAmount > 0 ? 'text-[#9E2A2B]' : 'text-emerald-700'}`}>
                                ₹{Math.max(0, math.dueAmount).toLocaleString()}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* SECTION C: SETTLEMENT TRANSACTION FOR CHECKOUT */}
                  {(() => {
                    const math = calculateStayTotals(activeCheckin);
                    const realDue = math.dueAmount > 0 ? math.dueAmount : 0;

                    return (
                      <div className="p-4 border border-[#9E2A2B]/20 bg-slate-50 rounded-xl space-y-4">
                        <h4 className="text-xs uppercase font-mono tracking-wider text-luxury-brown-950 font-bold flex items-center justify-between border-b pb-2">
                          <span className="flex items-center gap-1.5">
                            <CreditCard className="w-4 h-4 text-[#9E2A2B]" /> Settle & Clear Stay Dues
                          </span>
                          <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 text-[10px] font-bold rounded-full font-mono flex items-center gap-1">
                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping"></span>
                            Available / Paid: ₹{math.totalPaid.toLocaleString()}
                          </span>
                        </h4>

                        {/* 4-Column Financial Ledger Grid */}
                        {(() => {
                          const depositVal = activeCheckin.depositBalance ?? 0;
                          const appliedDeposit = Math.min(realDue, depositVal);
                          const remainingDue = realDue - appliedDeposit;
                          const finalAmount = math.grandTotal > 0 ? math.grandTotal : 0;

                          return (
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-luxury-brown-950 text-white p-4 rounded-xl font-mono text-xs border border-luxury-gold-550/20">
                              <div className="border-r border-white/10 pr-2">
                                <span className="text-luxury-gold-300 uppercase block text-[9px] font-bold">Final Amount</span>
                                <span className="text-sm font-bold block text-slate-100">₹{finalAmount.toLocaleString()}</span>
                                <span className="text-[9px] text-zinc-400 block mt-0.5">Stay with taxes</span>
                              </div>
                              <div className="border-r border-white/10 pr-2">
                                <span className="text-luxury-gold-300 uppercase block text-[9px] font-bold">Paid Amount</span>
                                <span className="text-sm font-bold block text-emerald-400">₹{math.totalPaid.toLocaleString()}</span>
                                <span className="text-[9px] text-zinc-400 block mt-0.5">Paid so far</span>
                              </div>
                              <div className="border-r border-white/10 pr-2">
                                <span className="text-luxury-gold-300 uppercase block text-[9px] font-bold">Deposit Amount</span>
                                <span className="text-sm font-bold block text-slate-100">₹{depositVal.toLocaleString()}</span>
                                <span className="text-[9px] text-emerald-300 block mt-0.5">Applied: -₹{appliedDeposit.toLocaleString()}</span>
                              </div>
                              <div>
                                <span className="text-[color:var(--ds-accent-dark,#8B691E)] uppercase block text-[9px] font-bold tracking-widest">Due Amount</span>
                                <span className="text-sm font-bold block text-[#263449]">₹{remainingDue.toLocaleString()}</span>
                                <span className="text-[9px] text-zinc-300 block mt-0.5">Net outstanding</span>
                              </div>
                            </div>
                          );
                        })()}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <span className="font-bold text-gray-700 block text-xs">Hotel Policy Mandate</span>
                            <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-[11px] text-blue-900 leading-normal">
                              <strong>Flexible Settlement Enabled!</strong> You can edit the amount received if the guest is paying partially, has a custom corporate arrangement, or has departed with pending credit. Dues remaining will be saved on their ledger.
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex justify-between items-center">
                              <span className="font-bold text-gray-700 block text-xs">Amount Received (₹) *</span>
                              {isAmountOverridden && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsAmountOverridden(false);
                                    const totals = calculateStayTotals(activeCheckin);
                                    const rDue = totals.dueAmount > 0 ? totals.dueAmount : 0;
                                    const depVal = activeCheckin.depositBalance ?? 0;
                                    const remDue = rDue - Math.min(rDue, depVal);
                                    setCheckoutPayAmount(parseFloat(remDue.toFixed(2)));
                                  }}
                                  className="text-[10px] text-[#9E2A2B] hover:underline font-mono font-bold"
                                >
                                  [Reset to Due]
                                </button>
                              )}
                            </div>
                            {(() => {
                              const depVal = activeCheckin.depositBalance ?? 0;
                              const remDue = realDue - Math.min(realDue, depVal);
                              return (
                                <>
                                  <input
                                    type="number"
                                    min={0}
                                    value={checkoutPayAmount}
                                    onChange={(e) => {
                                      setCheckoutPayAmount(Number(e.target.value));
                                      setIsAmountOverridden(true);
                                    }}
                                    className={`w-full px-3 py-2 border-2 rounded-lg font-mono font-bold text-sm focus:outline-none ${
                                      checkoutPayAmount < remDue 
                                        ? 'border-amber-400 bg-amber-50/20 text-amber-800 focus:border-amber-500' 
                                        : 'border-emerald-400 bg-emerald-50/10 text-emerald-800 focus:border-emerald-500'
                                    }`}
                                  />
                                  <div className="text-[10px] font-medium leading-relaxed">
                                    {checkoutPayAmount > remDue ? (
                                      <span className="text-emerald-700">
                                        ✓ Overpayment! Excess <strong>₹{(checkoutPayAmount - remDue).toLocaleString()}</strong> will be saved to Guest Deposit Balance.
                                      </span>
                                    ) : checkoutPayAmount < remDue ? (
                                      <span className="text-amber-600 font-bold block">
                                        ⚠️ Partial Checkout! Outstanding balance of <strong>₹{(remDue - checkoutPayAmount).toLocaleString()}</strong> will remain on the Guest Stay Ledger as credit due.
                                      </span>
                                    ) : (
                                      <span className="text-emerald-700 font-bold">
                                        ✓ Perfect Settlement! Dues fully cleared (₹0.00 outstanding).
                                      </span>
                                    )}
                                  </div>
                                </>
                              );
                            })()}
                          </div>
                        </div>

                        {!isFullyPending && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1">
                              <span className="font-bold text-gray-700 block">Payment Method *</span>
                              <select
                                value={checkoutPayMethod}
                                onChange={(e) => {
                                  const v = e.target.value as any;
                                  if (v === 'Hybrid') {
                                    setCheckoutHybridRows(createInitialHybridRows(Number(checkoutPayAmount) || 0, ['Cash', 'UPI', 'Card', 'Bank']));
                                  }
                                  setCheckoutPayMethod(v);
                                }}
                                className="w-full px-3 py-1.5 border bg-white rounded-lg font-bold text-xs"
                              >
                                <option value="UPI">UPI Sync / QR Scanner</option>
                                <option value="Cash">Cash Drawer</option>
                                <option value="Card">Terminal POS Card Reader</option>
                                <option value="Bank">Direct NetBanking Transfer</option>
                                <option value="Hybrid">⇄ Hybrid / Split Payment</option>
                              </select>
                            </div>

                            <div className="space-y-1">
                              <span className="font-bold text-gray-700 block">Transaction Notes / Reference</span>
                              <input
                                type="text"
                                placeholder="e.g. UPI ID or reference number"
                                value={checkoutNotes}
                                onChange={(e) => setCheckoutNotes(e.target.value)}
                                className="w-full px-3 py-1.5 border rounded-lg text-xs"
                              />
                            </div>
                            {checkoutPayMethod === 'Hybrid' && (
                              <div className="md:col-span-2">
                                <HybridSplitPaymentBox
                                  rows={checkoutHybridRows}
                                  onChange={(rows) => {
                                    setCheckoutHybridRows(rows);
                                    const sum = Math.round(rows.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0) * 100) / 100;
                                    setCheckoutPayAmount(sum);
                                  }}
                                  modes={['Cash', 'UPI', 'Card', 'Bank']}
                                  targetAmount={Number(checkoutPayAmount) || 0}
                                  compact
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  </>
                );
              })()}
            </div>

            <div className="p-4 bg-gray-50 border-t flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsCheckoutFormOpen(false)}
                className="px-4 py-2 border rounded-lg font-bold text-gray-700 bg-white hover:bg-gray-100 transition-colors cursor-pointer text-xs"
              >
                Cancel Checkout
              </button>
              <button
                type="button"
                onClick={handleExecuteCheckout}
                disabled={!selectedCheckInId}
                className="px-6 py-2 bg-[#9E2A2B] hover:bg-[#802223] disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold rounded-lg shadow-md transition-all active:scale-98 cursor-pointer text-xs flex items-center gap-1"
              >
                <Check className="w-4 h-4" /> Verify Settlement & Checkout Guest
              </button>
            </div>

          </div>
        </div>
      )}
    </>
  );
}
