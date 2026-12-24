import React from 'react';
import { evaluateAndBuildInvoice, normalizeInvoiceConditions } from '@directstay/shared/billing/invoiceConditions';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { LogOut, FileCheck2, CheckCircle2, X } from 'lucide-react';
import { getHybridTotal } from '../../../billing/HybridSplitPaymentBox';
import type { ScreenModel } from '../types';
import CheckoutDamageCharges from '../forms/CheckoutDamageCharges';
import CheckoutBillSplit from '../forms/CheckoutBillSplit';
import CheckoutTotals from '../components/CheckoutTotals';
import CheckoutPayment from '../forms/CheckoutPayment';

export default function ConfirmCheckout({ model }: { model: ScreenModel }) {
  const {
    checkoutConfirmGuest, computeConfirmGuestFinancials, coDamageAmount, coSplitFoodBill,
    coRoomSettleMode, coRoomHybridRows, coRoomSettleAmt, coFoodSettleMode, coFoodHybridRows,
    coFoodSettleAmt, coHybridPay, coSplitTarget, coSplitTotal, coMarkPaid, coPayAmountTouched,
    coPayAmount, SPLIT_MODES, coSplit, coSplitOtherLabel, coPayMethod, coCustomPayLabel, hotelSettings,
    bookings, selectedHotelId, rooms, posOrders, waterBottles, invoices, coOv, coOvNum,
    setCheckoutConfirmGuest, coRoomInspected, setCoRoomInspected, coMinibarVerified, setCoMinibarVerified,
    coLinenVerified, setCoLinenVerified, handleConfirmFinalCheckOut,
  } = model;

  return (
    <>
      {checkoutConfirmGuest && (() => {
        const calc = computeConfirmGuestFinancials(checkoutConfirmGuest, Number(coDamageAmount) || 0, coOv, { atCheckout: true });
        const halfGstRate = (calc.gstRate / 2).toFixed(1).replace(/\.0$/, '');
        const halfGstAmt = calc.cgst;
        const isSplitFoodActive = coSplitFoodBill && calc.foodSum > 0;
        const splitRoomSettlingNow = isSplitFoodActive
          ? coRoomSettleMode === '__HYBRID__'
            ? getHybridTotal(coRoomHybridRows)
            : r2(Math.max(0, parseFloat(coRoomSettleAmt) || 0))
          : 0;
        const splitFoodSettlingNow = isSplitFoodActive
          ? coFoodSettleMode === '__HYBRID__'
            ? getHybridTotal(coFoodHybridRows)
            : r2(Math.max(0, parseFloat(coFoodSettleAmt) || 0))
          : 0;
        const activeCollectAmount = isSplitFoodActive
          ? r2(splitRoomSettlingNow + splitFoodSettlingNow)
          : coHybridPay
          ? coSplitTarget === 'checkout'
            ? coSplitTotal
            : 0
          : coMarkPaid && !coPayAmountTouched
          ? calc.balanceDue
          : coPayAmountTouched
          ? coPayAmount
          : 0;
        const effectiveAlreadyPaidPreview =
          !isSplitFoodActive && coHybridPay && coSplitTarget === 'advance' && coSplitTotal > 0 ? coSplitTotal : calc.alreadyPaid;
        const effectiveBalanceBeforeSettle = Math.max(0, r2(calc.grandTotal - effectiveAlreadyPaidPreview));
        const remainingDueAfterCollect = Math.max(0, r2(effectiveBalanceBeforeSettle - (Number(activeCollectAmount) || 0)));
        const isFullySettledChecked = effectiveBalanceBeforeSettle <= 0 || remainingDueAfterCollect <= 0;
        const liveCoModeLabel = isSplitFoodActive
          ? `Room ₹${splitRoomSettlingNow} (${coRoomSettleMode === '__HYBRID__' ? 'Hybrid' : coRoomSettleMode}) + Food ₹${splitFoodSettlingNow} (${coFoodSettleMode === '__HYBRID__' ? 'Hybrid' : coFoodSettleMode})`
          : coHybridPay
          ? SPLIT_MODES.filter(m => (Number(coSplit[m]) || 0) > 0)
              .map(m => `${m === 'Other' ? (coSplitOtherLabel.trim() || 'Other') : m} ₹${Number(coSplit[m])}`)
              .join(' + ') || 'Hybrid Split'
          : coPayMethod === 'Custom'
          ? coCustomPayLabel.trim() || 'Custom'
          : coPayMethod;
        const activeConditions = normalizeInvoiceConditions(hotelSettings?.invoiceConditions, {
          ...hotelSettings,
          isGstEnabled: hotelSettings?.isGstEnabled ?? true,
          defaultGstRate: calc.roomGstRate
        });
        const matchedBookingForEval =
          bookings.find(
            b =>
              b.id === checkoutConfirmGuest.id ||
              ((checkoutConfirmGuest as any).bookingId && b.id === (checkoutConfirmGuest as any).bookingId)
          ) || null;
        const liveEval = evaluateAndBuildInvoice({
          hotelId: checkoutConfirmGuest.hotelId || hotelSettings?.id || selectedHotelId,
          hotelSettings,
          booking: matchedBookingForEval
            ? { ...matchedBookingForEval, isCheckedIn: false, isCompleted: true, status: 'CheckedOut' as any }
            : null,
          checkin: {
            ...checkoutConfirmGuest,
            ...(calc.nightsOverride ? ({ billableNightsOverride: calc.nightsOverride } as any) : {}),
            checkedOutDateTime: new Date().toISOString()
          },
          rooms,
          posOrders,
          waterBottles,
          existingInvoices: invoices,
          conditions: activeConditions,
          isManualAction: false,
          isCheckoutTrigger: true,
          allowUpdateExistingFinalOnCheckout: true,
          overrideDiscount: calc.discountVal,
          overrideGstRate: calc.roomGstRate,
          ...('paid' in coOv || (coHybridPay && coSplitTarget === 'advance' && coSplitTotal > 0)
            ? { overrideAdvancePaid: effectiveAlreadyPaidPreview + (Number(activeCollectAmount) || 0) }
            : { additionalSettlementNow: Number(activeCollectAmount) || 0 }),
          ...(coOvNum(coOv, 'room') !== undefined ? { overrideRoomCharges: calc.roomCharges } : {}),
          ...(coOvNum(coOv, 'extraBed') !== undefined ? { overrideExtraBedCharges: calc.extraBedTotal } : {}),
          ...(coOvNum(coOv, 'extraPerson') !== undefined ? { overrideExtraPersonCharges: calc.extraPersonTotal } : {}),
          ...(coOvNum(coOv, 'food') !== undefined ? { overrideFoodCharges: calc.foodSum } : {}),
          ...(coOvNum(coOv, 'water') !== undefined ? { overrideWaterOrLaundryCharges: calc.laundrySum } : {}),
          overridePaymentMethod: liveCoModeLabel as any,
          invoiceType: 'Tax Invoice'
        });

        return (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto no-print">
            <div className="bg-white rounded-2xl max-w-2xl w-full border-2 border-[color:var(--ds-accent,#C49A3A)] shadow-2xl overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-200">
              {/* Header (Clean Light Luxury Surface — crisp dark text & close button) */}
              <div className="bg-[#FFF9EB] text-[color:var(--ds-primary,#17120F)] p-5 flex justify-between items-center border-b-2 border-[#E6D9B3] gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-[#D92D4B]/15 border border-[#D92D4B]/35 rounded-xl text-[#D92D4B]">
                    <LogOut className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-serif font-bold text-[color:var(--ds-primary,#17120F)]">
                      Check-Out Confirmation & Room Damage / Fine Inspection
                    </h3>
                    <p className="text-[11px] font-mono font-bold text-[color:var(--ds-accent-dark,#8B691E)] mt-0.5">
                      Room {checkoutConfirmGuest.roomNumber} • {checkoutConfirmGuest.guestName} ({checkoutConfirmGuest.mobile})
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCheckoutConfirmGuest(null)}
                    className="text-[#263449] hover:text-[color:var(--ds-primary,#17120F)] hover:bg-amber-100/80 p-1.5 rounded-lg cursor-pointer transition-colors"
                    title="Close"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
                {/* 8-Condition Invoice Verification Strip on Check-Out */}
                <div className="bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)]/60 rounded-xl p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <FileCheck2 className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" />
                      <span className="font-serif font-bold text-[#263449] text-xs">
                        Invoice Conditions (8 Rules Verified on Check-Out)
                      </span>
                    </div>
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 border border-emerald-300 rounded font-mono text-[10px] font-bold">
                      {calc.gstAmount <= 0
                        ? 'No GST (0%)'
                        : calc.roomGstRate <= 0
                        ? `Services/Food GST (${calc.gstRate}% • Room 0%)`
                        : `CGST ${halfGstRate}% + SGST ${halfGstRate}% = ${calc.roomGstRate}% (${coOv.gst !== undefined ? 'Custom' : 'Auto from Settings'})`}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                    {liveEval.conditionResults
                      .slice()
                      .sort((a, b) => a.conditionNumber - b.conditionNumber)
                      .map(cond => (
                        <div
                          key={cond.conditionNumber}
                          className={`px-2 py-1 rounded border text-[10px] font-mono flex items-center gap-1 ${
                            cond.passed
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-bold'
                              : 'bg-rose-50 border-rose-200 text-rose-800 font-bold'
                          }`}
                          title={cond.reason}
                        >
                          <span>{cond.passed ? '✓' : '✕'}</span>
                          <span className="truncate">
                            #{cond.conditionNumber} {cond.conditionName.replace(/ Condition$/i, '')}
                          </span>
                        </div>
                      ))}
                  </div>
                </div>

                {/* 1. Room Inspection Checklist */}
                <div className="bg-[#FAFBFD] border border-slate-200 rounded-xl p-3.5 space-y-2">
                  <span className="font-mono text-[10px] uppercase font-bold text-[#263449] block">
                    1. Pre-Departure Room Inspection Checklist
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label className="flex items-center gap-2 p-2 bg-white border border-slate-200 rounded-lg cursor-pointer font-semibold text-[#263449]">
                      <input
                        type="checkbox"
                        checked={coRoomInspected}
                        onChange={e => setCoRoomInspected(e.target.checked)}
                        className="w-4 h-4 accent-[#15805D]"
                      />
                      <span>Room Inspected</span>
                    </label>
                    <label className="flex items-center gap-2 p-2 bg-white border border-slate-200 rounded-lg cursor-pointer font-semibold text-[#263449]">
                      <input
                        type="checkbox"
                        checked={coMinibarVerified}
                        onChange={e => setCoMinibarVerified(e.target.checked)}
                        className="w-4 h-4 accent-[#15805D]"
                      />
                      <span>Keys & Water Checked</span>
                    </label>
                    <label className="flex items-center gap-2 p-2 bg-white border border-slate-200 rounded-lg cursor-pointer font-semibold text-[#263449]">
                      <input
                        type="checkbox"
                        checked={coLinenVerified}
                        onChange={e => setCoLinenVerified(e.target.checked)}
                        className="w-4 h-4 accent-[#15805D]"
                      />
                      <span>Linen & Appliances OK</span>
                    </label>
                  </div>
                </div>

                {/* 2. Room Damage / Tod-Phod Fine Box */}
        <CheckoutDamageCharges model={model} />

                {/* Bill Adjustments: same editable fields as "Edit Invoice" */}
        <CheckoutBillSplit model={model} calc={calc} liveEval={liveEval} matchedBookingForEval={matchedBookingForEval} effectiveAlreadyPaidPreview={effectiveAlreadyPaidPreview} effectiveBalanceBeforeSettle={effectiveBalanceBeforeSettle} splitRoomSettlingNow={splitRoomSettlingNow} splitFoodSettlingNow={splitFoodSettlingNow} activeCollectAmount={activeCollectAmount} remainingDueAfterCollect={remainingDueAfterCollect} />
                {/* 3. Live Final Bill & GST Summary (Clean High-Contrast Light Luxury Card — Zero Invisible White Text) */}
        <CheckoutTotals model={model} calc={calc} halfGstRate={halfGstRate} halfGstAmt={halfGstAmt} effectiveAlreadyPaidPreview={effectiveAlreadyPaidPreview} effectiveBalanceBeforeSettle={effectiveBalanceBeforeSettle} activeCollectAmount={activeCollectAmount} liveCoModeLabel={liveCoModeLabel} remainingDueAfterCollect={remainingDueAfterCollect} />

        <CheckoutPayment model={model} isSplitFoodActive={isSplitFoodActive} isFullySettledChecked={isFullySettledChecked} calc={calc} effectiveBalanceBeforeSettle={effectiveBalanceBeforeSettle} activeCollectAmount={activeCollectAmount} liveCoModeLabel={liveCoModeLabel} />
              </div>

              {/* Footer */}
              <div className="bg-[#FAFBFD] px-5 py-4 border-t border-slate-200 flex flex-wrap justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setCheckoutConfirmGuest(null)}
                  className="px-4 py-2.5 bg-white hover:bg-slate-100 text-[#263449] border border-slate-300 rounded-xl font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmFinalCheckOut}
                  className="px-5 py-2.5 bg-[#15805D] hover:bg-[#11694B] text-white rounded-xl font-serif font-bold text-xs shadow-md flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" /> Confirm Check-Out & Generate Final Invoice
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
}
