import React from 'react';
import { Receipt } from 'lucide-react';
import type { ScreenModel } from '../types';
import CheckInPaymentOptions from '../forms/CheckInPaymentOptions';

export default function CheckInBilling({ model }: { model: ScreenModel }) {
  const {
    isNcStay, isViewOnly, isCheckInGstLockedByExistingInvoice, setIsNcStay, setDiscountEnabled,
    setSettlementEnabled, setIsHybridCheckInPay, setPaidAmount, setCheckInGstMode, setGstPercent,
    hotelSettings, configuredDefaultGst, stayNights, liveCheckInCharges, totalEffectiveDiscount,
    checkInGstMode, gstPercent, gstTax, finalAmount, discountEnabled, setDiscountMode, discountMode,
    discountInputValue, setDiscountInputValue, discountReason, setDiscountReason, settlementEnabled,
    setSettlementMode, settlementMode, settlementTargetInput, setSettlementTargetInput,
    settlementAdjustmentInput, setSettlementAdjustmentInput, settlementReason, setSettlementReason,
    commEmail, setCommEmail, commSms, setCommSms,
  } = model;

  return (
    <>
                  <section className="bg-white border border-[#DCE3EC] rounded-2xl shadow-xs p-5 space-y-4">
                    <div>
                      <h3 className="text-sm sm:text-base font-serif font-bold text-[#263449]">
                        Pricing review, payment &amp; confirmation
                      </h3>
                      <p className="text-xs text-slate-500">Live pricing summary, discount, GST, negotiated settlement &amp; payment collection</p>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
                      {/* LEFT HALF: PRICE BREAKDOWN + DISCOUNT + SETTLEMENT + COMMUNICATION */}
                      <div className="space-y-3.5">
                        {/* NC (No Charge / Complimentary Stay — ₹0) */}
                        <div className={`p-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                          isNcStay
                            ? 'bg-emerald-50 border-emerald-400 shadow-xs'
                            : 'bg-white border-[#DCE3EC] hover:border-[color:var(--ds-accent,#C49A3A)]/60'
                        }`}>
                          <div>
                            <div className="text-xs font-bold text-[#263449] flex items-center gap-2">
                              <span>NC (No Charge / Complimentary Stay)</span>
                              {isNcStay && (
                                <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-mono font-bold uppercase">
                                  NC ACTIVE • ₹0
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {isNcStay
                                ? 'All tariff, extra charges & GST set to ₹0 — check-in completes without any payment.'
                                : 'Press for complimentary / house-use stay to make total amount ₹0 and check in directly.'}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={isViewOnly || isCheckInGstLockedByExistingInvoice}
                            onClick={() => {
                              const next = !isNcStay;
                              setIsNcStay(next);
                              if (next) {
                                setDiscountEnabled(false);
                                setSettlementEnabled(false);
                                setIsHybridCheckInPay(false);
                                setPaidAmount(0);
                                setCheckInGstMode('non_gst');
                                setGstPercent(0);
                              } else {
                                if (hotelSettings?.isGstEnabled === false) {
                                  setGstPercent(0);
                                  setCheckInGstMode('non_gst');
                                } else if (hotelSettings?.roomRateIncludesGst) {
                                  setGstPercent(configuredDefaultGst || 5);
                                  setCheckInGstMode('including_gst');
                                } else {
                                  setGstPercent(configuredDefaultGst || 5);
                                  setCheckInGstMode('gst_extra');
                                }
                              }
                            }}
                            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all shrink-0 cursor-pointer disabled:opacity-50 ${
                              isNcStay
                                ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs'
                                : 'bg-[#F4F6F9] hover:bg-[#FDF8ED] text-[#263449] border border-[color:var(--ds-accent,#C49A3A)]/70'
                            }`}
                          >
                            {isNcStay ? '✓ NC Active (₹0)' : 'NC (₹0)'}
                          </button>
                        </div>

                        <div className="p-4 rounded-xl bg-[#F4F6F9] border border-[#DCE3EC] space-y-3">
                          <span className="text-[11px] font-mono font-extrabold uppercase tracking-wider text-[#263449] flex items-center gap-1.5">
                            <Receipt className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> PRICE BREAKDOWN
                          </span>

                          <div className="space-y-1.5 text-xs font-mono">
                            {isNcStay ? (
                              <div className="flex justify-between gap-2 text-emerald-800 font-bold">
                                <span>NC — Complimentary / No Charge Stay ({stayNights} Night{stayNights > 1 ? 's' : ''})</span>
                                <strong className="shrink-0">₹0</strong>
                              </div>
                            ) : (
                              liveCheckInCharges.map((ch, idx) => (
                                <div key={`${ch.id}-${idx}`} className="flex justify-between gap-2 text-slate-700">
                                  <span className="truncate">
                                    {ch.description}
                                    {ch.roomNumber ? ` (${ch.roomNumber})` : ''}
                                  </span>
                                  <strong className="text-[#263449] shrink-0">
                                    ₹{Number(ch.amount || 0).toLocaleString('en-IN')}
                                  </strong>
                                </div>
                              ))
                            )}

                            {totalEffectiveDiscount > 0 && (
                              <div className="flex justify-between gap-2 text-amber-700">
                                <span>Discount &amp; Adjustment</span>
                                <strong>− ₹{totalEffectiveDiscount.toLocaleString('en-IN')}</strong>
                              </div>
                            )}

                            <div className="flex justify-between gap-2 text-slate-700">
                              <span>
                                {checkInGstMode === 'including_gst'
                                  ? `GST Included (${gstPercent || configuredDefaultGst || 5}%)`
                                  : checkInGstMode === 'non_gst'
                                  ? 'GST (0% Non-GST)'
                                  : `GST (${gstPercent}%)`}
                              </span>
                              <strong className="text-[#263449]">₹{gstTax.toLocaleString('en-IN')}</strong>
                            </div>

                            <div className="flex justify-between gap-2 pt-2 border-t border-[#DCE3EC] text-sm">
                              <span className="font-sans font-bold text-[#263449]">
                                Total Amount{' '}
                                <span className="text-[11px] font-normal text-slate-500">
                                  {checkInGstMode === 'including_gst'
                                    ? `(Tariff includes ${gstPercent || 5}% GST)`
                                    : checkInGstMode === 'non_gst' || gstPercent <= 0
                                    ? '(Non-GST / 0% Tax)'
                                    : '(Inclusive of taxes)'}
                                </span>
                              </span>
                              <strong className="text-[color:var(--ds-accent-dark,#8B691E)] font-extrabold">
                                ₹{finalAmount.toLocaleString('en-IN')}
                              </strong>
                            </div>
                          </div>

                          {/* Discount ON/OFF Toggle */}
                          <div className="pt-2.5 border-t border-[#DCE3EC]/80 space-y-2">
                            <div className="flex items-center justify-between">
                              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#263449] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={discountEnabled}
                                  onChange={e => setDiscountEnabled(e.target.checked)}
                                  className="w-4 h-4 accent-[#B5822D] cursor-pointer"
                                />
                                <span>Apply Discount</span>
                              </label>
                              {discountEnabled && (
                                <div className="inline-flex rounded-lg border border-[#DCE3EC] bg-white overflow-hidden text-[11px] font-mono font-bold">
                                  <button
                                    type="button"
                                    onClick={() => setDiscountMode('fixed')}
                                    className={`px-2 py-0.5 cursor-pointer ${discountMode === 'fixed' ? 'bg-[#F6E9C8] text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/50' : 'text-slate-600'}`}
                                  >
                                    ₹ Flat
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDiscountMode('percent')}
                                    className={`px-2 py-0.5 cursor-pointer ${discountMode === 'percent' ? 'bg-[#F6E9C8] text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/50' : 'text-slate-600'}`}
                                  >
                                    % Pct
                                  </button>
                                </div>
                              )}
                            </div>
                            {discountEnabled && (
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  type="number"
                                  step="any"
                                  min={0}
                                  value={discountInputValue || ''}
                                  onChange={e => setDiscountInputValue(Math.max(0, Number(e.target.value) || 0))}
                                  placeholder={discountMode === 'percent' ? 'Discount %' : 'Discount ₹'}
                                  className="px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono font-bold bg-white"
                                />
                                <input
                                  type="text"
                                  value={discountReason}
                                  onChange={e => setDiscountReason(e.target.value)}
                                  placeholder="Discount reason (optional)"
                                  className="px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs bg-white"
                                />
                              </div>
                            )}

                            {/* Negotiated Settlement ON/OFF Toggle */}
                            <div className="flex items-center justify-between pt-1">
                              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#263449] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={settlementEnabled}
                                  onChange={e => setSettlementEnabled(e.target.checked)}
                                  className="w-4 h-4 accent-[#B5822D] cursor-pointer"
                                />
                                <span>Negotiated Final Settlement</span>
                              </label>
                              {settlementEnabled && (
                                <div className="inline-flex rounded-lg border border-[#DCE3EC] bg-white overflow-hidden text-[11px] font-mono font-bold">
                                  <button
                                    type="button"
                                    onClick={() => setSettlementMode('exact')}
                                    className={`px-2 py-0.5 cursor-pointer ${settlementMode === 'exact' ? 'bg-[#F6E9C8] text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/50' : 'text-slate-600'}`}
                                  >
                                    Exact Total ₹
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSettlementMode('adjustment')}
                                    className={`px-2 py-0.5 cursor-pointer ${settlementMode === 'adjustment' ? 'bg-[#F6E9C8] text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/50' : 'text-slate-600'}`}
                                  >
                                    Subtract ₹
                                  </button>
                                </div>
                              )}
                            </div>
                            {settlementEnabled && (
                              <div className="grid grid-cols-2 gap-2">
                                {settlementMode === 'exact' ? (
                                  <input
                                    type="number"
                                    step="any"
                                    min={0}
                                    value={settlementTargetInput}
                                    onChange={e =>
                                      setSettlementTargetInput(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)))
                                    }
                                    placeholder="Target final ₹"
                                    className="px-2.5 py-1.5 border border-[color:var(--ds-accent,#C49A3A)] rounded-lg text-xs font-mono font-bold bg-white"
                                  />
                                ) : (
                                  <input
                                    type="number"
                                    step="any"
                                    min={0}
                                    value={settlementAdjustmentInput || ''}
                                    onChange={e => setSettlementAdjustmentInput(Math.max(0, Number(e.target.value) || 0))}
                                    placeholder="Subtract ₹"
                                    className="px-2.5 py-1.5 border border-[color:var(--ds-accent,#C49A3A)] rounded-lg text-xs font-mono font-bold bg-white"
                                  />
                                )}
                                <input
                                  type="text"
                                  value={settlementReason}
                                  onChange={e => setSettlementReason(e.target.value)}
                                  placeholder="Manager approval reason *"
                                  className="px-2.5 py-1.5 border border-[color:var(--ds-accent,#C49A3A)] rounded-lg text-xs bg-white"
                                />
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Communication Preferences */}
                        <div className="p-4 rounded-xl bg-white border border-[#DCE3EC] space-y-2.5">
                          <span className="text-[11px] font-mono font-extrabold uppercase tracking-wider text-[#263449] block">
                            COMMUNICATION PREFERENCES
                          </span>
                          <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-[#DCE3EC] hover:bg-[#F4F6F9]/60 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={commEmail}
                              onChange={e => setCommEmail(e.target.checked)}
                              className="w-4 h-4 mt-0.5 accent-[#B5822D] cursor-pointer"
                            />
                            <div>
                              <span className="text-xs font-bold text-[#263449] block">Email confirmation</span>
                              <span className="text-[11px] text-slate-500">Send booking &amp; GRC details to guest email</span>
                            </div>
                          </label>
                          <label className="flex items-start gap-2.5 p-2.5 rounded-xl border border-[#DCE3EC] hover:bg-[#F4F6F9]/60 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={commSms}
                              onChange={e => setCommSms(e.target.checked)}
                              className="w-4 h-4 mt-0.5 accent-[#B5822D] cursor-pointer"
                            />
                            <div>
                              <span className="text-xs font-bold text-[#263449] block">SMS / WhatsApp confirmation</span>
                              <span className="text-[11px] text-slate-500">Send booking summary to guest mobile</span>
                            </div>
                          </label>
                        </div>
                      </div>

                      {/* RIGHT HALF: PAYMENT SUMMARY & 4 BOOKING ACTIONS */}
        <CheckInPaymentOptions model={model} />
                    </div>
                  </section>
    </>
  );
}
