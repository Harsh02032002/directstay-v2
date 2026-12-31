import React from 'react';
import { Printer, ChefHat, CheckCircle2, X, Calendar } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { getIstTodayStr } from '../utils/posHelpers';
import { PosCheckoutPaymentSection } from './PosCheckoutPaymentSection';
import { usePosModule } from '../context';

export const PosCheckoutModal: React.FC = () => {
  const {
    posCapabilities,
    orderType,
    tableNumber,
    dineInPax,
    customerNameInput,
    setCustomerNameInput,
    advanceDepositCredit,
    cart,
    showAdditionalModal,
    setShowAdditionalModal,
    instructions,
    setInstructions,
    activeBooking,
    getLineConfiguredInfo,
    getEffectiveLineUnitPrice,
    isCartLinePriceOverridden,
    taxSettings,
    configuredFnbGst,
    canApprove,
    canOverrideItemPrice,
    discountEnabled,
    setDiscountEnabled,
    discountType,
    setDiscountType,
    discountValue,
    setDiscountValue,
    discountReason,
    setDiscountReason,
    couponInput,
    setCouponInput,
    settlementEnabled,
    setSettlementEnabled,
    settlementFinal,
    setSettlementFinal,
    settlementReason,
    setSettlementReason,
    gstMode,
    setGstMode,
    gstEnabled,
    grandTotal,
    customerGstin,
    setCustomerGstin,
    companyName,
    setCompanyName,
    customerAddress,
    setCustomerAddress,
    tourNo,
    setTourNo,
    nationality,
    setNationality,
    operationalDateRef,
    customOrderDate,
    setCustomOrderDate,
    customOrderTime,
    setCustomOrderTime,
    bill,
    subtotal,
    taxAmount,
    discountAmount,
    netPayableAfterDeposit,
    setLinePrice,
    commitLinePriceBlur,
    setLineReason,
    setLineItemDiscount,
    resetLinePrice,
    handleApplyCouponCode,
    handleFinalizeOrder,
  } = usePosModule();
  return (
    <>
      {showAdditionalModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowAdditionalModal(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full p-5 space-y-4 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Final Billing, Price Edit, Discount, GST &amp; Settlement
                </h3>
                <p className="text-xs text-slate-500">
                  {orderType} •{' '}
                  {orderType === 'Room Service'
                    ? `Room ${activeBooking?.roomNumbers.join(', ') || 'N/A'} (${activeBooking?.customerName || 'Guest'})`
                    : orderType === 'Dine In'
                    ? `Table ${tableNumber} (${dineInPax} PAX)`
                    : `Takeaway (${customerNameInput || 'Walk-In'})`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdditionalModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Item-Wise Price & Discount Adjustments (Single place on Final Settlement Screen — Option B) */}
              <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-extrabold text-slate-900 text-xs">
                      Item-Wise Price &amp; Discount Adjustments (This Order Only)
                    </span>
                    <p className="text-[10px] text-slate-500">
                      Edit any dish&apos;s Order ₹ or Item Disc ₹ here — master menu price stays unchanged.
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                    {cart.length} {cart.length === 1 ? 'Item' : 'Items'}
                  </span>
                </div>

                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {cart.map((line) => {
                    const { lineId, item, qty, priceDraft, overrideReason, variant, itemDiscount } = line;
                    const { configuredUnitPrice } = getLineConfiguredInfo(line);
                    const eff = getEffectiveLineUnitPrice(line);
                    const overridden = isCartLinePriceOverridden(line);
                    const lineNet = r2(Math.max(0, eff * qty - (Number(itemDiscount) || 0)));
                    return (
                      <div
                        key={lineId}
                        className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="font-bold text-slate-900 truncate">
                              {item.name}
                              {variant ? (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                                  {variant}
                                </span>
                              ) : null}
                              <span className="ml-1.5 text-slate-500 font-semibold">× {qty}</span>
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Menu Rate: {formatCurrency(configuredUnitPrice)}
                              {overridden && (
                                <span className="ml-1.5 text-amber-700 font-bold">
                                  • Custom Rate: {formatCurrency(eff)}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] font-bold text-slate-500">Order ₹</span>
                              <input
                                type="text"
                                inputMode="decimal"
                                disabled={!canOverrideItemPrice}
                                title={
                                  canOverrideItemPrice
                                    ? 'Custom selling price for this order only — original menu master price stays unchanged'
                                    : 'Authorised staff permission is required to change an item selling price'
                                }
                                value={priceDraft !== undefined ? priceDraft : String(eff)}
                                onFocus={(e) => e.currentTarget.select()}
                                onChange={(e) => setLinePrice(lineId, e.target.value)}
                                onBlur={() => commitLinePriceBlur(lineId)}
                                className={`w-20 px-2 py-1 rounded-lg border text-xs font-extrabold disabled:bg-slate-100 disabled:text-slate-400 ${
                                  overridden
                                    ? 'border-amber-400 bg-amber-50 text-amber-950'
                                    : 'border-slate-300 bg-white text-slate-900'
                                }`}
                              />
                            </div>

                            <div className="flex items-center gap-1">
                              <span className="text-[10px] font-bold text-slate-500">Disc ₹</span>
                              <input
                                type="number"
                                min={0}
                                value={itemDiscount || ''}
                                onChange={(e) => setLineItemDiscount(lineId, e.target.value)}
                                placeholder="0"
                                title="Item-level discount (₹)"
                                className="w-16 px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px] font-bold"
                              />
                            </div>

                            <span className="font-extrabold text-slate-900 w-16 text-right">
                              {formatCurrency(lineNet)}
                            </span>
                          </div>
                        </div>

                        {overridden && (
                          <div className="space-y-1.5 pt-1 border-t border-amber-100">
                            <div className="flex items-center justify-between text-[10px] font-bold text-amber-800">
                              <span>
                                Custom Order Price: ₹{eff} (Master Price ₹{configuredUnitPrice} unchanged)
                              </span>
                              <button
                                type="button"
                                onClick={() => resetLinePrice(lineId)}
                                className="underline hover:text-amber-950 cursor-pointer"
                              >
                                Reset to ₹{configuredUnitPrice}
                              </button>
                            </div>
                            <input
                              type="text"
                              placeholder="Reason for custom price (required for audit log) *"
                              value={overrideReason || ''}
                              onChange={(e) => setLineReason(lineId, e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-[11px]"
                            />
                            <div className="flex flex-wrap gap-1">
                              {['Special Guest Prep', 'Extra Rich / Add-on', 'Custom Order Rate'].map(
                                (preset) => (
                                  <button
                                    key={preset}
                                    type="button"
                                    onClick={() => setLineReason(lineId, preset)}
                                    className="px-2 py-0.5 rounded bg-white border border-amber-200 hover:border-amber-400 text-[10px] font-semibold text-amber-900 cursor-pointer"
                                  >
                                    {preset}
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Kitchen / Chef Notes &amp; Dietary Instructions
                </label>
                <input
                  type="text"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="e.g. Less spicy, no onion, serve starter first..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-medium"
                />
              </div>

              {/* Coupon Code & Discount Section */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">Coupon Code &amp; Order Discount</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="WELCOME10 / FLAT100"
                      className="w-36 px-2 py-1 rounded-lg border border-slate-200 bg-white font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={handleApplyCouponCode}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-400 font-bold text-[11px] cursor-pointer"
                    >
                      Apply Coupon
                    </button>
                  </div>
                </div>

                <label className="flex items-center justify-between cursor-pointer pt-1">
                  <span className="font-bold text-slate-800">Enable Full-Order Discount</span>
                  <input
                    type="checkbox"
                    checked={discountEnabled}
                    onChange={(e) => {
                      setDiscountEnabled(e.target.checked);
                      if (e.target.checked) setSettlementEnabled(false);
                    }}
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>
                {discountEnabled && (
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={discountType}
                        onChange={(e) => setDiscountType(e.target.value as 'fixed' | 'percent')}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                      >
                        <option value="fixed">Fixed (₹)</option>
                        <option value="percent">Percent (%)</option>
                      </select>
                      <input
                        type="number"
                        min={0}
                        max={discountType === 'percent' ? 100 : subtotal}
                        value={discountValue}
                        onChange={(e) =>
                          setDiscountValue(e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0))
                        }
                        placeholder={discountType === 'percent' ? 'e.g. 10%' : 'e.g. ₹100'}
                        className="col-span-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-bold"
                      />
                    </div>
                    <input
                      type="text"
                      value={discountReason}
                      onChange={(e) => setDiscountReason(e.target.value)}
                      placeholder="Reason for discount (required for audit log)"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                )}
              </div>

              {/* Negotiated Final Settlement Price */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <span className="font-bold text-slate-800">Negotiated Final Settlement Price</span>
                    <p className="text-[10px] text-slate-500">
                      Override final payable total (GST-inclusive when GST is ON)
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settlementEnabled}
                    disabled={!canApprove}
                    onChange={(e) => {
                      setSettlementEnabled(e.target.checked);
                      if (e.target.checked) {
                        setDiscountEnabled(false);
                        if (settlementFinal === '') setSettlementFinal(bill.grandBeforeSettlement);
                      }
                    }}
                    className="w-4 h-4 accent-amber-500"
                  />
                </label>
                {settlementEnabled && (
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-2 gap-2 items-center">
                      <span className="text-[11px] text-slate-600">
                        Calculated Bill: <strong>{formatCurrency(bill.grandBeforeSettlement)}</strong>
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={settlementFinal}
                        onChange={(e) =>
                          setSettlementFinal(e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0))
                        }
                        placeholder="Agreed final ₹"
                        className="px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 font-extrabold text-slate-900"
                      />
                    </div>
                    <input
                      type="text"
                      value={settlementReason}
                      onChange={(e) => setSettlementReason(e.target.value)}
                      placeholder="Settlement approval reason (required)"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                )}
              </div>

              {/* Back-Dated Order Date & Time (Allows Past Date/Time Entries) */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-amber-600" />
                      Order Date &amp; Time (Back-Date Allowed)
                    </div>
                    <div className="text-[10px] text-slate-500">
                      Record retroactive or past-dated food &amp; restaurant billing entries
                    </div>
                  </div>
                  {customOrderDate !== getIstTodayStr() && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                      Back-Dated
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Bill Date</label>
                    <input
                      type="date"
                      value={customOrderDate}
                      onChange={(e) => {
                        const v = e.target.value;
                        setCustomOrderDate(v);
                        if (v) operationalDateRef.current = v;
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Bill Time</label>
                    <input
                      type="time"
                      value={customOrderTime}
                      onChange={(e) => setCustomOrderTime(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
              </div>

              {/* GST Toggle + Optional Customer / A4 Invoice Details */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div data-testid="pos-gst-mode">
                  <div className="font-bold text-slate-800 mb-1.5">
                    F&amp;B GST ({configuredFnbGst}% = {taxSettings.fnbCgst}% CGST + {taxSettings.fnbSgst}% SGST)
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      ['none', 'Non-GST (0%)', 'Bill of Supply'],
                      ['extra', `Extra GST (+${configuredFnbGst}%)`, 'GST added on top'],
                      ['inclusive', `Including GST (${configuredFnbGst}%)`, 'Price already has GST'],
                    ] as const).map(([mode, label, hint]) => (
                      <button
                        key={mode}
                        type="button"
                        data-testid={`pos-gst-mode-${mode}`}
                        aria-pressed={gstMode === mode}
                        onClick={() => setGstMode(mode)}
                        className={`px-2 py-1.5 rounded-lg border text-left cursor-pointer ${
                          gstMode === mode
                            ? 'bg-amber-500 border-amber-500 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-amber-400'
                        }`}
                      >
                        <div className="text-[11px] font-extrabold leading-tight">{label}</div>
                        <div className={`text-[9.5px] ${gstMode === mode ? 'text-amber-50' : 'text-slate-400'}`}>{hint}</div>
                      </button>
                    ))}
                  </div>
                  {gstMode === 'inclusive' && (
                    <div className="mt-1.5 text-[10px] text-slate-600" data-testid="pos-gst-inclusive-note">
                      Taxable {formatCurrency(subtotal)} + GST {formatCurrency(taxAmount)} = Net {formatCurrency(grandTotal)}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-200/80 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                      Customer &amp; A4 Invoice Details (Optional — empty fields auto-hide)
                    </span>
                    {orderType === 'Room Service' && activeBooking && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[9.5px] font-bold">
                        Auto-fetched from Room {activeBooking.roomNumbers.join(', ')} Booking
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={customerNameInput}
                      onChange={(e) => setCustomerNameInput(e.target.value)}
                      placeholder="Customer / Guest Name (optional)"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                    />
                    <input
                      type="text"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder="Address (optional)"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                    />
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Company Name (optional)"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                    />
                    <input
                      type="text"
                      value={customerGstin}
                      onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
                      placeholder="GSTIN (optional)"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono uppercase"
                    />
                    <input
                      type="text"
                      value={tourNo}
                      onChange={(e) => setTourNo(e.target.value)}
                      placeholder="Tour No. (optional)"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                    />
                    <input
                      type="text"
                      value={nationality}
                      onChange={(e) => setNationality(e.target.value)}
                      placeholder="Nationality (optional)"
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Payment Mode & Hybrid Split */}
            <PosCheckoutPaymentSection />

              {/* Bill Summary Card */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="flex justify-between text-slate-600">
                  <span>Food Subtotal ({cart.reduce((s, c) => s + c.qty, 0)} qty)</span>
                  <span className="font-bold">{formatCurrency(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount / Adjustment</span>
                    <span className="font-bold">− {formatCurrency(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>{gstEnabled ? `Taxable Value (${configuredFnbGst}% GST)` : 'Taxable Value (No GST)'}</span>
                  <span className="font-bold">{formatCurrency(bill.taxable)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>{gstEnabled ? `CGST + SGST` : 'GST (0%)'}</span>
                  <span className="font-bold">{formatCurrency(taxAmount)}</span>
                </div>
                {advanceDepositCredit > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Advance Booking Deposit Deducted</span>
                    <span className="font-bold">− {formatCurrency(advanceDepositCredit)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1.5 border-t border-slate-200">
                  <span>Net Payable Now</span>
                  <span className="text-amber-600">{formatCurrency(netPayableAfterDeposit)}</span>
                </div>
              </div>
            </div>

            {/* Action Buttons: Print | KOT (when Kitchen=ON) | KOT + Invoice / Save & Print | Save */}
            <div
              className={`grid grid-cols-2 ${
                posCapabilities.kotEnabled ? 'sm:grid-cols-4' : 'sm:grid-cols-3'
              } gap-2 pt-2 border-t border-slate-200`}
            >
              <button
                type="button"
                onClick={() => handleFinalizeOrder('Print')}
                className="py-2.5 px-3 rounded-xl border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print Bill
              </button>
              {posCapabilities.kotEnabled && (
                <button
                  type="button"
                  onClick={() => handleFinalizeOrder('KOT')}
                  className="py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ChefHat className="w-3.5 h-3.5" /> KOT Only
                </button>
              )}
              <button
                type="button"
                onClick={() => handleFinalizeOrder('KOT + Invoice')}
                className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />{' '}
                {posCapabilities.kotEnabled ? 'KOT + Bill' : 'Save & Invoice'}
              </button>
              <button
                type="button"
                onClick={() => handleFinalizeOrder('Save')}
                className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                Save Order
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
