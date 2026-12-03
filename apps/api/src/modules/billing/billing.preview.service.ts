import {
  BillCharge,
  BillPayment,
  calculateBill,
  r2,
  BillResult,
  BillSettings,
  sourceKeyFromId,
} from '@directstay/shared/billing/billCalculator';
import { collectStayCharges } from '@directstay/shared/billing/folioCollector';
import {
  reconcileScopedStayInvoice,
  resolveConsistentInvoiceTotals,
  InvoiceScopeType,
} from '@directstay/shared/billing/stayBilling';
import { getSettledFoodInvoiceSummaryForStay } from '@directstay/shared/billing/undoCheckoutLifecycle';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { getStateRevision } from '../../db/statePersistence';
import {
  AnyRec,
  BillingPreviewMode,
  isActiveNonSupersededInvoice,
  n,
  resolveAuthoritativeBillSettings,
  resolveGstModeAndRates,
  resolveHotelRecord,
  solveNegotiatedTargetDiscount,
} from './billing.helpers';
import { computeAuthoritativeBookingPricing } from './billing.booking.service';
import { computeAuthoritativePosBill } from './billing.pos.service';

/**
 * Authoritative unified billing preview for Booking Quote, Check-In, Checkout,
 * Post-Checkout Revise, Split/Combined Reissue, and POS Orders.
 */
