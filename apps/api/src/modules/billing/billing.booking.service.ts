import {
  BillCharge,
  BillPayment,
  BillSettings,
  calculateBill,
  r2,
  sourceKeyFromId,
} from '@directstay/shared/billing/billCalculator';
import { kindFromLabel, stayNights } from '@directstay/shared/billing/folioCollector';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { calculateEarlyCheckIn } from '@directstay/shared/dates/stayTimeUtils';
import {
  AnyRec,
  n,
  resolveAuthoritativeBillSettings,
  resolveGstModeAndRates,
  resolveHotelRecord,
  solveNegotiatedTargetDiscount,
} from './billing.helpers';

/** Authoritative booking/walk-in quote computation using DB room catalog & hotel settings (zero extra-pax double pack). */
export function computeAuthoritativeBookingPricing(params: {
  stateData: AnyRec;
  hotelId: string;
  payload: AnyRec;
  allowExplicitZeroOrOverride?: boolean;
}) {
  const hotel = resolveHotelRecord(params.stateData, params.hotelId);
  const hotelRooms: AnyRec[] = (Array.isArray(params.stateData?.rooms) ? params.stateData.rooms : []).filter(
    (r) => r && String(r.hotelId || 'hotel-1') === String(params.hotelId)
  );
  const serviceCatalog: AnyRec[] = (Array.isArray(params.stateData?.waterBottles) ? params.stateData.waterBottles : []).filter(
    (w) => w && w.recordType === 'service_catalog' && String(w.hotelId || 'hotel-1') === String(params.hotelId)
  );

  const p = params.payload || {};
  const isNc = Boolean(params.allowExplicitZeroOrOverride && p.isNc === true);
  const checkInDate = String(p.checkInDate || getTodayIst()).slice(0, 10);
  const checkOutDate = String(p.checkOutDate || checkInDate).slice(0, 10);
  const nights = stayNights(checkInDate, checkOutDate, p.nights, String(p.arrivalTime || p.checkInTime || ''));

  const baseSettings = resolveAuthoritativeBillSettings(hotel, params.stateData, params.hotelId);
  const gstInfo = resolveGstModeAndRates({
    gstMode: p.gstMode,
    gstEnabled: p.gstEnabled !== undefined ? Boolean(p.gstEnabled) : p.isWithoutGst === true ? false : undefined,
    roomGstRate: p.gstRate !== undefined ? n(p.gstRate) : undefined,
    hotelSettings: baseSettings,
    isNc,
    allowUnlockedRateChange: true,
  });
  const effectiveSettings: BillSettings = {
    ...baseSettings,
    roomGstRate: gstInfo.resolvedRoomGstRate,
    foodGstRate: gstInfo.resolvedFoodGstRate,
    roomRateIncludesGst: gstInfo.roomRateIncludesGst,
  };

  const charges: BillCharge[] = [];
  let baseRoomTariff = 0;
  let extraBedTotal = 0;
  let extraPersonTotal = 0;
  let earlyCheckInFee = 0;

  if (!isNc) {
    const bookedRoomsInput: AnyRec[] = Array.isArray(p.bookedRooms) ? p.bookedRooms : [];
    const reqsInput: AnyRec[] = Array.isArray(p.requirements) ? p.requirements : [];

    if (bookedRoomsInput.length > 0) {
      bookedRoomsInput.forEach((br, idx) => {
        const rn = String(br.roomNumber || p.roomNumber || '');
        const catalogRoom = hotelRooms.find((r) => String(r.number) === rn);
        const catalogRate = n(catalogRoom?.rate);
        const hasBrRate = br.rate !== undefined && br.rate !== null && br.rate !== '';
        const rate =
          params.allowExplicitZeroOrOverride && hasBrRate
            ? Math.max(0, r2(br.rate))
            : catalogRate > 0
            ? catalogRate
            : Math.max(0, r2(br.rate));
        const rmAmt = r2(rate * nights);
        baseRoomTariff = r2(baseRoomTariff + rmAmt);
        charges.push({
          id: `room-${rn || idx}`,
          kind: 'room',
          description: 'Room Charges',
          amount: rmAmt,
          rate,
          nights,
          roomNumber: rn,
          sourceKey: `room:${rn || idx}`,
        });
        if (br.hasExtraBed) {
          const cnt = Math.max(1, Math.floor(n(br.extraBedCount, 1)));
          const ebRate = Math.max(0, r2(br.extraBedRate ?? p.extraBedRate ?? hotel?.defaultExtraBedRate ?? 0));
          const ebNights = Math.max(1, Math.floor(n(br.extraBedNights, nights)));
          const ebAmt = r2(cnt * ebRate * ebNights);
          extraBedTotal = r2(extraBedTotal + ebAmt);
          if (ebAmt > 0) {
            charges.push({
              id: `xbed-${rn || idx}`,
              kind: 'extra_bed',
              description: `Extra Bed / Mattress (${cnt} × ₹${ebRate} × ${ebNights}N)`,
              amount: ebAmt,
              quantity: cnt,
              rate: ebRate,
              nights: ebNights,
              roomNumber: rn,
              sourceKey: `xbed:${rn || idx}`,
            });
          }
        }
      });
    } else if (reqsInput.length > 0) {
      reqsInput.forEach((req, idx) => {
        const assigned = Array.isArray(req.assignedRooms) && req.assignedRooms.length ? req.assignedRooms : [String(p.roomNumber || '')];
        const qty = Math.max(1, assigned.length || Math.floor(n(req.qty, 1)));
        const firstCatalog = hotelRooms.find((r) => String(r.number) === String(assigned[0] || '') || String(r.category) === String(req.category || ''));
        const rate = params.allowExplicitZeroOrOverride && req.unitPrice !== undefined && req.unitPrice !== ''
          ? Math.max(0, r2(req.unitPrice))
          : n(firstCatalog?.rate) || Math.max(0, r2(req.unitPrice));
        for (let i = 0; i < qty; i++) {
          const rn = String(assigned[i] || p.roomNumber || '');
          const rmAmt = r2(rate * nights);
          baseRoomTariff = r2(baseRoomTariff + rmAmt);
          charges.push({
            id: `room-${rn || `${idx}-${i}`}`,
            kind: 'room',
            description: 'Room Charges',
            amount: rmAmt,
            rate,
            nights,
            roomNumber: rn,
            sourceKey: `room:${rn || `${idx}-${i}`}`,
          });
        }
      });
    } else {
      const rn = String(p.roomNumber || (Array.isArray(p.roomNumbers) ? p.roomNumbers[0] : '') || '');
      const catalogRoom = hotelRooms.find((r) => String(r.number) === rn);
      const catalogRate = n(catalogRoom?.rate);
      const rate =
        params.allowExplicitZeroOrOverride && p.roomRate !== undefined && p.roomRate !== null && p.roomRate !== ''
          ? Math.max(0, r2(p.roomRate))
          : catalogRate > 0
          ? catalogRate
          : Math.max(0, r2(p.roomRate));
      baseRoomTariff = r2(rate * nights);
      charges.push({
        id: `room-${rn || 'primary'}`,
        kind: 'room',
        description: 'Room Charges',
        amount: baseRoomTariff,
        rate,
        nights,
        roomNumber: rn,
        sourceKey: `room:${rn || 'primary'}`,
      });
    }

    if (p.hasExtraBed && extraBedTotal <= 0) {
      const cnt = Math.max(1, Math.floor(n(p.extraBedCount, 1)));
      const ebRate = Math.max(0, r2(p.extraBedRate));
      const ebNights = Math.max(1, Math.floor(n(p.extraBedNights, nights)));
      extraBedTotal = r2(cnt * ebRate * ebNights);
      if (extraBedTotal > 0) {
        charges.push({
          id: 'xbed-booking',
          kind: 'extra_bed',
          description: `Extra Bed / Mattress (${cnt} × ₹${ebRate} × ${ebNights}N)`,
          amount: extraBedTotal,
          quantity: cnt,
          rate: ebRate,
          nights: ebNights,
          roomNumber: String(p.roomNumber || ''),
          sourceKey: 'xbed:booking',
        });
      }
    }

    const explicitEpApplied = n(p.extraPersonChargeApplied);
    const epCnt = p.hasExtraPerson ? Math.max(1, Math.floor(n(p.extraPersonCount, 1))) : Math.max(0, Math.floor(n(p.extraPersonCount, 0)));
    const epRate = Math.max(0, r2(p.extraPersonRate));
    const epNights = Math.max(1, Math.floor(n(p.extraPersonNights, nights)));
    extraPersonTotal =
      explicitEpApplied > 0 && p.hasExtraPerson !== false
        ? r2(explicitEpApplied)
        : p.hasExtraPerson && epRate > 0
        ? r2(epCnt * epRate * epNights)
        : 0;
    if (extraPersonTotal > 0) {
      charges.push({
        id: 'xpax-booking',
        kind: 'extra_person',
        description: epRate > 0 ? `Extra Person (${epCnt || 1} × ₹${epRate} × ${epNights}N)` : 'Extra Person Charges',
        amount: extraPersonTotal,
        quantity: epCnt || 1,
        rate: epRate || undefined,
        nights: epNights,
        roomNumber: String(p.roomNumber || ''),
        sourceKey: 'xpax:booking',
      });
    }

    // An amount sent by the desk wins, 0 included (staff waived it). Only when none is sent is the fee
    // worked out from the arrival time and the hotel's early check-in policy.
    const hasExplicitEarly =
      p.earlyCheckInCharge !== undefined && p.earlyCheckInCharge !== null && p.earlyCheckInCharge !== '';
    const earlyFee = hasExplicitEarly
      ? Math.max(0, r2(p.earlyCheckInCharge))
      : p.checkInTime && hotel?.earlyCheckInEnabled
      ? Math.max(0, r2(calculateEarlyCheckIn(String(p.checkInTime), hotel as any).chargeAmount))
      : 0;
    earlyCheckInFee = earlyFee;
    if (earlyFee > 0) {
      charges.push({
        id: 'early-booking',
        kind: 'early_checkin',
        description: 'Early Check-In Charges',
        amount: earlyFee,
        roomNumber: String(p.roomNumber || ''),
        sourceKey: 'early:booking',
      });
    }

    const lateFee = Math.max(0, r2(p.lateCheckOutCharge));
    if (lateFee > 0) {
      charges.push({
        id: 'late-booking',
        kind: 'late_checkout',
        description: 'Late Check-Out Charges',
        amount: lateFee,
        roomNumber: String(p.roomNumber || ''),
        sourceKey: 'late:booking',
      });
    }

    const extraLines: AnyRec[] = Array.isArray(p.extraCharges) ? p.extraCharges : [];
    extraLines.forEach((ec, i) => {
      if (!ec) return;
      const matchedCatalog = ec.serviceId
        ? serviceCatalog.find((s) => String(s.id) === String(ec.serviceId))
        : null;
      const amt = matchedCatalog
        ? Math.max(0, r2(matchedCatalog.configuredAmount ?? matchedCatalog.amount)) * Math.max(1, n(ec.quantity, 1))
        : Math.max(0, r2(ec.amount));
      if (amt <= 0) return;
      const kind = kindFromLabel(ec.category, ec.sourceType, ec.serviceType, ec.description);
      charges.push({
        id: String(ec.id || `extra-${i}`),
        kind,
        description: String(matchedCatalog?.serviceName || ec.description || ec.category || 'Service'),
        amount: r2(amt),
        date: String(ec.date || '').slice(0, 10),
        roomNumber: String(ec.roomNumber || p.roomNumber || ''),
        sourceKey: sourceKeyFromId(ec.id, ec.sourceType, ec.sourceId),
        gstExempt: Boolean(ec.isWithoutGst || ec.gstExempt),
      });
    });
  }

  const payments: BillPayment[] = (Array.isArray(p.payments) ? p.payments : [])
    .filter((pay) => pay && n(pay.amount) !== 0)
    .map((pay, i) => ({
      id: String(pay.id || `pay-${i}`),
      amount: r2(pay.amount),
      method: String(pay.paymentMethod || pay.method || 'Cash'),
      date: String(pay.date || pay.dateTime || checkInDate).slice(0, 10),
      reference: pay.referenceNo || pay.transactionId || pay.reference,
      note: pay.notes || pay.note || pay.paymentType,
    }));

  if (payments.length === 0 && n(p.advanceAmount) > 0) {
    const stayAdvKey = String(p.checkinId || p.bookingId || p.id || '').trim();
    payments.push({
      id: stayAdvKey ? `adv-${stayAdvKey}` : `adv-preview-${Date.now()}`,
      amount: r2(p.advanceAmount),
      method: String(p.paymentMethod || 'Cash'),
      date: checkInDate,
      note: 'Advance Deposit',
    });
  }

  const preDiscBill = calculateBill({
    charges,
    payments,
    discount: 0,
    gstEnabled: gstInfo.gstEnabled,
    settings: effectiveSettings,
  });

  const rawDiscVal = Math.max(0, n(p.discountValue ?? p.discount ?? p.discountAmount));
  const baseDiscount =
    p.discountType === 'percent' || p.discountType === 'percentage'
      ? r2((preDiscBill.subtotal * Math.min(100, rawDiscVal)) / 100)
      : Math.min(preDiscBill.subtotal, r2(rawDiscVal));

  const solved = solveNegotiatedTargetDiscount({
    charges,
    payments,
    gstEnabled: gstInfo.gstEnabled,
    settings: effectiveSettings,
    baseDiscount,
    targetGrandTotal: p.negotiatedTargetGrandTotal,
  });

  return {
    nights,
    baseRoomTariff,
    extraBedTotal,
    extraPersonTotal,
    /** Early check-in fee charged in this quote (the stay record must keep it so check-out bills the same). */
    earlyCheckInFee,
    gstMode: gstInfo.gstMode,
    isWithoutGst: !gstInfo.gstEnabled,
    isNc,
    resolvedSettings: effectiveSettings,
    charges,
    payments,
    baseDiscount,
    negotiatedAdjustment: solved.negotiatedAdjustment,
    bill: solved.bill,
  };
}
