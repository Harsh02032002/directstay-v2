import React from 'react';
import { PaymentMethod } from '@directstay/shared/types/pms';
import { Check, FileCheck, DollarSign } from 'lucide-react';
import { PaymentModeDetailsCard } from '../../../billing/PaymentModeDetailsCard';
import type { ScreenModel } from '../types';

export default function CheckInPaymentOptions({ model }: { model: ScreenModel }) {
  const {
    isNcStay, isCheckInGstLockedByExistingInvoice, existingStayPrimaryInvoice, checkInGstMode, gstPercent,
    configuredDefaultGst, setCheckInGstMode, setGstPercent, roomRate, finalAmount, gstTax, advanceAmount,
    balanceAmount, setGstInvoiceCategory, gstInvoiceCategory, companyName, setCompanyName, gstNumber,
    setGstNumber, isHybridCheckInPay, paymentMethod, setIsHybridCheckInPay, paidAmount, useConfiguredPay,
    hotelPayCfg, setCheckInSplitRows, setPaymentMethod, effectiveDeskReceivedNow, setPaidAmount,
    hotelPayModes, checkInSplitRows, singlePaymentRef, setSinglePaymentRef, editingCheckIn, isViewOnly,
    isSubmittingAction, isFutureAdvanceArrival, selectedBooking, activeSessionBookingId,
    handleCreateReservationAction,
  } = model;

  return (
    <>
                      <div className="p-4 rounded-xl bg-[#F4F6F9] border border-[color:var(--ds-accent,#C49A3A)]/50 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono font-extrabold uppercase tracking-wider text-[#263449] flex items-center gap-1.5">
                            <DollarSign className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> PAYMENT SUMMARY
                          </span>
                        </div>

                        {/* 3-Way GST Billing Mode Selector */}
                        <div className="bg-white border border-[#DCE3EC] rounded-xl p-3.5 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <label className="text-[11px] font-mono uppercase font-bold text-[#263449] block">
                              GST Billing Mode *
                            </label>
                            {isNcStay ? (
                            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold">
                              NC (No Charge) is active — all billing, GST &amp; payment fields are ₹0 for complimentary check-in.
                            </div>
                          ) : isCheckInGstLockedByExistingInvoice && existingStayPrimaryInvoice ? (
                              <span className="text-[10px] font-mono font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded">
                                🔒 Locked #{existingStayPrimaryInvoice.invoiceNumber}
                              </span>
                            ) : (
                              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border whitespace-nowrap ${
                                checkInGstMode === 'non_gst'
                                  ? 'bg-amber-100 text-amber-900 border-amber-300'
                                  : checkInGstMode === 'including_gst'
                                  ? 'bg-blue-100 text-blue-900 border-blue-300'
                                  : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                              }`}>
                                {checkInGstMode === 'non_gst'
                                  ? 'Non-GST (0%)'
                                  : checkInGstMode === 'including_gst'
                                  ? `Including GST (${gstPercent || configuredDefaultGst || 5}%)`
                                  : `GST Extra (+${gstPercent || configuredDefaultGst || 5}%)`}
                              </span>
                            )}
                          </div>
                          {isNcStay ? (
                            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-semibold">
                              NC (No Charge) is active — all billing, GST &amp; payment fields are ₹0 for complimentary check-in.
                            </div>
                          ) : isCheckInGstLockedByExistingInvoice && existingStayPrimaryInvoice ? (
                            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium">
                              Advance invoice <strong>#{existingStayPrimaryInvoice.invoiceNumber}</strong> is already generated ({gstPercent > 0 ? `With GST ${gstPercent}%` : 'No GST 0%'}). GST cannot be edited on a generated invoice.
                            </div>
                          ) : (
                            <div className="grid grid-cols-1 gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setCheckInGstMode('non_gst');
                                  setGstPercent(0);
                                }}
                                className={`w-full px-3 py-2 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 !whitespace-normal ${
                                  checkInGstMode === 'non_gst'
                                    ? 'bg-amber-50 border-[color:var(--ds-accent,#C49A3A)] text-amber-950 shadow-2xs ring-1 ring-[color:var(--ds-accent,#C49A3A)]/30'
                                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-bold leading-snug">1. Non-GST (0%)</div>
                                  <div className="text-[10.5px] text-slate-500 leading-snug">Bill of Supply • No Tax</div>
                                </div>
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold shrink-0 ${
                                  checkInGstMode === 'non_gst' ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white' : 'bg-slate-100 text-slate-600'
                                }`}>
                                  0%
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCheckInGstMode('gst_extra');
                                  setGstPercent(configuredDefaultGst > 0 ? configuredDefaultGst : 5);
                                }}
                                className={`w-full px-3 py-2 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 !whitespace-normal ${
                                  checkInGstMode === 'gst_extra'
                                    ? 'bg-emerald-50 border-emerald-500 text-emerald-950 shadow-2xs ring-1 ring-emerald-500/25'
                                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-bold leading-snug">2. GST Extra (+{configuredDefaultGst > 0 ? configuredDefaultGst : 5}%)</div>
                                  <div className="text-[10.5px] text-slate-500 leading-snug">Rate + GST Added on Top</div>
                                </div>
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold shrink-0 ${
                                  checkInGstMode === 'gst_extra' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                                }`}>
                                  +{configuredDefaultGst > 0 ? configuredDefaultGst : 5}%
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setCheckInGstMode('including_gst');
                                  setGstPercent(configuredDefaultGst > 0 ? configuredDefaultGst : 5);
                                }}
                                className={`w-full px-3 py-2 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 !whitespace-normal ${
                                  checkInGstMode === 'including_gst'
                                    ? 'bg-blue-50 border-blue-500 text-blue-950 shadow-2xs ring-1 ring-blue-500/25'
                                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-bold leading-snug">3. Including GST ({configuredDefaultGst > 0 ? configuredDefaultGst : 5}%)</div>
                                  <div className="text-[10.5px] text-slate-500 leading-snug">Tariff Includes GST (Net ₹{roomRate || 0})</div>
                                </div>
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-bold shrink-0 ${
                                  checkInGstMode === 'including_gst' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                                }`}>
                                  Incl.
                                </span>
                              </button>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-end justify-between gap-3 bg-white p-3.5 rounded-xl border border-[#DCE3EC]">
                          <div>
                            <span className="text-[10px] font-mono uppercase text-slate-500 font-bold block">
                              ESTIMATED TOTAL
                            </span>
                            <strong className="text-2xl font-mono font-black text-[#263449]">
                              ₹{finalAmount.toLocaleString('en-IN')}
                            </strong>
                            <span className="text-[10px] text-slate-500 block">
                              {checkInGstMode === 'including_gst'
                                ? `Tariff includes ${gstPercent || 5}% GST (Tax ₹${gstTax.toLocaleString('en-IN')})`
                                : checkInGstMode === 'non_gst' || gstPercent <= 0
                                ? 'Without GST (0% Bill of Supply)'
                                : `Inclusive of ${gstPercent}% GST`}
                            </span>
                          </div>
                          <div className="text-right font-mono text-xs space-y-0.5">
                            {advanceAmount > 0 && (
                              <div className="text-emerald-700 font-bold">
                                Pre-Paid Adv: ₹{advanceAmount.toLocaleString('en-IN')}
                              </div>
                            )}
                            <div className={balanceAmount > 0 ? 'text-amber-700 font-extrabold' : 'text-emerald-700 font-extrabold'}>
                              Balance Due: ₹{balanceAmount.toLocaleString('en-IN')}
                            </div>
                          </div>
                        </div>

                        {checkInGstMode !== 'non_gst' && gstPercent > 0 && (
                          <div className="p-3 rounded-xl bg-white border border-[#DCE3EC] space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-mono uppercase font-bold text-slate-600">GST INVOICE TYPE</span>
                              <div className="inline-flex rounded-lg border border-[#DCE3EC] overflow-hidden text-[11px] font-mono font-bold">
                                <button type="button" onClick={() => setGstInvoiceCategory('B2C')} className={`px-3 py-1 cursor-pointer ${gstInvoiceCategory === 'B2C' ? 'bg-[#F6E9C8] text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/50' : 'text-slate-600'}`}>B2C</button>
                                <button type="button" onClick={() => setGstInvoiceCategory('B2B')} className={`px-3 py-1 cursor-pointer ${gstInvoiceCategory === 'B2B' ? 'bg-[#F6E9C8] text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/50' : 'text-slate-600'}`}>B2B</button>
                              </div>
                            </div>
                            {gstInvoiceCategory === 'B2B' && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input type="text" value={companyName} onChange={e => setCompanyName(e.target.value)} placeholder="Company name" className="px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs bg-white" />
                                <input type="text" value={gstNumber} onChange={e => setGstNumber(e.target.value.toUpperCase())} placeholder="Company GSTIN" className="px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono bg-white" />
                              </div>
                            )}
                          </div>
                        )}

                        {/* Payment Method + Paid Amount (or Hybrid Split Rows) */}
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-2 gap-2.5 items-end">
                            <div className="space-y-1.5 min-w-0">
                              <label className="text-[10px] font-mono uppercase font-bold text-slate-600 block whitespace-nowrap leading-none">
                                PAYMENT METHOD
                              </label>
                              <select
                                value={isHybridCheckInPay ? 'Hybrid' : paymentMethod}
                                onChange={e => {
                                  const v = e.target.value;
                                  if (v === 'Hybrid') {
                                    setIsHybridCheckInPay(true);
                                    const rem = Math.max(0, finalAmount - advanceAmount);
                                    const seed = Number(paidAmount) > 0 ? Number(paidAmount) : rem;
                                    const half = Math.floor(seed / 2);
                                    const hyM1 = (useConfiguredPay ? hotelPayCfg.options[0].value : 'Cash') as PaymentMethod;
                                    const hyM2 = (useConfiguredPay
                                      ? (hotelPayCfg.options[1] || hotelPayCfg.options[0]).value
                                      : 'UPI') as PaymentMethod;
                                    setCheckInSplitRows([
                                      { id: 'ci-sp-1', method: hyM1, amount: half, ref: '' },
                                      {
                                        id: 'ci-sp-2',
                                        method: hyM2,
                                        amount: Math.max(0, Math.round((seed - half) * 100) / 100),
                                        ref: '',
                                      },
                                    ]);
                                  } else {
                                    setIsHybridCheckInPay(false);
                                    setPaymentMethod(v as PaymentMethod);
                                  }
                                }}
                                className="w-full h-10 px-2.5 border border-[#C2CDD9] rounded-xl text-xs font-bold bg-white"
                              >
                                {useConfiguredPay ? (
                                  <>
                                    {hotelPayCfg.options.map((o) => (
                                      <option key={o.value} value={o.value}>
                                        {o.label}
                                      </option>
                                    ))}
                                    {!isHybridCheckInPay &&
                                      !hotelPayCfg.options.some((o) => o.value === paymentMethod) && (
                                        <option value={paymentMethod}>{String(paymentMethod)}</option>
                                      )}
                                    {hotelPayCfg.hybridAllowed && (
                                      <option value="Hybrid">⇄ Hybrid / Split Payment</option>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    <option value="Cash">Cash</option>
                                    <option value="UPI">UPI</option>
                                    <option value="Card">Card</option>
                                    <option value="Bank Transfer">Bank Transfer</option>
                                    <option value="Online">Virtual Payment / Online</option>
                                    <option value="Hybrid">⇄ Hybrid / Split Payment</option>
                                  </>
                                )}
                              </select>
                            </div>

                            <div className="space-y-1.5 min-w-0">
                              <label className="text-[10px] font-mono uppercase font-bold text-slate-600 block whitespace-nowrap leading-none">
                                PAID AMOUNT (₹)
                              </label>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                readOnly={isHybridCheckInPay}
                                value={isHybridCheckInPay ? effectiveDeskReceivedNow : paidAmount || ''}
                                onWheel={(e) => e.currentTarget.blur()}
                                onChange={e => setPaidAmount(Math.max(0, Number(e.target.value) || 0))}
                                placeholder="₹0.00"
                                className={`w-full h-10 px-3 border border-[#C2CDD9] rounded-xl text-xs font-mono font-bold ${
                                  isHybridCheckInPay ? 'bg-emerald-50 text-emerald-900 cursor-not-allowed' : 'bg-white'
                                }`}
                              />
                            </div>
                          </div>

                          {!isHybridCheckInPay && balanceAmount > 0 && (
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => setPaidAmount(Math.max(0, Math.round((finalAmount - advanceAmount) * 100) / 100))}
                                className="px-2.5 py-1 rounded-lg bg-[#FDF6E7] hover:bg-[#F6E9C8] border border-[#EED9A4] text-[10.5px] font-mono font-bold text-[color:var(--ds-accent-dark,#8B691E)] transition cursor-pointer"
                              >
                                Fill Full (₹{Math.max(0, finalAmount - advanceAmount).toLocaleString('en-IN')})
                              </button>
                            </div>
                          )}

                          {/* Live UPI QR scanner / Bank account card for the selected payment mode */}
                          {useConfiguredPay && !isHybridCheckInPay && (
                            <PaymentModeDetailsCard
                              modes={hotelPayModes}
                              value={String(paymentMethod)}
                              amount={Number(paidAmount) || 0}
                              variant="checkin"
                            />
                          )}

                          {/* Hybrid / Split Payment Rows */}
                          {isHybridCheckInPay ? (
                            <div className="p-3 rounded-xl bg-white border border-[color:var(--ds-accent,#C49A3A)]/60 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-[#263449]">⇄ Hybrid / Split Payment Rows</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCheckInSplitRows(prev => [
                                      ...prev,
                                      {
                                        id: `ci-sp-${Date.now()}`,
                                        method: (useConfiguredPay
                                          ? (hotelPayCfg.options.find((o) => o.value === 'Card') || hotelPayCfg.options[0]).value
                                          : 'Card') as PaymentMethod,
                                        amount: '',
                                        ref: '',
                                      },
                                    ])
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-[#F4F6F9] hover:bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)] text-[11px] font-bold text-[color:var(--ds-accent-dark,#8B691E)] cursor-pointer"
                                >
                                  + Add Method
                                </button>
                              </div>
                              {checkInSplitRows.map((sp, idx) => (
                                <div key={sp.id} className="grid grid-cols-12 gap-1.5 items-center">
                                  <select
                                    value={sp.method}
                                    onChange={e =>
                                      setCheckInSplitRows(prev =>
                                        prev.map(r => (r.id === sp.id ? { ...r, method: e.target.value as PaymentMethod } : r))
                                      )
                                    }
                                    className="col-span-4 px-2 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-bold bg-white"
                                  >
                                    {useConfiguredPay ? (
                                      <>
                                        {hotelPayCfg.options.map((o) => (
                                          <option key={o.value} value={o.value}>
                                            {o.value === 'Bank Transfer' ? 'Bank' : o.value === 'Online' ? 'Virtual' : o.label}
                                          </option>
                                        ))}
                                        {!hotelPayCfg.options.some((o) => o.value === sp.method) && (
                                          <option value={sp.method}>{String(sp.method)}</option>
                                        )}
                                      </>
                                    ) : (
                                      <>
                                        <option value="Cash">Cash</option>
                                        <option value="UPI">UPI</option>
                                        <option value="Card">Card</option>
                                        <option value="Bank Transfer">Bank</option>
                                        <option value="Online">Virtual</option>
                                      </>
                                    )}
                                  </select>
                                  <input
                                    type="number"
                                    min={0}
                                    step="any"
                                    value={sp.amount}
                                    onChange={e =>
                                      setCheckInSplitRows(prev =>
                                        prev.map(r =>
                                          r.id === sp.id
                                            ? { ...r, amount: e.target.value === '' ? '' : Number(e.target.value) }
                                            : r
                                        )
                                      )
                                    }
                                    placeholder={`Amt #${idx + 1}`}
                                    className="col-span-3 px-2 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono font-bold bg-white"
                                  />
                                  <input
                                    type="text"
                                    value={sp.ref ?? (sp as any).reference ?? ''}
                                    onChange={e =>
                                      setCheckInSplitRows(prev =>
                                        prev.map(r => (r.id === sp.id ? { ...r, ref: e.target.value } : r))
                                      )
                                    }
                                    placeholder="UTR / Ref"
                                    className="col-span-4 px-2 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono bg-white"
                                  />
                                  <button
                                    type="button"
                                    disabled={checkInSplitRows.length <= 2}
                                    onClick={() => setCheckInSplitRows(prev => prev.filter(r => r.id !== sp.id))}
                                    className="col-span-1 py-1.5 rounded-lg text-slate-600 hover:bg-amber-50 disabled:opacity-30 font-bold text-xs cursor-pointer"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ))}
                              {useConfiguredPay &&
                                checkInSplitRows.map((sp) => (
                                  <div key={`ci-card-${sp.id}`}>
                                    <PaymentModeDetailsCard
                                      modes={hotelPayModes}
                                      value={String(sp.method)}
                                      amount={Number(sp.amount) || 0}
                                      variant="checkin"
                                    />
                                  </div>
                                ))}
                              <div className="flex justify-between text-[11px] font-mono pt-1 border-t border-[#DCE3EC]">
                                <span className="text-emerald-700 font-bold">
                                  Combined: ₹{effectiveDeskReceivedNow.toLocaleString('en-IN')}
                                </span>
                                <span className={balanceAmount > 0 ? 'text-amber-700 font-bold' : 'text-emerald-700 font-bold'}>
                                  Due: ₹{balanceAmount.toLocaleString('en-IN')}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <label className="text-[10px] font-mono uppercase font-bold text-slate-600 block">
                                PAYMENT REMARK / UTR (OPTIONAL)
                              </label>
                              <input
                                type="text"
                                value={singlePaymentRef}
                                onChange={e => setSinglePaymentRef(e.target.value)}
                                placeholder="Transaction ID / UTR / Notes"
                                className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono bg-white"
                              />
                            </div>
                          )}
                        </div>

                        {/* 4 BOOKING ACTION BUTTONS */}
                        <div className="space-y-2 pt-1">
                          {editingCheckIn && isViewOnly ? (
                            <div className="w-full py-2.5 px-3 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-xs font-bold text-center">
                              Read-Only View Mode — click &ldquo;Edit This Stay&rdquo; at the top to make changes
                            </div>
                          ) : (
                          <button
                            type="submit"
                            disabled={isSubmittingAction}
                            className="w-full py-3 rounded-xl bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[color:var(--ds-accent-dark,#A8812B)] text-white border border-[color:var(--ds-accent-dark,#A8812B)] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
                          >
                            <FileCheck className="w-4 h-4 text-white" />
                            {isSubmittingAction
                              ? 'Saving Check-In...'
                              : editingCheckIn
                              ? `Update Stay Details (${editingCheckIn.id})`
                              : isFutureAdvanceArrival
                              ? 'Confirm Advance Booking'
                              : selectedBooking
                              ? `Reserve & Check-In Now (${selectedBooking.id})`
                              : activeSessionBookingId
                              ? `Reserve & Check-In Now (${activeSessionBookingId})`
                              : 'Reserve & Check-In Now'}
                          </button>
                          )}

                          {!editingCheckIn && (
                            <>
                              <button
                                type="button"
                                disabled={isSubmittingAction}
                                onClick={() => handleCreateReservationAction('Confirmed', 'Reservation Confirmed')}
                                className="w-full py-2.5 rounded-xl bg-white hover:bg-[#FDF8ED] border border-[#C2CDD9] text-[#263449] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                <Check className="w-4 h-4 text-emerald-700" /> Confirm Reservation Only
                              </button>

                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  disabled={isSubmittingAction}
                                  onClick={() => handleCreateReservationAction('Draft', 'Draft Saved')}
                                  className="py-2 rounded-xl bg-white hover:bg-[#F4F6F9] border border-[#DCE3EC] text-[#263449] text-xs font-bold cursor-pointer disabled:opacity-50"
                                >
                                  Save as Draft
                                </button>
                                <button
                                  type="button"
                                  disabled={isSubmittingAction}
                                  onClick={() => handleCreateReservationAction('Waiting', 'Added to Waitlist')}
                                  className="py-2 rounded-xl bg-white hover:bg-amber-50 border border-[#DCE3EC] text-[#263449] text-xs font-bold cursor-pointer disabled:opacity-50"
                                >
                                  Add to Waitlist
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
    </>
  );
}