export function computeAuthoritativePreview(params: {
  stateData: AnyRec;
  hotelId: string;
  payload: AnyRec;
}) {
  const mode: BillingPreviewMode = params.payload?.mode || 'checkout';
  const p = params.payload || {};
  const stateRevision = getStateRevision(params.stateData);

  if (mode === 'pos') {
    const pos = computeAuthoritativePosBill({
      stateData: params.stateData,
      hotelId: params.hotelId,
      payload: p,
      allowManualPriceOverride: p.allowManualPriceOverride !== false,
    });
    return {
      mode,
      stateRevision,
      gstMode: pos.gstEnabled ? 'gst_extra' : 'non_gst',
      isWithoutGst: !pos.gstEnabled,
      isNc: false,
      validForIssue: pos.bill.grandTotal >= 0 && pos.lineDetails.length > 0,
      validationError: pos.lineDetails.length === 0 ? 'Add at least one POS item to calculate bill.' : undefined,
      resolvedSettings: pos.resolvedSettings,
      bill: pos.bill,
      pos,
      taxBreakdown: {
        taxableAmount: pos.bill.taxableAmount,
        cgst: pos.bill.cgst,
        sgst: pos.bill.sgst,
        totalTax: pos.bill.totalTax,
        grandTotal: pos.bill.grandTotal,
        taxRows: pos.bill.taxRows,
      },
      warnings: [] as string[],
    };
  }

  if (mode === 'booking_quote') {
    const quote = computeAuthoritativeBookingPricing({
      stateData: params.stateData,
      hotelId: params.hotelId,
      payload: p,
      allowExplicitZeroOrOverride: p.allowExplicitZeroOrOverride !== false,
    });
    return {
      mode,
      stateRevision,
      gstMode: quote.gstMode,
      isWithoutGst: quote.isWithoutGst,
      isNc: quote.isNc,
      validForIssue: true,
      resolvedSettings: quote.resolvedSettings,
      bill: quote.bill,
      folio: {
        nights: quote.nights,
        baseRoomTariff: quote.baseRoomTariff,
        extraBedTotal: quote.extraBedTotal,
        extraPersonTotal: quote.extraPersonTotal,
        charges: quote.charges,
        payments: quote.payments,
      },
      taxBreakdown: {
        taxableAmount: quote.bill.taxableAmount,
        cgst: quote.bill.cgst,
        sgst: quote.bill.sgst,
        totalTax: quote.bill.totalTax,
        grandTotal: quote.bill.grandTotal,
        taxRows: quote.bill.taxRows,
      },
      warnings: [] as string[],
    };
  }

  // Stay-based modes: checkin, checkout, checkout_revise, split_reissue, folio
  const hotel = resolveHotelRecord(params.stateData, params.hotelId);
  const hotelBookings: AnyRec[] = (Array.isArray(params.stateData?.bookings) ? params.stateData.bookings : []).filter(
    (b) => b && String(b.hotelId || 'hotel-1') === String(params.hotelId)
  );
  const hotelCheckins: AnyRec[] = (Array.isArray(params.stateData?.checkins) ? params.stateData.checkins : []).filter(
    (c) => c && String(c.hotelId || 'hotel-1') === String(params.hotelId)
  );
  const hotelInvoices: AnyRec[] = (Array.isArray(params.stateData?.invoices) ? params.stateData.invoices : []).filter(
    (i) => i && String(i.hotelId || 'hotel-1') === String(params.hotelId)
  );
  const hotelRooms: AnyRec[] = (Array.isArray(params.stateData?.rooms) ? params.stateData.rooms : []).filter(
    (r) => r && String(r.hotelId || 'hotel-1') === String(params.hotelId)
  );
  const hotelPosOrders: AnyRec[] = (Array.isArray(params.stateData?.posOrders) ? params.stateData.posOrders : []).filter(
    (o) => o && String(o.hotelId || 'hotel-1') === String(params.hotelId)
  );
  const hotelWaterBottles: AnyRec[] = (Array.isArray(params.stateData?.waterBottles) ? params.stateData.waterBottles : []).filter(
    (w) => w && String(w.hotelId || 'hotel-1') === String(params.hotelId)
  );
  const hotelLaundryOrders: AnyRec[] = (Array.isArray(params.stateData?.laundryOrders) ? params.stateData.laundryOrders : []).filter(
    (l) => l && String(l.hotelId || 'hotel-1') === String(params.hotelId)
  );

  const dbBooking =
    (p.bookingId ? hotelBookings.find((b) => String(b.id) === String(p.bookingId)) : null) ||
    (p.checkinId ? hotelBookings.find((b) => String(b.id) === String(p.checkinId)) : null) ||
    null;
  const dbCheckin =
    (p.checkinId ? hotelCheckins.find((c) => String(c.id) === String(p.checkinId)) : null) ||
    (p.bookingId
      ? hotelCheckins.find((c) => String(c.id) === String(p.bookingId) || String(c.bookingId || '') === String(p.bookingId))
      : null) ||
    null;

  const stayKeySet = new Set<string>(
    [dbBooking?.id, dbCheckin?.id, dbCheckin?.bookingId, p.bookingId, p.checkinId].filter(Boolean).map(String)
  );

  const activeStayInvoices = hotelInvoices.filter(
    (inv) =>
      isActiveNonSupersededInvoice(inv) &&
      (stayKeySet.has(String(inv.bookingId || '')) || stayKeySet.has(String(inv.checkInId || '')))
  );
  const existingPrimaryInv =
    (p.invoiceId ? hotelInvoices.find((i) => String(i.id) === String(p.invoiceId)) : null) ||
    activeStayInvoices.find((i) => !i.isSeparateInvoice) ||
    null;

  const isNc = Boolean(p.isNc ?? dbCheckin?.isNc ?? dbBooking?.isNc);
  const mergedBooking: AnyRec | null = dbBooking || p.booking ? { ...(dbBooking || {}), ...(p.booking || {}) } : null;
  const mergedCheckin: AnyRec | null = dbCheckin || p.checkin ? { ...(dbCheckin || {}), ...(p.checkin || {}) } : null;

  if (mergedCheckin && p.checkInDate) mergedCheckin.checkInDate = String(p.checkInDate).slice(0, 10);
  if (mergedCheckin && p.checkOutDate) mergedCheckin.checkOutDate = String(p.checkOutDate).slice(0, 10);
  if (mergedBooking && p.checkInDate) mergedBooking.checkInDate = String(p.checkInDate).slice(0, 10);
  if (mergedBooking && p.checkOutDate) mergedBooking.checkOutDate = String(p.checkOutDate).slice(0, 10);

  if (mergedCheckin && p.roomRate !== undefined) mergedCheckin.roomRate = Math.max(0, r2(p.roomRate));
  if (mergedCheckin && p.extraCharges) mergedCheckin.extraCharges = p.extraCharges;
  if (mergedCheckin && p.payments) mergedCheckin.payments = p.payments;
  if (mergedBooking && p.payments && !p.checkin?.payments) mergedBooking.payments = p.payments;
  if (isNc) {
    if (mergedBooking) {
      mergedBooking.isNc = true;
      mergedBooking.bookingAmount = 0;
      mergedBooking.roomSubtotal = 0;
    }
    if (mergedCheckin) {
      mergedCheckin.isNc = true;
      mergedCheckin.roomRate = 0;
    }
  }

  const baseSettings = resolveAuthoritativeBillSettings(hotel, params.stateData, params.hotelId);
  const allowUnlockedRateChange = mode === 'checkout_revise' || mode === 'split_reissue' || Boolean(p.allowGstModeChange);
  const gstInfo = resolveGstModeAndRates({
    gstMode: p.gstMode,
    gstEnabled: p.gstEnabledOverride,
    roomGstRate: p.overrideGstRate ?? p.gstRate,
    foodGstRate: p.overrideFoodGstRate ?? p.foodGstRate,
    hotelSettings: baseSettings,
    existingInvoice: existingPrimaryInv,
    isNc,
    allowUnlockedRateChange,
  });

  const effectiveSettings: BillSettings = {
    ...baseSettings,
    roomGstRate: gstInfo.resolvedRoomGstRate,
    foodGstRate: gstInfo.resolvedFoodGstRate,
    roomRateIncludesGst: gstInfo.roomRateIncludesGst,
  };

  // Preserve already-settled separate Food Bills (-F) so checkout doesn't double-bill them
  const primaryId = String(mergedBooking?.id || mergedCheckin?.id || p.bookingId || p.checkinId || '');
  const settledFood = primaryId
    ? getSettledFoodInvoiceSummaryForStay(hotelInvoices, [primaryId, ...Array.from(stayKeySet)])
    : { hasSettledFoodInvoice: false, billedPosOrderNumbers: [] as string[], settledFoodPaymentIds: [] as string[] };

  const rawDiscVal = p.discountOverride !== undefined ? n(p.discountOverride) : p.discount !== undefined ? n(p.discount) : undefined;
  const collected = collectStayCharges({
    booking: mergedBooking,
    checkin: mergedCheckin,
    posOrders: hotelPosOrders,
    waterBottles: hotelWaterBottles,
    laundryOrders: hotelLaundryOrders,
    rooms: hotelRooms,
    settings: effectiveSettings,
    additionalCharges: Array.isArray(p.additionalCharges) ? p.additionalCharges : undefined,
    additionalPayments: Array.isArray(p.additionalPayments) ? p.additionalPayments : undefined,
    discountOverride: rawDiscVal,
    gstEnabledOverride: gstInfo.gstEnabled,
    excludeFoodOrderNumbers: p.excludeFoodOrderNumbers ?? (settledFood.hasSettledFoodInvoice ? settledFood.billedPosOrderNumbers : undefined),
    excludeAllPriorFood: Boolean(p.excludeAllPriorFood),
    excludePaymentIds: p.excludePaymentIds ?? settledFood.settledFoodPaymentIds,
    excludeFoodSettlementPayments: p.excludeFoodSettlementPayments ?? settledFood.hasSettledFoodInvoice,
  });

  // Apply explicit category overrides (like FrontDeskView manual checkout bucket overrides) if present
  let finalCharges = collected.charges;
  const hasCategoryOverrides =
    p.overrideRoomCharges !== undefined ||
    p.overrideExtraBedCharges !== undefined ||
    p.overrideExtraPersonCharges !== undefined ||
    p.overrideFoodCharges !== undefined ||
    p.overrideWaterOrLaundryCharges !== undefined;

  if (hasCategoryOverrides) {
    finalCharges = collected.charges.map((ch) => {
      if (ch.kind === 'room' && p.overrideRoomCharges !== undefined) {
        return { ...ch, amount: Math.max(0, r2(p.overrideRoomCharges)) };
      }
      return ch;
    });
    const replaceKind = (kind: BillCharge['kind'], val: unknown, desc: string) => {
      if (val === undefined) return;
      finalCharges = finalCharges.filter((c) => c.kind !== kind);
      const amt = Math.max(0, r2(val));
      if (amt > 0) {
        finalCharges.push({
          id: `ov-${kind}`,
          kind,
          description: desc,
          amount: amt,
          sourceKey: `ov:${kind}`,
        });
      }
    };
    replaceKind('extra_bed', p.overrideExtraBedCharges, 'Extra Bed Charges');
    replaceKind('extra_person', p.overrideExtraPersonCharges, 'Extra Person Charges');
    replaceKind('food', p.overrideFoodCharges, 'Food & Restaurant Charges');
    if (p.overrideWaterOrLaundryCharges !== undefined) {
      finalCharges = finalCharges.filter((c) => c.kind !== 'water' && c.kind !== 'laundry');
      const wl = Math.max(0, r2(p.overrideWaterOrLaundryCharges));
      if (wl > 0) {
        finalCharges.push({
          id: 'ov-water-laundry',
          kind: 'other',
          description: 'Water & Laundry Charges',
          amount: wl,
          sourceKey: 'ov:water_laundry',
        });
      }
    }
  }

  // Handle scoped stay invoices ('Only Booking' / 'Only Room', 'Only Other Services', 'Booking + Other Services') cleanly
  const rawScope = String(p.scope || '').trim();
  const normalizedScope: InvoiceScopeType | undefined =
    rawScope === 'Only Room' || rawScope === 'Only Booking'
      ? 'Only Booking'
      : rawScope === 'Only Other Services'
      ? 'Only Other Services'
      : rawScope === 'Booking + Other Services' || rawScope === 'Combined' || rawScope === 'Entire Stay'
      ? 'Booking + Other Services'
      : undefined;
  const warnings: string[] = [];
  let validForIssue = true;
  let validationError: string | undefined;

  let resultBill: BillResult;
  if (normalizedScope && (normalizedScope === 'Only Booking' || normalizedScope === 'Only Other Services')) {
    const scoped = reconcileScopedStayInvoice({
      folio: { ...collected, charges: finalCharges },
      scope: normalizedScope,
      withGst: gstInfo.gstEnabled,
      settings: effectiveSettings,
      existingInvoicesForStay: hotelInvoices.filter(
        (inv) => inv && (stayKeySet.has(String(inv.bookingId || '')) || stayKeySet.has(String(inv.checkInId || '')))
      ),
      confirmedRefundAmount: p.confirmedRefundAmount !== undefined ? n(p.confirmedRefundAmount) : undefined,
      forceNoGstOverride: gstInfo.gstEnabled ? false : true,
      retainedInvoicesAlreadyExcludedFromPayments:
        p.excludeFoodSettlementPayments ?? settledFood.hasSettledFoodInvoice,
    });
    if (scoped.scopedCharges.length === 0 || (!isNc && scoped.bill.subtotal <= 0)) {
      validForIssue = false;
      validationError =
        normalizedScope === 'Only Other Services'
          ? 'No chargeable food, POS, laundry, water, or other service items found for this scope.'
          : 'No chargeable room tariff items found for this scope.';
    }
    resultBill = scoped.bill;
  } else {
    const preDisc = calculateBill({
      charges: finalCharges,
      payments: collected.payments,
      discount: 0,
      gstEnabled: gstInfo.gstEnabled,
      settings: effectiveSettings,
    });
    const baseDiscount =
      p.discountType === 'percent' || p.discountType === 'percentage'
        ? r2((preDisc.subtotal * Math.min(100, Math.max(0, n(p.discountValue)))) / 100)
        : collected.discount;
    const solved = solveNegotiatedTargetDiscount({
      charges: finalCharges,
      payments: collected.payments,
      gstEnabled: gstInfo.gstEnabled,
      settings: effectiveSettings,
      baseDiscount,
      targetGrandTotal: p.negotiatedTargetGrandTotal,
    });
    resultBill = solved.bill;
  }

  if (existingPrimaryInv && (existingPrimaryInv.isFinalInvoice || existingPrimaryInv.invoiceStatus === 'Finalized')) {
    const prevWasNoGst = existingPrimaryInv.isWithoutGst === true || n(existingPrimaryInv.gstRate) <= 0;
    if (prevWasNoGst !== !gstInfo.gstEnabled && mode !== 'checkout_revise' && mode !== 'split_reissue') {
      warnings.push('Finalized invoice GST/Non-GST mode is locked unless reissuing.');
    }
  }

  return {
    mode,
    stateRevision,
    gstMode: gstInfo.gstMode,
    isWithoutGst: !gstInfo.gstEnabled,
    isNc,
    validForIssue,
    validationError,
    resolvedSettings: effectiveSettings,
    bill: resultBill,
    folio: {
      nights: collected.nights,
      checkInDate: collected.checkInDate,
      checkOutDate: collected.checkOutDate,
      roomNumbers: collected.roomNumbers,
      charges: finalCharges,
      payments: collected.payments,
      discount: resultBill.discount,
      gstEnabled: gstInfo.gstEnabled,
    },
    taxBreakdown: {
      taxableAmount: resultBill.taxableAmount,
      cgst: resultBill.cgst,
      sgst: resultBill.sgst,
      totalTax: resultBill.totalTax,
      grandTotal: resultBill.grandTotal,
      taxRows: resultBill.taxRows,
    },
    warnings,
  };
}
