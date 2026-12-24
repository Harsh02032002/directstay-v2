import React from 'react';
import { solveDiscountForTotal } from '@directstay/shared/billing/negotiate';
import { calculateBill, r2 } from '@directstay/shared/billing/billCalculator';
import { isActiveInvoice, isSeparateFoodOnlyInvoiceRecord } from '@directstay/shared/billing/stayBilling';
import { STANDARD_EXEMPTION_REASONS } from '@directstay/shared/billing/invoiceNumbering';
import { extractDetailedFoodLinesForStay } from '@directstay/shared/print/pdfDownload';
import { UtensilsCrossed } from 'lucide-react';
import { HybridSplitPaymentBox, createInitialHybridRows } from '../../../billing/HybridSplitPaymentBox';
import type { ScreenModel } from '../types';

export default function CheckoutBillSplit({ model, calc, liveEval, matchedBookingForEval, effectiveAlreadyPaidPreview, effectiveBalanceBeforeSettle, splitRoomSettlingNow, splitFoodSettlingNow, activeCollectAmount, remainingDueAfterCollect }: { model: ScreenModel; calc: ReturnType<ScreenModel['computeConfirmGuestFinancials']>; liveEval: ReturnType<typeof import('@directstay/shared/billing/invoiceConditions').evaluateAndBuildInvoice>; matchedBookingForEval: import('@directstay/shared/types/pms').Booking | null; effectiveAlreadyPaidPreview: number; effectiveBalanceBeforeSettle: number; splitRoomSettlingNow: number; splitFoodSettlingNow: number; activeCollectAmount: number; remainingDueAfterCollect: number }) {
  const {
    invoices, checkoutConfirmGuest, setCoOv, hotelSettings, coOv, posOrders, useConfiguredPay,
    hotelPayCfg, coSplitFoodBill, setCoSplitFoodBill, setCoRoomSettleMode, setCoRoomSettleAmt,
    setCoRoomHybridRows, setCoFoodSettleMode, setCoFoodSettleAmt, setCoFoodHybridRows, coRoomSettleMode,
    coRoomSettleAmt, coRoomHybridRows, coFoodSettleMode, coFoodSettleAmt, coFoodHybridRows,
    computeConfirmGuestFinancials, coDamageAmount,
  } = model;
  const [agreedTotal, setAgreedTotal] = React.useState('');
  // "Guest pays" negotiation: find the discount that makes the grand total equal the agreed amount.
  const applyAgreedTotal = () => {
    const want = Math.round((Number(agreedTotal) || 0) * 100) / 100;
    if (!checkoutConfirmGuest || !(want > 0)) return;
    const fine = Number(coDamageAmount) || 0;
    const totalWith = (d: number) =>
      computeConfirmGuestFinancials(checkoutConfirmGuest, fine, { ...coOv, discount: String(d) }, { atCheckout: true }).grandTotal;
    const d = solveDiscountForTotal(totalWith, want);
    if (d === null) return;
    setCoOv((prev) => ({ ...prev, discount: String(d) }));
    setAgreedTotal('');
  };

  return (
    <>
                {(() => {
                  const existingStayInv = invoices.find(
                    inv =>
                      isActiveInvoice(inv) &&
                      !inv.isSeparateInvoice &&
                      !isSeparateFoodOnlyInvoiceRecord(inv) &&
                      (inv.bookingId === checkoutConfirmGuest.id || inv.checkInId === checkoutConfirmGuest.id)
                  );
                  return (
                    <div className="bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)]/60 rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--ds-accent,#C49A3A)]/30 pb-2">
                        <div>
                          <h4 className="font-serif font-bold text-[color:var(--ds-primary,#17120F)] text-sm">Bill Adjustments (edit before generating invoice)</h4>
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            Amounts are pre-filled automatically. Change any value to edit the final bill.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setCoOv({})}
                          className="px-3 py-1.5 bg-white hover:bg-slate-100 text-[#263449] border border-slate-300 rounded-lg font-bold text-[11px] cursor-pointer"
                        >
                          Reset to Auto
                        </button>
                      </div>

                      {/* With GST vs No GST Switch (Locked if stay invoice already exists) */}
                      {(() => {
                        if (existingStayInv) {
                          return (
                        <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[10px] font-mono uppercase font-bold text-amber-950">
                              🔒 Locked Invoice Tax Mode ({existingStayInv.invoiceNumber})
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded text-[11px] font-mono font-bold border ${
                                calc.roomGstRate > 0
                                  ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                  : 'bg-amber-100 text-amber-900 border-amber-300'
                              }`}
                            >
                              {calc.roomGstRate > 0 ? `With GST (${calc.roomGstRate}%)` : 'No GST (0% Bill)'}
                            </span>
                          </div>
                          <p className="text-[11px] text-amber-900">
                            GST cannot be edited on an already-generated invoice. Complete checkout here, and generate a separate invoice from Billing &amp; Invoices if another GST mode is needed.
                          </p>
                        </div>
                      );
                    }
                    const defaultRoomGst = Number(hotelSettings?.defaultGstRate ?? 5) || 5;
                    const curGstMode = coOv.gstMode || (calc.roomGstRate <= 0 ? 'non_gst' : checkoutConfirmGuest.roomRateIncludesGst ? 'including_gst' : 'gst_extra');
                    return (
                      <div className="p-3 bg-white border border-[color:var(--ds-accent,#C49A3A)]/40 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-mono uppercase font-bold text-luxury-brown-900 block">
                            GST Billing Mode *
                          </label>
                          <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded border ${
                            curGstMode === 'non_gst'
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : curGstMode === 'including_gst'
                              ? 'bg-blue-100 text-blue-900 border-blue-300'
                              : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                          }`}>
                            {curGstMode === 'non_gst' ? 'Non-GST (0% Bill of Supply)' : curGstMode === 'including_gst' ? `Including GST (${calc.roomGstRate}%)` : `GST Extra (+${calc.roomGstRate}%)`}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setCoOv(prev => ({
                                ...prev,
                                gstMode: 'non_gst',
                                gst: '0',
                              }));
                            }}
                            className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                              curGstMode === 'non_gst'
                                ? 'bg-amber-100 border-[color:var(--ds-accent,#C49A3A)] text-amber-950 font-bold shadow-xs'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                            }`}
                          >
                            <div className="text-xs font-bold">1. Non-GST (0%)</div>
                            <div className="text-[9px] text-slate-500 mt-0.5">Bill of Supply • No Tax</div>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCoOv(prev => ({
                                ...prev,
                                gstMode: 'gst_extra',
                                gst: String(defaultRoomGst),
                              }));
                            }}
                            className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                              curGstMode === 'gst_extra'
                                ? 'bg-emerald-100 border-emerald-500 text-emerald-950 font-bold shadow-xs'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                            }`}
                          >
                            <div className="text-xs font-bold">2. GST Extra (+{defaultRoomGst}%)</div>
                            <div className="text-[9px] text-slate-500 mt-0.5">Rate + GST Added on Top</div>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCoOv(prev => ({
                                ...prev,
                                gstMode: 'including_gst',
                                gst: String(defaultRoomGst),
                              }));
                            }}
                            className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                              curGstMode === 'including_gst'
                                ? 'bg-blue-100 border-blue-500 text-blue-950 font-bold shadow-xs'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                            }`}
                          >
                            <div className="text-xs font-bold">3. Including GST ({defaultRoomGst}%)</div>
                            <div className="text-[9px] text-slate-500 mt-0.5">Tariff Includes GST</div>
                          </button>
                        </div>
                        {curGstMode === 'non_gst' && (
                          <div className="mt-2 p-2.5 rounded-lg bg-amber-50 border border-amber-300 space-y-1.5">
                            <label className="text-[10px] font-mono uppercase font-bold text-amber-950 block">
                              Non-GST / Bill of Supply Exemption Reason{hotelSettings?.gstNumber && hotelSettings?.isGstEnabled !== false ? ' * (Required)' : ' (Optional)'}
                            </label>
                            <select
                              value={STANDARD_EXEMPTION_REASONS.includes((coOv.exemptionReason || '') as any) ? coOv.exemptionReason : ''}
                              onChange={e => {
                                if (e.target.value) {
                                  setCoOv(prev => ({ ...prev, exemptionReason: e.target.value }));
                                }
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-semibold text-[#263449]"
                            >
                              <option value="">-- Select Statutory Exemption Reason --</option>
                              {STANDARD_EXEMPTION_REASONS.map(reason => (
                                <option key={reason} value={reason}>{reason}</option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={coOv.exemptionReason || ''}
                              onChange={e => setCoOv(prev => ({ ...prev, exemptionReason: e.target.value }))}
                              placeholder="Or type legal exemption reason for Non-GST Bill of Supply"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs text-[#263449]"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] font-mono uppercase font-bold text-[#263449] block mb-1">
                        Billable Nights{' '}
                        <span className="normal-case font-normal text-slate-500">
                          (auto: {calc.autoNights})
                        </span>
                      </label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="One night less"
                          onClick={() => setCoOv((prev) => ({ ...prev, nights: String(Math.max(1, calc.nights - 1)) }))}
                          className="w-9 py-2 border border-slate-300 rounded-lg bg-white font-bold"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={366}
                          aria-label="Billable nights"
                          value={'nights' in coOv ? coOv.nights : String(calc.nights)}
                          onChange={(e) => setCoOv((prev) => ({ ...prev, nights: e.target.value }))}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono font-bold text-sm text-[#263449] text-center"
                        />
                        <button
                          type="button"
                          aria-label="One night more"
                          onClick={() => setCoOv((prev) => ({ ...prev, nights: String(Math.min(366, calc.nights + 1)) }))}
                          className="w-9 py-2 border border-slate-300 rounded-lg bg-white font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="text-[10px] font-mono uppercase font-bold text-emerald-800 block mb-1">
                        Guest pays (final ₹) → auto discount
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          placeholder="e.g. 4500"
                          aria-label="Final amount agreed with guest"
                          value={agreedTotal}
                          onChange={(e) => setAgreedTotal(e.target.value)}
                          className="w-full px-3 py-2 border border-emerald-300 rounded-lg bg-white font-mono font-bold text-sm text-[#263449]"
                        />
                        <button
                          type="button"
                          onClick={applyAgreedTotal}
                          className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                    {([
                      ['room', '1. Room Rent Total (₹)', calc.roomCharges],
                      ['extraBed', '2. Extra Bed / Mattress (₹)', calc.extraBedTotal],
                      ['extraPerson', 'Extra Person / Guest Charges (₹)', calc.extraPersonTotal],
                      ['food', '3. Food / Restaurant (₹)', calc.foodSum],
                      ['water', '4. Water / Laundry / Services (₹)', calc.laundrySum],
                      ['discount', 'Less: Discount (₹)', calc.discountVal],
                      ['paid', 'Advance / Paid Amount (₹)', calc.alreadyPaid]
                    ] as [string, string, number][]).map(([key, label, autoVal]) => (
                      <div key={key}>
                        <label className="text-[10px] font-mono uppercase font-bold text-[#263449] block mb-1">{label}</label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={key in coOv ? coOv[key] : String(autoVal)}
                          onChange={e => setCoOv(prev => ({ ...prev, [key]: e.target.value }))}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono font-bold text-sm text-[#263449]"
                        />
                      </div>
                    ))}
                  </div>

                  {calc.foodSum > 0 && (() => {
                    const detailedFoodItems = extractDetailedFoodLinesForStay({
                      invoice: existingStayInv || liveEval.invoice,
                      checkinRecord: checkoutConfirmGuest,
                      bookingRecord: matchedBookingForEval,
                      posOrders,
                    });
                    const nonFoodCharges = calc.charges.filter((c) => c.kind !== 'food');
                    const roomOnlyPreview = calculateBill({
                      charges: nonFoodCharges,
                      payments: [],
                      discount: calc.discountVal,
                      gstEnabled: calc.gstEnabled,
                      settings: calc.settings,
                    });
                    // Exact authoritative split totals: Room Split + Food Split === Grand Total to the paise
                    const foodSplitGrandTotal = Math.max(0, r2(calc.grandTotal - roomOnlyPreview.grandTotal));
                    const foodSplitGst = Math.max(0, r2(foodSplitGrandTotal - calc.foodSum));
                    const roomSplitBalanceDue = Math.max(0, r2(roomOnlyPreview.grandTotal - effectiveAlreadyPaidPreview));
                    const foodSplitBalanceDue = Math.max(0, r2(effectiveBalanceBeforeSettle - roomSplitBalanceDue));
                    const payModeChoices = useConfiguredPay
                      ? hotelPayCfg.options.map((o) => o.value)
                      : ['Cash', 'UPI', 'Card', 'Bank Transfer'];

                    return (
                      <div className="p-3.5 bg-amber-50/90 border-2 border-amber-300 rounded-xl space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <UtensilsCrossed className="w-4 h-4 text-amber-700" />
                            <div>
                              <span className="font-serif font-bold text-amber-950 text-xs block">
                                Food Bill Detected (₹{foodSplitGrandTotal.toLocaleString('en-IN')}) — Split Room &amp; Food Settlement
                              </span>
                              <span className="text-[10.5px] text-amber-800">
                                Settle Room Bill (no food) and Food Bill (item-wise) separately using Cash, UPI, Card, Bank, or Hybrid Split Payment.
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const nextOn = !coSplitFoodBill;
                              setCoSplitFoodBill(nextOn);
                              if (nextOn) {
                                const defRoomMode = payModeChoices.includes('UPI') ? 'UPI' : (payModeChoices[0] || 'UPI');
                                const defFoodMode = payModeChoices.includes('Cash') ? 'Cash' : (payModeChoices[0] || 'Cash');
                                setCoRoomSettleMode(defRoomMode);
                                setCoRoomSettleAmt(String(roomSplitBalanceDue));
                                setCoRoomHybridRows(createInitialHybridRows(roomSplitBalanceDue, payModeChoices));
                                setCoFoodSettleMode(defFoodMode);
                                setCoFoodSettleAmt(String(foodSplitBalanceDue));
                                setCoFoodHybridRows(createInitialHybridRows(foodSplitBalanceDue, payModeChoices));
                              }
                            }}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all shadow-xs ${
                              coSplitFoodBill
                                ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                                : 'bg-amber-600 hover:bg-amber-700 text-white'
                            }`}
                          >
                            {coSplitFoodBill ? '✓ Split Active (Room + Food Separate)' : '✂ Split Food & Room Settlement'}
                          </button>
                        </div>

                        {coSplitFoodBill && (
                          <>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                              {/* Split Card 1: Room Bill Settlement (No Food) */}
                              <div className="p-3 bg-white border border-slate-300 rounded-xl space-y-2.5 text-xs">
                                <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                                  <span className="font-extrabold text-[#263449] uppercase text-[11px]">
                                    1. Room Bill Settlement (No Food)
                                  </span>
                                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                                    Food: ₹0
                                  </span>
                                </div>
                                <div className="space-y-1 font-mono text-[11px]">
                                  <div className="flex justify-between">
                                    <span className="text-slate-600">Room + Stay Charges:</span>
                                    <span className="font-bold text-slate-900">₹{roomOnlyPreview.subtotal.toLocaleString('en-IN')}</span>
                                  </div>
                                  {roomOnlyPreview.discount > 0 && (
                                    <div className="flex justify-between text-emerald-700">
                                      <span>Discount:</span>
                                      <span className="font-bold">-₹{roomOnlyPreview.discount.toLocaleString('en-IN')}</span>
                                    </div>
                                  )}
                                  <div className="flex justify-between">
                                    <span className="text-slate-600">Room GST:</span>
                                    <span className="font-bold text-slate-900">₹{roomOnlyPreview.totalTax.toLocaleString('en-IN')}</span>
                                  </div>
                                  <div className="flex justify-between font-bold text-slate-800">
                                    <span>Room Bill Total:</span>
                                    <span>₹{roomOnlyPreview.grandTotal.toLocaleString('en-IN')}</span>
                                  </div>
                                  {effectiveAlreadyPaidPreview > 0 && (
                                    <div className="flex justify-between text-emerald-700">
                                      <span>Less Prior Advance:</span>
                                      <span className="font-bold">
                                        -₹{Math.min(effectiveAlreadyPaidPreview, roomOnlyPreview.grandTotal).toLocaleString('en-IN')}
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex justify-between border-t border-slate-200 pt-1 text-xs font-extrabold text-rose-700">
                                    <span>Room Balance Due:</span>
                                    <span>₹{roomSplitBalanceDue.toLocaleString('en-IN')}</span>
                                  </div>
                                </div>

                                <div className="pt-2 border-t border-slate-200 space-y-2">
                                  <div className="flex items-center justify-between">
                                    <label className="text-[10px] font-mono uppercase font-bold text-slate-600">
                                      Room Payment Mode
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (coRoomSettleMode === '__HYBRID__') {
                                          setCoRoomHybridRows(createInitialHybridRows(roomSplitBalanceDue, payModeChoices));
                                        } else {
                                          setCoRoomSettleAmt(String(roomSplitBalanceDue));
                                        }
                                      }}
                                      className="text-[10px] font-bold text-indigo-700 hover:underline cursor-pointer"
                                    >
                                      Settle Full Room Due
                                    </button>
                                  </div>
                                  <select
                                    value={coRoomSettleMode}
                                    onChange={(e) => {
                                      const v = e.target.value;
                                      if (v === '__HYBRID__') {
                                        setCoRoomHybridRows(
                                          createInitialHybridRows(parseFloat(coRoomSettleAmt) || roomSplitBalanceDue, payModeChoices)
                                        );
                                      }
                                      setCoRoomSettleMode(v);
                                    }}
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold"
                                  >
                                    {payModeChoices.map((m) => (
                                      <option key={m} value={m}>
                                        {m}
                                      </option>
                                    ))}
                                    <option value="__HYBRID__">⇄ Hybrid / Split Payment</option>
                                  </select>
                                  {coRoomSettleMode === '__HYBRID__' ? (
                                    <HybridSplitPaymentBox
                                      rows={coRoomHybridRows}
                                      onChange={setCoRoomHybridRows}
                                      modes={payModeChoices}
                                      targetAmount={roomSplitBalanceDue}
                                      compact
                                    />
                                  ) : (
                                    <input
                                      type="number"
                                      step="any"
                                      min={0}
                                      value={coRoomSettleAmt}
                                      onChange={(e) => setCoRoomSettleAmt(e.target.value)}
                                      placeholder="Room amount collecting ₹"
                                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-bold text-xs"
                                    />
                                  )}
                                </div>
                              </div>

                              {/* Split Card 2: Separate Food Bill Settlement (Item-Wise) */}
                              <div className="p-3 bg-white border border-amber-300 rounded-xl space-y-2.5 text-xs">
                                <div className="flex items-center justify-between border-b border-amber-200 pb-1.5">
                                  <span className="font-extrabold text-amber-950 uppercase text-[11px]">
                                    2. Food Bill Settlement (Item-Wise)
                                  </span>
                                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                                    {detailedFoodItems.length || 1} Item(s)
                                  </span>
                                </div>
                                <div className="max-h-24 overflow-y-auto space-y-1 font-mono text-[10.5px] border-b border-amber-100 pb-1.5">
                                  {detailedFoodItems.length > 0 ? (
                                    detailedFoodItems.map((it, idx) => (
                                      <div key={idx} className="flex justify-between gap-2">
                                        <span className="text-slate-700 truncate">
                                          {it.itemName} <span className="text-slate-400">({it.qty}×₹{it.rate})</span>
                                        </span>
                                        <span className="font-bold text-slate-900 shrink-0">₹{it.amount.toLocaleString('en-IN')}</span>
                                      </div>
                                    ))
                                  ) : (
                                    <div className="flex justify-between">
                                      <span className="text-slate-700">Food &amp; Beverage Charges</span>
                                      <span className="font-bold text-slate-900">₹{calc.foodSum.toLocaleString('en-IN')}</span>
                                    </div>
                                  )}
                                </div>
                                <div className="space-y-1 font-mono text-[11px]">
                                  <div className="flex justify-between">
                                    <span className="text-slate-600">Food Subtotal:</span>
                                    <span className="font-bold text-slate-900">₹{calc.foodSum.toLocaleString('en-IN')}</span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-slate-600">Food GST:</span>
                                    <span className="font-bold text-slate-900">₹{foodSplitGst.toLocaleString('en-IN')}</span>
                                  </div>
                                  <div className="flex justify-between font-bold text-slate-800">
                                    <span>Food Bill Total:</span>
                                    <span>₹{foodSplitGrandTotal.toLocaleString('en-IN')}</span>
                                  </div>
                                  {foodSplitBalanceDue < foodSplitGrandTotal && (
                                    <div className="flex justify-between text-emerald-700">
                                      <span>Less Excess Advance:</span>
                                      <span className="font-bold">
                                        -₹{r2(foodSplitGrandTotal - foodSplitBalanceDue).toLocaleString('en-IN')}
                                      </span>
                                    </div>
                                  )}
                                  <div className="flex justify-between border-t border-amber-200 pt-1 text-xs font-extrabold text-amber-950">
                                    <span>Food Balance Due:</span>
                                    <span>₹{foodSplitBalanceDue.toLocaleString('en-IN')}</span>
                                  </div>
                                </div>

                                <div className="pt-2 border-t border-amber-200 space-y-2">
                                  <div className="flex items-center justify-between">
                                    <label className="text-[10px] font-mono uppercase font-bold text-amber-900">
                                      Food Payment Mode
                                    </label>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (coFoodSettleMode === '__HYBRID__') {
                                          setCoFoodHybridRows(createInitialHybridRows(foodSplitBalanceDue, payModeChoices));
                                        } else {
                                          setCoFoodSettleAmt(String(foodSplitBalanceDue));
                                        }
                                      }}
                                      className="text-[10px] font-bold text-amber-800 hover:underline cursor-pointer"
                                    >
                                      Settle Full Food Due
                                    </button>
                                  </div>
                                  <select
                                    value={coFoodSettleMode}
                                    onChange={(e) => {
                                      const v = e.target.value;
                                      if (v === '__HYBRID__') {
                                        setCoFoodHybridRows(
                                          createInitialHybridRows(parseFloat(coFoodSettleAmt) || foodSplitBalanceDue, payModeChoices)
                                        );
                                      }
                                      setCoFoodSettleMode(v);
                                    }}
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-bold"
                                  >
                                    {payModeChoices.map((m) => (
                                      <option key={m} value={m}>
                                        {m}
                                      </option>
                                    ))}
                                    <option value="__HYBRID__">⇄ Hybrid / Split Payment</option>
                                  </select>
                                  {coFoodSettleMode === '__HYBRID__' ? (
                                    <HybridSplitPaymentBox
                                      rows={coFoodHybridRows}
                                      onChange={setCoFoodHybridRows}
                                      modes={payModeChoices}
                                      targetAmount={foodSplitBalanceDue}
                                      compact
                                    />
                                  ) : (
                                    <input
                                      type="number"
                                      step="any"
                                      min={0}
                                      value={coFoodSettleAmt}
                                      onChange={(e) => setCoFoodSettleAmt(e.target.value)}
                                      placeholder="Food amount collecting ₹"
                                      className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 font-mono font-bold text-xs"
                                    />
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Live Split Settlement Reconciliation Bar */}
                            <div className="p-2.5 bg-white border border-emerald-300 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                              <span className="font-bold text-slate-700">
                                Room: <strong className="text-slate-950">₹{splitRoomSettlingNow.toLocaleString('en-IN')}</strong> + Food:{' '}
                                <strong className="text-amber-900">₹{splitFoodSettlingNow.toLocaleString('en-IN')}</strong> ={' '}
                                <strong className="text-emerald-700">Total Collecting: ₹{Number(activeCollectAmount).toLocaleString('en-IN')}</strong>
                              </span>
                              <span className={`text-[11px] font-extrabold ${remainingDueAfterCollect <= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                                {remainingDueAfterCollect <= 0
                                  ? '✓ Room & Food 100% Settled'
                                  : `Remaining Due: ₹${remainingDueAfterCollect.toLocaleString('en-IN')}`}
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })()}
                </div>
                  );
                })()}
    </>
  );
}
