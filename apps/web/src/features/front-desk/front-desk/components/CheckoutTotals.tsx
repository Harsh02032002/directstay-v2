import React from 'react';
import type { ScreenModel } from '../types';

export default function CheckoutTotals({ model, calc, halfGstRate, halfGstAmt, effectiveAlreadyPaidPreview, effectiveBalanceBeforeSettle, activeCollectAmount, liveCoModeLabel, remainingDueAfterCollect }: { model: ScreenModel; calc: ReturnType<ScreenModel['computeConfirmGuestFinancials']>; halfGstRate: string; halfGstAmt: number; effectiveAlreadyPaidPreview: number; effectiveBalanceBeforeSettle: number; activeCollectAmount: number; liveCoModeLabel: string; remainingDueAfterCollect: number }) {
  // Room and food/services can carry different GST rates (e.g. 12% room, 5% food): then a single % label is wrong.
  const mixedGstRates = Math.abs(calc.gstAmount - (calc.subtotal * calc.gstRate) / 100) > 0.5;
  const {
    checkoutConfirmGuest,
  } = model;

  return (
    <>
                <div className="bg-[#FFFDF7] text-[#263449] p-4 rounded-xl border-2 border-[#E6D9B3] space-y-2 font-mono text-xs shadow-2xs">
                  <div className="flex justify-between items-center border-b border-[#E6D9B3] pb-2">
                    <span className="text-[color:var(--ds-accent-dark,#8B691E)] font-serif font-bold text-xs uppercase">
                      3. Final Bill & GST Summary ({calc.nights} Night{calc.nights > 1 ? 's' : ''})
                    </span>
                    <span className="text-[11px] font-bold text-[#263449] bg-[#FBF4E0] px-2.5 py-0.5 rounded border border-[#E6D9B3]">
                      Room {checkoutConfirmGuest.roomNumber}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-[11.5px]">
                    <div className="flex justify-between">
                      <span className="text-[#3E5068] font-semibold">Room Tariff Charges:</span>
                      <span className="font-bold text-[color:var(--ds-primary,#17120F)]">₹{calc.roomCharges.toLocaleString('en-IN')}</span>
                    </div>
                    {calc.extraBedTotal > 0 && (
                      <div className="flex justify-between">
                        <span className="text-[#3E5068] font-semibold">Extra Bed Charges:</span>
                        <span className="font-bold text-[color:var(--ds-primary,#17120F)]">₹{calc.extraBedTotal.toLocaleString('en-IN')}</span>
                      </div>
                    )}
                    {calc.extraPersonTotal > 0 && (
                      <div className="flex justify-between">
                        <span className="text-[#3E5068] font-semibold">Extra Person / Guest Charges:</span>
                        <span className="font-bold text-[color:var(--ds-primary,#17120F)]">₹{calc.extraPersonTotal.toLocaleString('en-IN')}</span>
                      </div>
                    )}
                    {calc.earlyCheckInTotal > 0 && (
                      <div className="flex justify-between">
                        <span className="text-[#3E5068] font-semibold">Early Check-In Charges:</span>
                        <span className="font-bold text-[color:var(--ds-primary,#17120F)]">₹{calc.earlyCheckInTotal.toLocaleString('en-IN')}</span>
                      </div>
                    )}
                    {(calc.foodSum > 0 || calc.laundrySum > 0 || calc.otherExtrasSum > 0) && (
                      <div className="flex justify-between">
                        <span className="text-[#3E5068] font-semibold">Food / Laundry / Room Services:</span>
                        <span className="font-bold text-[color:var(--ds-primary,#17120F)]">₹{(calc.foodSum + calc.laundrySum + calc.otherExtrasSum).toLocaleString('en-IN')}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-bold text-[#D92D4B]">
                      <span>Room Damage / Fine Penalty:</span>
                      <span>₹{calc.damageSum.toLocaleString('en-IN')}</span>
                    </div>
                    {calc.discountVal > 0 && (
                      <div className="flex justify-between text-[#15805D] font-bold">
                        <span>Less: Discount:</span>
                        <span>-₹{calc.discountVal.toLocaleString('en-IN')}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-[#E6D9B3] pt-1.5 font-bold text-[color:var(--ds-primary,#17120F)]">
                      <span>Taxable Subtotal:</span>
                      <span>₹{calc.subtotal.toLocaleString('en-IN')}</span>
                    </div>
                    {calc.gstAmount > 0 ? (
                      <>
                        <div className="flex justify-between text-[#3E5068] font-semibold">
                          <span>Add: CGST{mixedGstRates ? '' : ` (${halfGstRate}%)`}:</span>
                          <span className="text-[color:var(--ds-primary,#17120F)] font-bold">₹{halfGstAmt.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-[#3E5068] font-semibold">
                          <span>Add: SGST{mixedGstRates ? '' : ` (${halfGstRate}%)`}:</span>
                          <span className="text-[color:var(--ds-primary,#17120F)] font-bold">₹{halfGstAmt.toLocaleString('en-IN')}</span>
                        </div>
                        <div className="flex justify-between text-[color:var(--ds-accent-dark,#8B691E)] font-bold">
                          <span>
                            {calc.roomGstRate <= 0
                              ? `Food/Service GST (${calc.gstRate}% — Room 0% Non-GST):`
                              : mixedGstRates
                              ? `Total GST (Room ${calc.gstRate}% + Food/Services at their own rate):`
                              : `Total GST (${calc.gstRate}% = CGST + SGST):`}
                          </span>
                          <span>₹{calc.gstAmount.toLocaleString('en-IN')}</span>
                        </div>
                      </>
                    ) : (
                      <div className="text-[11px] text-[color:var(--ds-accent-dark,#8B691E)] font-bold">
                        Without GST Active — Printed as ROOM BILL (₹0 Tax)
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-extrabold text-[color:var(--ds-primary,#17120F)] border-t-2 border-[#D4AD50] pt-1.5">
                      <span>Grand Total Invoice Amount:</span>
                      <span>₹{calc.grandTotal.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between text-[#15805D] font-bold">
                      <span>Less: Advance / Already Paid:</span>
                      <span>-₹{effectiveAlreadyPaidPreview.toLocaleString('en-IN')}</span>
                    </div>
                    {calc.settledFood?.hasSettledFoodInvoice && calc.settledFood.pendingFoodDue > 0 && (
                      <div className="px-2.5 py-2 rounded-lg bg-amber-50 border-2 border-amber-400 text-[11px] font-sans font-semibold text-amber-950">
                        ⚠ Separate Food Bill {calc.settledFood.pendingFoodInvoiceNumbers.join(', ')}: ₹{calc.settledFood.pendingFoodDue.toLocaleString('en-IN')} still to collect. It is not part of this total. Collect it before check-out: Invoices → Record Payment.
                      </div>
                    )}
                    {calc.settledFood?.hasSettledFoodInvoice && !(calc.settledFood.pendingFoodDue > 0) && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-sans font-semibold text-emerald-900">
                        ✓ Separate Food Invoice ({calc.settledFood.invoiceNumbers.join(', ')}) already finalized &amp; paid (₹{calc.settledFood.settledFoodPaid.toLocaleString('en-IN')}) — excluded from re-billing.
                      </div>
                    )}
                    {calc.refundDue > 0 && (
                      <div className="flex justify-between text-xs font-extrabold text-indigo-800 bg-indigo-50 border border-indigo-200 px-2.5 py-1.5 rounded-lg">
                        <span>Excess Retained Payment (Guest Credit / Refundable):</span>
                        <span>₹{calc.refundDue.toLocaleString('en-IN')}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-xs font-bold border-t border-[#E6D9B3] pt-1.5 text-[color:var(--ds-accent-dark,#8B691E)]">
                      <span>Outstanding Before Settlement:</span>
                      <span>₹{effectiveBalanceBeforeSettle.toLocaleString('en-IN')}</span>
                    </div>
                    {Number(activeCollectAmount) > 0 && (
                      <div className="flex justify-between text-[#15805D] font-bold">
                        <span>Collecting Now ({liveCoModeLabel}):</span>
                        <span>-₹{Number(activeCollectAmount).toLocaleString('en-IN')}</span>
                      </div>
                    )}
                    <div
                      className={`flex justify-between text-sm font-extrabold border-t border-[#E6D9B3] pt-1.5 ${
                        remainingDueAfterCollect <= 0 ? 'text-[#15805D]' : 'text-[#D92D4B]'
                      }`}
                    >
                      <span>Remaining Balance After Check-Out:</span>
                      <span>
                        ₹{remainingDueAfterCollect.toLocaleString('en-IN')}{' '}
                        {remainingDueAfterCollect <= 0 ? '(Fully Paid)' : '(Due)'}
                      </span>
                    </div>
                  </div>
                </div>
    </>
  );
}
