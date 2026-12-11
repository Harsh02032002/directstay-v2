import React from 'react';
import { Split } from 'lucide-react';
import { formatINRDecimal } from '../../../../shared/lib/formatters';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { extractDetailedFoodLinesForStay } from '@directstay/shared/print/pdfDownload';
import { HybridSplitPaymentBox, createInitialHybridRows } from '../../../billing/HybridSplitPaymentBox';
import type { CheckoutClearanceModel } from '../hooks/useCheckoutClearance';

export default function SplitBillSettlement({ model }: { model: CheckoutClearanceModel }) {
  const {
    foodPreTaxAuth, existingInvoice, rawCheckin, rawBooking, posOrders, useConfiguredPay, hotelPayCfg,
    splitFoodGrandTotal, splitFoodRoomBill, setSplitFoodRoomBill, setRoomSettleMode, setRoomSettleAmt,
    splitRoomBalanceDue, setRoomHybridRows, setFoodSettleMode, setFoodSettleAmt, splitFoodBalanceDue,
    setFoodHybridRows, splitRoomOnlyBill, alreadyPaid, roomSettleMode, roomSettleAmt, roomHybridRows,
    splitFoodGst, foodSettleMode, foodSettleAmt, foodHybridRows, roomSettlingNow, foodSettlingNow,
    totalCollectingNow, remainingAfterCollection, allowCreditCheckout, setAllowCreditCheckout,
  } = model;

  return (
    <>
          {/* SPLIT ROOM & FOOD BILLS SETTLEMENT SECTION (when Food charges exist) */}
          {(() => {
            if (foodPreTaxAuth <= 0) return null;

            const detailedFoodItems = extractDetailedFoodLinesForStay({
              invoice: existingInvoice as any,
              checkinRecord: rawCheckin as any,
              bookingRecord: rawBooking as any,
              posOrders,
            });
            const payModeChoices = useConfiguredPay
              ? hotelPayCfg.options.map((o) => o.value)
              : ['Cash', 'UPI', 'Card', 'Bank Transfer'];

            return (
              <div className="p-4 border-2 border-amber-300 bg-amber-50/80 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs uppercase font-mono font-bold text-amber-950 flex items-center gap-1.5">
                      <Split className="w-4 h-4 text-amber-700" />
                      Food Bill Detected ({formatINRDecimal(splitFoodGrandTotal)}) — Split Room &amp; Food Settlement
                    </h4>
                    <p className="text-[11px] text-amber-900 mt-0.5">
                      Settle Room Bill (no food) and Food Bill (item-wise) separately using Cash, UPI, Card, Bank, or Hybrid Split Payment.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextOn = !splitFoodRoomBill;
                      setSplitFoodRoomBill(nextOn);
                      if (nextOn) {
                        const defRoomMode = payModeChoices.includes('UPI') ? 'UPI' : (payModeChoices[0] || 'UPI');
                        const defFoodMode = payModeChoices.includes('Cash') ? 'Cash' : (payModeChoices[0] || 'Cash');
                        setRoomSettleMode(defRoomMode);
                        setRoomSettleAmt(String(splitRoomBalanceDue));
                        setRoomHybridRows(createInitialHybridRows(splitRoomBalanceDue, payModeChoices));
                        setFoodSettleMode(defFoodMode);
                        setFoodSettleAmt(String(splitFoodBalanceDue));
                        setFoodHybridRows(createInitialHybridRows(splitFoodBalanceDue, payModeChoices));
                      }
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition-all shadow-xs ${
                      splitFoodRoomBill
                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        : 'bg-amber-600 hover:bg-amber-700 text-white'
                    }`}
                  >
                    {splitFoodRoomBill ? '✓ Split Active (Room + Food Separate)' : '✂ Split Food & Room Settlement'}
                  </button>
                </div>

                {splitFoodRoomBill && (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {/* 1. ROOM BILL SETTLEMENT CARD (ZERO FOOD) */}
                      <div className="p-3 bg-white border border-slate-300 rounded-xl space-y-2.5 text-xs">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                          <span className="font-extrabold text-[color:var(--ds-primary,#17120F)] uppercase text-[11px]">
                            1. Room Bill Settlement (No Food)
                          </span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">
                            Food: ₹0
                          </span>
                        </div>
                        <div className="space-y-1 font-mono text-[11px]">
                          <div className="flex justify-between">
                            <span className="text-slate-600">Room + Stay Charges:</span>
                            <span className="font-bold">{formatINRDecimal(splitRoomOnlyBill.subtotal)}</span>
                          </div>
                          {splitRoomOnlyBill.discount > 0 && (
                            <div className="flex justify-between text-emerald-700">
                              <span>Discount:</span>
                              <span className="font-bold">-{formatINRDecimal(splitRoomOnlyBill.discount)}</span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span className="text-slate-600">Room GST:</span>
                            <span className="font-bold">{formatINRDecimal(splitRoomOnlyBill.totalTax)}</span>
                          </div>
                          <div className="flex justify-between font-bold text-slate-800">
                            <span>Room Bill Total:</span>
                            <span>{formatINRDecimal(splitRoomOnlyBill.grandTotal)}</span>
                          </div>
                          {alreadyPaid > 0 && (
                            <div className="flex justify-between text-emerald-700">
                              <span>Less Prior Advance:</span>
                              <span className="font-bold">-{formatINRDecimal(Math.min(alreadyPaid, splitRoomOnlyBill.grandTotal))}</span>
                            </div>
                          )}
                          <div className="flex justify-between border-t border-slate-200 pt-1 font-extrabold text-xs text-rose-700">
                            <span>Room Balance Due:</span>
                            <span>{formatINRDecimal(splitRoomBalanceDue)}</span>
                          </div>
                        </div>

                        {/* Room Payment Mode & Hybrid Split */}
                        <div className="pt-2 border-t border-slate-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="text-[10px] font-mono uppercase font-bold text-slate-600">
                              Room Payment Mode
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                if (roomSettleMode === '__HYBRID__') {
                                  setRoomHybridRows(createInitialHybridRows(splitRoomBalanceDue, payModeChoices));
                                } else {
                                  setRoomSettleAmt(String(splitRoomBalanceDue));
                                }
                              }}
                              className="text-[10px] font-bold text-indigo-700 hover:underline cursor-pointer"
                            >
                              Settle Full Room Due
                            </button>
                          </div>
                          <select
                            value={roomSettleMode}
                            onChange={(e) => {
                              const v = e.target.value;
                              if (v === '__HYBRID__') {
                                setRoomHybridRows(
                                  createInitialHybridRows(parseFloat(roomSettleAmt) || splitRoomBalanceDue, payModeChoices)
                                );
                              }
                              setRoomSettleMode(v);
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
                          {roomSettleMode === '__HYBRID__' ? (
                            <HybridSplitPaymentBox
                              rows={roomHybridRows}
                              onChange={setRoomHybridRows}
                              modes={payModeChoices}
                              targetAmount={splitRoomBalanceDue}
                              compact
                            />
                          ) : (
                            <input
                              type="number"
                              step="any"
                              min={0}
                              value={roomSettleAmt}
                              onChange={(e) => setRoomSettleAmt(e.target.value)}
                              placeholder="Room amount collecting ₹"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono font-bold text-xs"
                            />
                          )}
                        </div>
                      </div>

                      {/* 2. SEPARATE FOOD BILL SETTLEMENT CARD (ITEM-WISE) */}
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
                                <span className="font-bold shrink-0">{formatINRDecimal(it.amount)}</span>
                              </div>
                            ))
                          ) : (
                            <div className="flex justify-between gap-2">
                              <span className="text-slate-700">Restaurant &amp; Food Charges</span>
                              <span className="font-bold shrink-0">{formatINRDecimal(foodPreTaxAuth)}</span>
                            </div>
                          )}
                        </div>
                        <div className="space-y-1 font-mono text-[11px]">
                          <div className="flex justify-between">
                            <span className="text-slate-600">Food Subtotal:</span>
                            <span className="font-bold">{formatINRDecimal(foodPreTaxAuth)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-600">Food GST:</span>
                            <span className="font-bold">{formatINRDecimal(splitFoodGst)}</span>
                          </div>
                          <div className="flex justify-between font-bold text-slate-800">
                            <span>Food Bill Total:</span>
                            <span>{formatINRDecimal(splitFoodGrandTotal)}</span>
                          </div>
                          {splitFoodBalanceDue < splitFoodGrandTotal && (
                            <div className="flex justify-between text-emerald-700">
                              <span>Less Excess Advance:</span>
                              <span className="font-bold">
                                -{formatINRDecimal(r2(splitFoodGrandTotal - splitFoodBalanceDue))}
                              </span>
                            </div>
                          )}
                          <div className="flex justify-between border-t border-amber-200 pt-1 font-extrabold text-xs text-amber-950">
                            <span>Food Balance Due:</span>
                            <span>{formatINRDecimal(splitFoodBalanceDue)}</span>
                          </div>
                        </div>

                        {/* Food Payment Mode & Hybrid Split */}
                        <div className="pt-2 border-t border-amber-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <label className="text-[10px] font-mono uppercase font-bold text-amber-900">
                              Food Payment Mode
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                if (foodSettleMode === '__HYBRID__') {
                                  setFoodHybridRows(createInitialHybridRows(splitFoodBalanceDue, payModeChoices));
                                } else {
                                  setFoodSettleAmt(String(splitFoodBalanceDue));
                                }
                              }}
                              className="text-[10px] font-bold text-amber-800 hover:underline cursor-pointer"
                            >
                              Settle Full Food Due
                            </button>
                          </div>
                          <select
                            value={foodSettleMode}
                            onChange={(e) => {
                              const v = e.target.value;
                              if (v === '__HYBRID__') {
                                setFoodHybridRows(
                                  createInitialHybridRows(parseFloat(foodSettleAmt) || splitFoodBalanceDue, payModeChoices)
                                );
                              }
                              setFoodSettleMode(v);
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
                          {foodSettleMode === '__HYBRID__' ? (
                            <HybridSplitPaymentBox
                              rows={foodHybridRows}
                              onChange={setFoodHybridRows}
                              modes={payModeChoices}
                              targetAmount={splitFoodBalanceDue}
                              compact
                            />
                          ) : (
                            <input
                              type="number"
                              step="any"
                              min={0}
                              value={foodSettleAmt}
                              onChange={(e) => setFoodSettleAmt(e.target.value)}
                              placeholder="Food amount collecting ₹"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 font-mono font-bold text-xs"
                            />
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Combined Reconciliation Summary Bar */}
                    <div className="p-2.5 bg-white border border-emerald-300 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <span className="font-bold text-slate-700">
                        Room: <strong className="text-slate-950">{formatINRDecimal(roomSettlingNow)}</strong> + Food:{' '}
                        <strong className="text-amber-900">{formatINRDecimal(foodSettlingNow)}</strong> ={' '}
                        <strong className="text-emerald-700">Total Collecting: {formatINRDecimal(totalCollectingNow)}</strong>
                      </span>
                      {remainingAfterCollection > 0 ? (
                        <label className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={allowCreditCheckout}
                            onChange={(e) => setAllowCreditCheckout(e.target.checked)}
                            className="accent-rose-600"
                          />
                          Remaining Due {formatINRDecimal(remainingAfterCollection)} — Authorize Credit Checkout
                        </label>
                      ) : (
                        <span className="text-[11px] font-extrabold text-emerald-700">
                          ✓ Room &amp; Food 100% Settled
                        </span>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })()}
    </>
  );
}
