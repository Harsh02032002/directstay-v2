import React from 'react';
import { CreditCard, Check, Split, RotateCcw } from 'lucide-react';
import { PaymentMethod } from '@directstay/shared/types/hub';
import { formatINRDecimal } from '../../../../shared/lib/formatters';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { PaymentModeDetailsCard } from '../../../billing/PaymentModeDetailsCard';
import type { CheckoutClearanceModel } from '../hooks/useCheckoutClearance';

export default function FinalPayment({ model }: { model: CheckoutClearanceModel }) {
  const {
    splitFoodRoomBill, netOutstanding, useConfiguredPay, hotelPayCfg, setIsSplitPayment, isSplitPayment,
    settledFood, refundableExcess, alreadyPaid, grandTotal, confirmExplicitRefund,
    setConfirmExplicitRefund, remainingAfterCollection, setPayInputsTouched, setCoMarkPaid,
    setPrimaryPayAmount, setSecondaryPayAmount, primaryPayMethod, setPrimaryPayMethod, primaryPayAmount,
    secondaryPayAmount, extraSplitSum, primaryRef, setPrimaryRef, hotelPayModes, secondaryPayMethod,
    setSecondaryPayMethod, secondaryRef, setSecondaryRef, extraSplitRows, setExtraSplitRows,
    totalCollectingNow, allowCreditCheckout, setAllowCreditCheckout,
  } = model;

  return (
    <>
          {/* SECTION C: FINAL PAYMENT CLEARANCE (Hidden when Split Room & Food Settlement is active above) */}
          {!splitFoodRoomBill && (
          <div className="p-4 border border-slate-300 bg-slate-50 rounded-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
              <h4 className="text-xs uppercase font-mono font-bold text-[color:var(--ds-primary,#17120F)] flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" />
                Final Payment Clearance (Cash / UPI / Card Swipe / Split Mode)
              </h4>

              {netOutstanding > 0 && (!useConfiguredPay || hotelPayCfg.hybridAllowed) && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsSplitPayment(!isSplitPayment)}
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border cursor-pointer ${
                      isSplitPayment
                        ? 'bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent-light,#E0BD6B)] border-[color:var(--ds-primary,#17120F)]'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    <Split className="w-3.5 h-3.5" />
                    {isSplitPayment ? 'Hybrid / Split Payment Active' : 'Enable Hybrid / Split Payment'}
                  </button>
                </div>
              )}
            </div>

            {settledFood.hasSettledFoodInvoice && settledFood.pendingFoodDue > 0 && (
              <div className="p-3 bg-amber-50 border-2 border-amber-400 rounded-xl text-[12px] text-amber-950 font-semibold space-y-1">
                <div className="font-extrabold">
                  ⚠ Separate Food Bill {settledFood.pendingFoodInvoiceNumbers.join(', ')}: {formatINRDecimal(settledFood.pendingFoodDue)} still to collect
                </div>
                <div className="text-[11px] font-medium">
                  This food bill is not part of the total above. Collect it before check-out: Invoices → {settledFood.pendingFoodInvoiceNumbers[0]} → Record Payment.
                </div>
              </div>
            )}
            {settledFood.hasSettledFoodInvoice && !(settledFood.pendingFoodDue > 0) && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] text-emerald-900 font-semibold flex items-center justify-between gap-2">
                <span>
                  ✓ Separate Food Invoice ({settledFood.invoiceNumbers.join(', ')}) already finalized &amp; paid ({formatINRDecimal(settledFood.settledFoodPaid)}) — excluded from re-billing here.
                </span>
              </div>
            )}

            {refundableExcess > 0 ? (
              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <RotateCcw className="w-4 h-4 text-indigo-700" />
                    <div>
                      <div className="font-bold text-indigo-950">Excess Retained Payment / Guest Credit</div>
                      <div className="text-[11px] text-indigo-700">
                        Guest has {formatINRDecimal(alreadyPaid)} retained payment against {formatINRDecimal(grandTotal)} final bill (excess: {formatINRDecimal(refundableExcess)}).
                      </div>
                    </div>
                  </div>
                  <div className="font-mono font-extrabold text-sm text-indigo-900">
                    Excess: {formatINRDecimal(refundableExcess)}
                  </div>
                </div>
                <label className="flex items-center gap-2 text-[11px] font-bold text-indigo-950 cursor-pointer pt-1 border-t border-indigo-200">
                  <input
                    type="checkbox"
                    checked={confirmExplicitRefund}
                    onChange={(e) => setConfirmExplicitRefund(e.target.checked)}
                    className="w-4 h-4 accent-indigo-700"
                  />
                  <span>
                    Issue Explicit Refund Now ({formatINRDecimal(refundableExcess)}) — leave unchecked to retain excess as guest credit without recording a cash/UPI outflow
                  </span>
                </label>
              </div>
            ) : netOutstanding === 0 ? (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 font-bold flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600" />
                Full Bill Already Settled (₹0.00 Due). Ready to complete checkout and release room as Dirty!
              </div>
            ) : (
              <div className="space-y-3">
                <label
                  className={`flex items-center gap-2 p-2.5 border rounded-xl cursor-pointer font-bold ${
                    remainingAfterCollection <= 0
                      ? 'bg-emerald-50 border-emerald-200 text-[#15805D]'
                      : 'bg-amber-50/70 border-amber-200 text-[#263449]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={remainingAfterCollection <= 0}
                    onChange={(e) => {
                      const nextChecked = e.target.checked;
                      if (nextChecked) {
                        setPayInputsTouched(false);
                        setCoMarkPaid(true);
                        if (!isSplitPayment) {
                          setPrimaryPayAmount(netOutstanding);
                          setSecondaryPayAmount(0);
                        } else {
                          const half = r2(Math.round(netOutstanding / 2));
                          setPrimaryPayAmount(half);
                          setSecondaryPayAmount(Math.max(0, r2(netOutstanding - half)));
                        }
                      } else {
                        setPayInputsTouched(true);
                        setCoMarkPaid(false);
                        setPrimaryPayAmount(0);
                        setSecondaryPayAmount(0);
                      }
                    }}
                    className="w-4 h-4 accent-[#15805D]"
                  />
                  <span>
                    Mark Bill as Fully Paid (₹0 Due)
                    {remainingAfterCollection > 0
                      ? ` — Collect ${formatINRDecimal(netOutstanding)} to clear`
                      : ` (${formatINRDecimal(netOutstanding)} Collected)`}
                  </span>
                </label>

                {/* Primary Payment Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-white p-3 rounded-xl border border-slate-200">
                  <div>
                    <label className="block text-[10px] font-mono uppercase font-bold text-slate-500 mb-1">
                      {isSplitPayment ? 'Payment Mode 1' : 'Payment Mode'}
                    </label>
                    <select
                      value={primaryPayMethod}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === '__hybrid__') {
                          setIsSplitPayment(true);
                        } else if (v === '__single__') {
                          setIsSplitPayment(false);
                        } else {
                          setPrimaryPayMethod(v as PaymentMethod);
                        }
                      }}
                      className="w-full px-3 py-2 border rounded-lg font-bold text-xs bg-white"
                    >
                      {useConfiguredPay ? (
                        <>
                          {hotelPayCfg.options.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                          {!hotelPayCfg.options.some((o) => o.value === primaryPayMethod) && (
                            <option value={primaryPayMethod}>{String(primaryPayMethod)}</option>
                          )}
                        </>
                      ) : (
                        <>
                          <option value="UPI">UPI / QR Scan</option>
                          <option value="Cash">Cash Drawer</option>
                          <option value="Card">POS Card Swipe</option>
                          <option value="Bank Transfer">NEFT / IMPS Bank Transfer</option>
                        </>
                      )}
                      {!isSplitPayment && (!useConfiguredPay || hotelPayCfg.hybridAllowed) && (
                        <option value="__hybrid__">⇄ Hybrid / Split Payment</option>
                      )}
                      {isSplitPayment && <option value="__single__">← Back to Single Payment</option>}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase font-bold text-slate-500 mb-1">
                      Amount Collecting (₹)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min={0}
                      value={primaryPayAmount}
                      onChange={(e) => {
                        const val = Math.max(0, r2(Number(e.target.value) || 0));
                        setPayInputsTouched(true);
                        setPrimaryPayAmount(val);
                        const nextTotal = r2(
                          val + (isSplitPayment ? (Number(secondaryPayAmount) || 0) + extraSplitSum : 0)
                        );
                        setCoMarkPaid(netOutstanding <= 0 || nextTotal >= r2(netOutstanding));
                      }}
                      className="w-full px-3 py-2 border rounded-lg font-mono font-bold text-xs text-emerald-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono uppercase font-bold text-slate-500 mb-1">
                      Transaction ID / Ref
                    </label>
                    <input
                      type="text"
                      value={primaryRef}
                      onChange={(e) => setPrimaryRef(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg font-mono text-xs"
                    />
                  </div>
                </div>

                {/* Live UPI QR scanner / Bank account card for the selected payment mode */}
                {useConfiguredPay && (
                  <PaymentModeDetailsCard
                    modes={hotelPayModes}
                    value={String(primaryPayMethod)}
                    amount={Number(primaryPayAmount) || 0}
                    variant="checkout"
                  />
                )}

                {/* Secondary Split Payment Row */}
                {isSplitPayment && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-amber-50/50 p-3 rounded-xl border border-amber-200">
                    <div>
                      <label className="block text-[10px] font-mono uppercase font-bold text-amber-900 mb-1">
                        Split Payment Mode 2
                      </label>
                      <select
                        value={secondaryPayMethod}
                        onChange={(e) => setSecondaryPayMethod(e.target.value as PaymentMethod)}
                        className="w-full px-3 py-2 border rounded-lg font-bold text-xs bg-white"
                      >
                        {useConfiguredPay ? (
                          <>
                            {hotelPayCfg.options.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                            {!hotelPayCfg.options.some((o) => o.value === secondaryPayMethod) && (
                              <option value={secondaryPayMethod}>{String(secondaryPayMethod)}</option>
                            )}
                          </>
                        ) : (
                          <>
                            <option value="Cash">Cash Drawer</option>
                            <option value="UPI">UPI / QR Scan</option>
                            <option value="Card">POS Card Swipe</option>
                            <option value="Bank Transfer">Bank Transfer</option>
                          </>
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase font-bold text-amber-900 mb-1">
                        Split Amount 2 (₹)
                      </label>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        value={secondaryPayAmount}
                        onChange={(e) => {
                          const val = Math.max(0, r2(Number(e.target.value) || 0));
                          setPayInputsTouched(true);
                          setSecondaryPayAmount(val);
                          const nextTotal = r2((Number(primaryPayAmount) || 0) + val + extraSplitSum);
                          setCoMarkPaid(netOutstanding <= 0 || nextTotal >= r2(netOutstanding));
                        }}
                        className="w-full px-3 py-2 border rounded-lg font-mono font-bold text-xs text-emerald-800 bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-mono uppercase font-bold text-amber-900 mb-1">
                        Split Reference 2
                      </label>
                      <input
                        type="text"
                        value={secondaryRef}
                        onChange={(e) => setSecondaryRef(e.target.value)}
                        className="w-full px-3 py-2 border rounded-lg font-mono text-xs bg-white"
                      />
                    </div>
                  </div>
                )}

                {/* Live UPI QR / Bank card for Hybrid Mode 2 + extra Hybrid rows (+ Add Method) */}
                {isSplitPayment && useConfiguredPay && (
                  <PaymentModeDetailsCard
                    modes={hotelPayModes}
                    value={String(secondaryPayMethod)}
                    amount={Number(secondaryPayAmount) || 0}
                    variant="checkout"
                  />
                )}

                {isSplitPayment && (
                  <div className="space-y-2">
                    {extraSplitRows.map((row, idx) => (
                      <React.Fragment key={row.id}>
                        <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-3 bg-amber-50/50 p-3 rounded-xl border border-amber-200 items-end">
                          <div>
                            <label className="block text-[10px] font-mono uppercase font-bold text-amber-900 mb-1">
                              Split Payment Mode {idx + 3}
                            </label>
                            <select
                              value={row.method}
                              onChange={(e) =>
                                setExtraSplitRows((prev) =>
                                  prev.map((r) =>
                                    r.id === row.id ? { ...r, method: e.target.value as PaymentMethod } : r
                                  )
                                )
                              }
                              className="w-full px-3 py-2 border rounded-lg font-bold text-xs bg-white"
                            >
                              {useConfiguredPay ? (
                                <>
                                  {hotelPayCfg.options.map((o) => (
                                    <option key={o.value} value={o.value}>
                                      {o.label}
                                    </option>
                                  ))}
                                  {!hotelPayCfg.options.some((o) => o.value === row.method) && (
                                    <option value={row.method}>{String(row.method)}</option>
                                  )}
                                </>
                              ) : (
                                <>
                                  <option value="Cash">Cash Drawer</option>
                                  <option value="UPI">UPI / QR Scan</option>
                                  <option value="Card">POS Card Swipe</option>
                                  <option value="Bank Transfer">Bank Transfer</option>
                                </>
                              )}
                            </select>
                          </div>
                          <div>
                            <label className="block text-[10px] font-mono uppercase font-bold text-amber-900 mb-1">
                              Split Amount {idx + 3} (₹)
                            </label>
                            <input
                              type="number"
                              step="any"
                              min={0}
                              value={row.amount}
                              onChange={(e) => {
                                const val = Math.max(0, r2(Number(e.target.value) || 0));
                                setPayInputsTouched(true);
                                const nextRows = extraSplitRows.map((r) =>
                                  r.id === row.id ? { ...r, amount: val } : r
                                );
                                setExtraSplitRows(nextRows);
                                const nextExtra = r2(nextRows.reduce((s, r) => s + (Number(r.amount) || 0), 0));
                                const nextTotal = r2(
                                  (Number(primaryPayAmount) || 0) + (Number(secondaryPayAmount) || 0) + nextExtra
                                );
                                setCoMarkPaid(netOutstanding <= 0 || nextTotal >= r2(netOutstanding));
                              }}
                              className="w-full px-3 py-2 border rounded-lg font-mono font-bold text-xs text-emerald-800 bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] font-mono uppercase font-bold text-amber-900 mb-1">
                              Split Reference {idx + 3}
                            </label>
                            <input
                              type="text"
                              value={row.ref}
                              onChange={(e) =>
                                setExtraSplitRows((prev) =>
                                  prev.map((r) => (r.id === row.id ? { ...r, ref: e.target.value } : r))
                                )
                              }
                              className="w-full px-3 py-2 border rounded-lg font-mono text-xs bg-white"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setExtraSplitRows((prev) => prev.filter((r) => r.id !== row.id))}
                            className="px-2.5 py-2 rounded-lg text-rose-700 hover:bg-rose-50 border border-rose-200 font-bold text-xs cursor-pointer"
                            title="Remove this payment row"
                          >
                            ✕
                          </button>
                        </div>
                        {useConfiguredPay && (
                          <PaymentModeDetailsCard
                            modes={hotelPayModes}
                            value={String(row.method)}
                            amount={Number(row.amount) || 0}
                            variant="checkout"
                          />
                        )}
                      </React.Fragment>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setExtraSplitRows((prev) => [
                          ...prev,
                          {
                            id: `co-split-${Date.now()}-${prev.length}`,
                            method: (useConfiguredPay
                              ? (hotelPayCfg.options.find((o) => o.value === 'Card') || hotelPayCfg.options[0]).value
                              : 'Card') as PaymentMethod,
                            amount: 0,
                            ref: '',
                          },
                        ])
                      }
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#FFF6DF] border border-[color:var(--ds-accent,#C49A3A)] text-xs font-bold text-[color:var(--ds-accent-dark,#8B691E)] cursor-pointer"
                    >
                      + Add Method
                    </button>
                    {extraSplitRows.length > 0 && (
                      <div className="text-[11px] font-mono font-bold text-emerald-700">
                        Hybrid Total Collecting: {formatINRDecimal(totalCollectingNow)}
                      </div>
                    )}
                  </div>
                )}

                {remainingAfterCollection > 0 && (
                  <div className="flex items-center justify-between p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
                    <span>
                      ⚠️ Unsettled Balance of <strong>{formatINRDecimal(remainingAfterCollection)}</strong> remains.
                    </span>
                    <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allowCreditCheckout}
                        onChange={(e) => setAllowCreditCheckout(e.target.checked)}
                        className="accent-rose-600"
                      />
                      Authorize Corporate / Credit Checkout
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>
          )}
    </>
  );
}
