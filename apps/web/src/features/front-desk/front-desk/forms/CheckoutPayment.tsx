import React from 'react';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { PaymentModeDetailsCard } from '../../../billing/PaymentModeDetailsCard';
import { SplitMode } from '../utils/paymentTypes';
import type { ScreenModel } from '../types';

export default function CheckoutPayment({ model, isSplitFoodActive, isFullySettledChecked, calc, effectiveBalanceBeforeSettle, activeCollectAmount, liveCoModeLabel }: { model: ScreenModel; isSplitFoodActive: boolean; isFullySettledChecked: boolean; calc: ReturnType<ScreenModel['computeConfirmGuestFinancials']>; effectiveBalanceBeforeSettle: number; activeCollectAmount: number; liveCoModeLabel: string }) {
  const {
    setCoMarkPaid, setCoPayAmount, setCoPayAmountTouched, useConfiguredPay, hotelPayCfg, coHybridPay,
    setCoHybridPay, setCoSplitTarget, normalizeSplitMode, coPayMethod, emptySplit, setCoSplit,
    coSelectValue, setCoPayMethod, setCoCustomPayLabel, coBuiltinEnabled, coConfiguredExtras,
    coCustomPayLabel, hotelPayModes, coDetailsValue, coSplitTarget, coSplitTotal, SPLIT_MODES, coSplit,
    coSplitOtherLabel, setCoSplitOtherLabel,
  } = model;

  return (
    <>
                {!isSplitFoodActive && (
                  <>
                <label
                  className={`flex items-center gap-2 p-3 border rounded-xl cursor-pointer font-bold ${
                    isFullySettledChecked
                      ? 'bg-emerald-50 border-emerald-200 text-[#15805D]'
                      : 'bg-amber-50/70 border-amber-200 text-[#263449]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isFullySettledChecked}
                    onChange={e => {
                      const nextChecked = e.target.checked;
                      setCoMarkPaid(nextChecked);
                      if (nextChecked) {
                        setCoPayAmount(calc.balanceDue);
                        setCoPayAmountTouched(false);
                      } else {
                        setCoPayAmount(0);
                        setCoPayAmountTouched(true);
                      }
                    }}
                    className="w-4 h-4 accent-[#15805D]"
                  />
                  <span>
                    Mark Bill as Fully Paid (₹0 Due)
                    {effectiveBalanceBeforeSettle > 0 && !isFullySettledChecked
                      ? ` — Collect ₹${effectiveBalanceBeforeSettle.toLocaleString('en-IN')} to clear`
                      : ''}
                  </span>
                </label>

                {/* 4. Final Payment Collection & Hybrid Split Payment */}
                <div className="bg-[#FAFBFD] p-4 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase font-bold text-[#263449]">
                      4. Check-Out Settlement &amp; Hybrid Payment Mode
                    </span>
                    {(!useConfiguredPay || hotelPayCfg.hybridAllowed) && (
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#FDF8ED] hover:bg-[#FBF4E0] border border-[color:var(--ds-accent,#C49A3A)] rounded-lg cursor-pointer select-none font-bold text-[color:var(--ds-primary,#17120F)] text-xs shadow-2xs">
                      <input
                        type="checkbox"
                        checked={coHybridPay}
                        onChange={e => {
                          const on = e.target.checked;
                          setCoHybridPay(on);
                          if (on) {
                            const useAdv = calc.balanceDue <= 0 && calc.alreadyPaid > 0;
                            setCoSplitTarget(useAdv ? 'advance' : 'checkout');
                            const seedAmt = useAdv ? calc.alreadyPaid : (Number(activeCollectAmount) || calc.balanceDue || 0);
                            const modeKey = normalizeSplitMode(coPayMethod === 'Custom' ? 'Other' : coPayMethod);
                            const next: Record<SplitMode, number | ''> = { ...emptySplit };
                            if (seedAmt > 0) next[modeKey] = seedAmt;
                            setCoSplit(next);
                          }
                        }}
                        className="w-4 h-4 accent-[color:var(--ds-accent,#C49A3A)] cursor-pointer"
                      />
                      <span>Hybrid / Split Payment (Cash + UPI + Card + Custom)</span>
                    </label>
                    )}
                  </div>

                  {!coHybridPay ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] font-mono uppercase font-bold text-[#263449] block mb-1">
                          Amount Collected at Check-Out (₹)
                        </label>
                        <input
                          type="number"
                          step="any"
                          min={0}
                          value={activeCollectAmount}
                          onChange={e => {
                            const val = Math.max(0, r2(Number(e.target.value) || 0));
                            setCoPayAmountTouched(true);
                            setCoPayAmount(val);
                            setCoMarkPaid(calc.balanceDue <= 0 || val >= r2(calc.balanceDue));
                          }}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono font-bold text-sm text-[#15805D]"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-mono uppercase font-bold text-[#263449] block mb-1">
                          Settlement Payment Mode
                        </label>
                        <select
                          value={coSelectValue}
                          onChange={e => {
                            const v = e.target.value;
                            if (v.startsWith('custom::')) {
                              setCoPayMethod('Custom');
                              setCoCustomPayLabel(v.slice('custom::'.length));
                            } else {
                              setCoPayMethod(v as any);
                            }
                          }}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-bold text-xs text-[#263449]"
                        >
                          {coBuiltinEnabled('UPI') && <option value="UPI">UPI / QR Scan</option>}
                          {coBuiltinEnabled('Cash') && <option value="Cash">Cash</option>}
                          {coBuiltinEnabled('Card') && <option value="Card">Debit / Credit Card</option>}
                          {coBuiltinEnabled('Bank Transfer') && <option value="Bank">Bank Transfer / NEFT</option>}
                          {coConfiguredExtras.map(o => (
                            <option key={`cfg-${o.value}`} value={`custom::${o.value}`}>
                              {o.label}
                            </option>
                          ))}
                          <option value="Custom">Custom / Type Manually...</option>
                        </select>
                        {coPayMethod === 'Custom' && !coSelectValue.startsWith('custom::') && (
                          <input
                            type="text"
                            value={coCustomPayLabel}
                            onChange={e => setCoCustomPayLabel(e.target.value)}
                            placeholder="Type how guest paid (e.g. Paytm, Cheque, Wallet)"
                            className="w-full px-3 py-2 border border-[color:var(--ds-accent,#C49A3A)] rounded-lg bg-white text-xs text-[#263449] font-semibold"
                          />
                        )}
                      </div>
                      {useConfiguredPay && (
                        <div className="sm:col-span-2">
                          <PaymentModeDetailsCard
                            modes={hotelPayModes}
                            value={coDetailsValue}
                            amount={Number(activeCollectAmount) || 0}
                            variant="checkout"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    (() => {
                      const targetAmount = coSplitTarget === 'advance' ? (calc.alreadyPaid || calc.grandTotal) : calc.balanceDue;
                      const splitRemaining = Math.max(0, r2(targetAmount - coSplitTotal));
                      return (
                        <div className="p-3.5 bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)]/60 rounded-xl space-y-3">
                          {calc.alreadyPaid > 0 && (
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[10.5px] font-bold text-[#263449]">Split Kis Amount Par Lagana Hai:</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setCoSplitTarget('checkout');
                                  const next: Record<SplitMode, number | ''> = { ...emptySplit };
                                  if (calc.balanceDue > 0) next.Cash = calc.balanceDue;
                                  setCoSplit(next);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                  coSplitTarget === 'checkout'
                                    ? 'bg-[#F5E3B8] border-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)]'
                                    : 'bg-white border-slate-300 text-slate-600'
                                }`}
                              >
                                Check-Out Balance (₹{calc.balanceDue.toLocaleString('en-IN')})
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCoSplitTarget('advance');
                                  const next: Record<SplitMode, number | ''> = { ...emptySplit };
                                  if (calc.alreadyPaid > 0) next.Cash = calc.alreadyPaid;
                                  setCoSplit(next);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                  coSplitTarget === 'advance'
                                    ? 'bg-[#F5E3B8] border-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)]'
                                    : 'bg-white border-slate-300 text-slate-600'
                                }`}
                              >
                                Already Paid / Total Paid (₹{calc.alreadyPaid.toLocaleString('en-IN')})
                              </button>
                            </div>
                          )}

                          <p className="text-[11px] text-slate-600">
                            Guest ne jitna Cash, UPI, Card, Bank ya Custom mode se diya hai wo alag-alag bharein (e.g. Cash ₹2000 + baaki UPI):
                          </p>

                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                            {SPLIT_MODES.map(m => (
                              <div key={m}>
                                <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">
                                  {m === 'Bank' ? 'Bank / Online' : m === 'Other' ? 'Custom / Other' : m} (₹)
                                </label>
                                <input
                                  type="number"
                                  step="any"
                                  min={0}
                                  value={coSplit[m]}
                                  placeholder="0"
                                  onChange={e =>
                                    setCoSplit(prev => ({
                                      ...prev,
                                      [m]: e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0),
                                    }))
                                  }
                                  className="w-full px-2.5 py-2 bg-white border border-luxury-brown-200 rounded-lg font-mono font-bold text-[#263449]"
                                />
                              </div>
                            ))}
                          </div>

                          <div>
                            <label className="block text-[#263449] font-bold uppercase font-mono text-[10px] mb-1">
                              Custom Payment Mode / Detail (e.g. GPay, PhonePe, Cheque, Company Account)
                            </label>
                            <input
                              type="text"
                              value={coSplitOtherLabel}
                              onChange={e => setCoSplitOtherLabel(e.target.value)}
                              placeholder="Type payment mode or note (e.g. 2000 Cash + remaining via PhonePe QR)"
                              className="w-full px-3 py-2 bg-white border border-luxury-brown-200 rounded-lg text-xs text-[#263449]"
                            />
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono pt-1 border-t border-[#E6D9B3]">
                            <span className="font-bold text-[#15805D]">
                              Split Total: ₹{coSplitTotal.toLocaleString('en-IN')}
                              {SPLIT_MODES.filter(m => (Number(coSplit[m]) || 0) > 0).length > 0 && (
                                <span className="text-slate-600 font-normal">
                                  {' '}({liveCoModeLabel})
                                </span>
                              )}
                            </span>
                            <span className={`font-bold ${splitRemaining > 0 ? 'text-amber-700' : 'text-[#15805D]'}`}>
                              {splitRemaining > 0
                                ? `Baaki ₹${splitRemaining.toLocaleString('en-IN')} bacha hai`
                                : '✓ Full Amount Split Matched'}
                            </span>
                          </div>

                          {splitRemaining > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              <span className="text-[10px] text-slate-600 self-center font-semibold">
                                Baaki ₹{splitRemaining.toLocaleString('en-IN')} seedha daalo:
                              </span>
                              {(['Cash', 'UPI', 'Card', 'Bank'] as SplitMode[]).map(m => (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() =>
                                    setCoSplit(prev => ({ ...prev, [m]: r2((Number(prev[m]) || 0) + splitRemaining) }))
                                  }
                                  className="px-2.5 py-1 bg-white hover:bg-[#FBF4E0] border border-[color:var(--ds-accent,#C49A3A)]/70 rounded-lg text-[11px] font-bold text-[#263449] cursor-pointer"
                                >
                                  + {m === 'Bank' ? 'Bank / Online' : m}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()
                  )}
                </div>
                  </>
                )}
    </>
  );
}
