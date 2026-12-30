import { AssetGroup, BookingRecord, InvoiceRecord, OtherServiceItem } from '@directstay/shared/types/hub';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { extractExplicitRoomTax } from '@directstay/shared/billing/dashboardRoomTax';
import {
  buildStayBill,
  isActiveInvoice,
  isSeparateFoodOnlyInvoiceRecord,
  resolveConsistentInvoiceTotals,
  resolveInvoiceScope,
} from '@directstay/shared/billing/stayBilling';
import { getSettledFoodInvoiceSummaryForStay } from '@directstay/shared/billing/undoCheckoutLifecycle';
import { type Booking, type GuestCheckIn } from '@directstay/shared/types/pms';
import { normalizeCategory } from '../../../shared/lib/roomCategory';
import { mapAppRoomToAsset } from './roomAndDocMappers';
import { mapAppBookingToRecord } from './mapAppBookingToRecord';
import { mapStandaloneCheckinToRecord } from './mapStandaloneCheckinToRecord';

export function hydrateBookingsRoomsInvoices(ctx: any) {
  const { appRooms, appBookings, appCheckins, appInvoices, appWaterBottles, appPosOrders, appLaundryOrders, billSettings, setBookings, setRooms, setAssetGroups, setInvoices } = ctx;
    const baseBookings = appBookings.map((b) =>
      mapAppBookingToRecord(b, appCheckins, appRooms, billSettings)
    );
    const standaloneCheckins = appCheckins
      .filter(
        (c) =>
          !appBookings.some(
            (b) =>
              b.id === c.id ||
              (c as any).bookingId === b.id ||
              (b.roomNumber === c.roomNumber &&
                b.checkInDate === c.checkInDate &&
                (b.guestName === c.guestName || (b as any).customerName === c.guestName))
          )
      )
      .map((c) => mapStandaloneCheckinToRecord(c, appRooms, billSettings));

    const rawBookings = [...baseBookings, ...standaloneCheckins];

    // Enrich EVERY booking using the Single Source of Truth Bill Calculator (buildStayBill)
    // - Food enters PRE-TAX (never double-taxed!)
    // - Duplicate EC-POS-x / EC-WB-x / EC-LND-x collapse automatically
    // - Counter-paid Dine-In / Takeaway POS orders are excluded from room folios
    // - Paise r2 rounding & accurate bill.paymentStatus
    const appBookingsById = new Map<string, Booking>();
    for (const ab of appBookings) {
      if (ab?.id) appBookingsById.set(ab.id, ab);
    }
    const appCheckinsById = new Map<string, GuestCheckIn>();
    const appCheckinsByBookingId = new Map<string, GuestCheckIn>();
    for (const c of appCheckins) {
      if (!c) continue;
      if (c.id) appCheckinsById.set(c.id, c);
      if ((c as any).bookingId) appCheckinsByBookingId.set(String((c as any).bookingId), c);
    }

    const mappedBookings = rawBookings.map((b) => {
      const rawAppBkg = appBookingsById.get(b.id);
      const linkedCheckin =
        appCheckinsById.get(b.id) ||
        appCheckinsByBookingId.get(b.id) ||
        appCheckins.find(
          (c) =>
            c.roomNumber === b.roomNumbers[0] &&
            c.checkInDate === b.checkInDate &&
            c.guestName === b.customerName
        );

      const settledFoodForMapped = getSettledFoodInvoiceSummaryForStay(appInvoices, [
        b.id,
        b.bookingNo,
        linkedCheckin?.id,
      ]);

      // A bill already made for this stay fixes its tax mode (e.g. "Separate Invoice (No GST)"). Checkout bills
      // in that mode, so the due shown on the desk, reports and payment box must use it too.
      const stayIdSet = new Set([b.id, b.bookingNo, linkedCheckin?.id].filter(Boolean).map(String));
      const lockedInv: any = (appInvoices || []).find(
        (inv: any) =>
          inv &&
          !String(inv.id || '').startsWith('FOLIO-') &&
          isActiveInvoice(inv) &&
          !inv.isSeparateInvoice &&
          !isSeparateFoodOnlyInvoiceRecord(inv) &&
          (stayIdSet.has(String(inv.bookingId || '')) ||
            stayIdSet.has(String(inv.checkInId || '')) ||
            stayIdSet.has(String(inv.bookingNo || '')))
      );
      const lockedHasGst = lockedInv
        ? lockedInv.isWithoutGst === true
          ? false
          : lockedInv.gstRate !== undefined
          ? Number(lockedInv.gstRate) > 0
          : Number(lockedInv.totalTax || 0) > 0
        : undefined;

      const { folio, bill } = buildStayBill({
        booking: rawAppBkg || b,
        checkin: linkedCheckin || null,
        posOrders: appPosOrders,
        laundryOrders: appLaundryOrders,
        waterBottles: appWaterBottles,
        rooms: appRooms,
        settings: billSettings,
        ...(lockedHasGst !== undefined ? { gstEnabledOverride: lockedHasGst } : {}),
        ...(settledFoodForMapped.hasSettledFoodInvoice
          ? {
              excludeFoodOrderNumbers: settledFoodForMapped.billedPosOrderNumbers,
              excludeAllPriorFood: settledFoodForMapped.billedPosOrderNumbers.length === 0,
              excludeFoodSettlementPayments: true,
              excludePaymentIds: settledFoodForMapped.settledFoodPaymentIds,
            }
          : {}),
      });

      const roomStayKinds = new Set<string>([
        'room',
        'extra_bed',
        'extra_person',
        'early_checkin',
        'late_checkout',
      ]);

      const deDupedServices: OtherServiceItem[] = bill.chargeLines
        .filter((cl) => !roomStayKinds.has(cl.kind || ''))
        .map((cl, idx) => {
          const serviceType: OtherServiceItem['serviceType'] =
            cl.kind === 'food'
              ? 'POS_FOOD'
              : cl.kind === 'laundry'
              ? 'LAUNDRY'
              : cl.kind === 'water'
              ? 'WATER BOTTLE'
              : cl.kind === 'fine'
              ? 'DAMAGE / FINE'
              : 'SPA / OTHER';
          return {
            id: cl.sourceId || `srv-${b.id}-${idx}`,
            bookingId: b.id,
            orderNumber: cl.sourceId || `ORD-${idx + 1}`,
            roomNumber: cl.roomNumber || b.roomNumbers[0] || '',
            roomName: `Room ${cl.roomNumber || b.roomNumbers[0] || ''}`,
            serviceType,
            description: cl.description,
            itemsSummary: cl.description,
            quantity: 1,
            amount: cl.charges,
            taxAmount: 0,
            dateTime: cl.dateLabel || b.checkInDate,
            isPaid: false,
          };
        });

      const roomSubtotal = r2(
        bill.legacy.roomCharges +
          bill.legacy.extraBedCharges +
          bill.legacy.extraPersonCharges +
          bill.legacy.earlyCheckInCharges +
          bill.legacy.lateCheckOutCharges
      );
      const otherServicesTotal = r2(bill.subtotal - roomSubtotal);
      const isCancelledOrNoShow = b.status === 'Cancelled' || b.status === 'No-Show';
      const dueAmount = isCancelledOrNoShow ? 0 : bill.balance;
      const paymentStatus: BookingRecord['paymentStatus'] =
        Number(b.refundAmount) > 0 && isCancelledOrNoShow
          ? 'Refunded'
          : bill.paymentStatus === 'Paid'
          ? 'Fully Paid'
          : bill.paymentStatus;

      return {
        ...b,
        roomNumbers: folio.roomNumbers.length > 0 ? folio.roomNumbers : b.roomNumbers,
        nights: folio.nights,
        gstInvoice: folio.gstEnabled,
        roomSubtotal,
        otherServices: deDupedServices,
        otherServicesTotal,
        discountAmount: bill.discount,
        taxRate: bill.headlineGstRate,
        taxAmount: bill.totalTax,
        roomTaxAmount: extractExplicitRoomTax(bill.roomTax),
        totalPayable: bill.grandTotal,
        amountPaid: bill.receipts,
        dueAmount,
        paymentStatus,
      };
    });
    setBookings(mappedBookings);

    const mappedRooms = appRooms.map((r) => mapAppRoomToAsset(r, mappedBookings));
    setRooms(mappedRooms);

    // Derive assetGroups dynamically from rooms & merge with any saved custom assetGroups
    const catMap = new Map<string, { rate: number; count: number }>();
    mappedRooms.forEach((rm) => {
      const normCat = normalizeCategory(rm.category);
      const existing = catMap.get(normCat);
      if (existing) {
        existing.count += 1;
      } else {
        catMap.set(normCat, { rate: rm.rate, count: 1 });
      }
    });
    const derivedGroups: AssetGroup[] = Array.from(catMap.entries()).map(([name, info]) => ({
      id: `grp-${name.toLowerCase().replace(/\s+/g, '-')}`,
      name,
      description: `${name} Inventory`,
      basePrice: info.rate,
      taxRate: billSettings.roomGstRate,
      pricingMode: 'Match Pricing',
      assetCount: info.count,
      planPrices: [
        { planName: 'Only Rooms', price: info.rate, enabled: true },
        { planName: 'Meals Included', price: info.rate + 500, enabled: true },
        { planName: 'EP(SG)', price: Math.max(500, info.rate - 200), enabled: true },
      ],
    }));
    setAssetGroups((prev) => {
      const mergedMap = new Map<string, AssetGroup>();
      prev.forEach((g) => mergedMap.set(g.name.toLowerCase(), g));
      derivedGroups.forEach((dg) => {
        const ex = mergedMap.get(dg.name.toLowerCase());
        if (ex) {
          mergedMap.set(dg.name.toLowerCase(), { ...ex, assetCount: dg.assetCount });
        } else {
          mergedMap.set(dg.name.toLowerCase(), dg);
        }
      });
      return Array.from(mergedMap.values());
    });

    // Map saved invoices — NEVER recompute already-issued invoices! Reconcile authoritative taxRows/totalAmount/balance consistently at read-time without mutating DB records.
    const mappedInvoices: InvoiceRecord[] = appInvoices.map((inv) => {
      const anyInv = inv as any;
      const resolvedTotals = resolveConsistentInvoiceTotals(inv, billSettings.roomGstRate);
      const isInvNoGst = resolvedTotals.isNoGst;
      const totalTax = resolvedTotals.totalTax;
      const cgst = resolvedTotals.cgst;
      const sgst = resolvedTotals.sgst;

      const extraBedCharges = r2(inv.extraBedCharges || 0);
      const extraPersonCharges = r2(inv.extraPersonCharges || 0);
      const earlyCheckInCharges = r2(anyInv.earlyCheckInCharges || 0);
      const lateCheckOutCharges = r2(anyInv.lateCheckOutCharges || 0);
      const foodCharges = r2(inv.foodCharges || 0);
      const waterCharges = r2(inv.waterCharges || 0);
      const laundryCharges = r2(inv.laundryCharges || 0);
      const serviceCharges = r2(inv.serviceCharges || 0);
      const fineCharges = r2(anyInv.fineCharges || 0);
      const rawOtherCharges = r2(inv.otherCharges || 0);
      // In buildInvoiceRecord (billEngine === 'v2'), otherCharges already includes fineCharges
      const netOtherPlusFine =
        anyInv.billEngine === 'v2' ? rawOtherCharges : r2(rawOtherCharges + fineCharges);

      const otherSrv = r2(
        extraBedCharges +
          extraPersonCharges +
          earlyCheckInCharges +
          lateCheckOutCharges +
          foodCharges +
          waterCharges +
          laundryCharges +
          serviceCharges +
          netOtherPlusFine +
          (Number(inv.extraChargesTotal) || 0)
      );

      const isCreditNoteInv = resolvedTotals.isCreditNote;
      const savedGrandTotal = resolvedTotals.grandTotal;
      const savedPaid = resolvedTotals.receipts;
      const savedPending = resolvedTotals.balance;

      const savedRoomNums: string[] =
        Array.isArray(anyInv.roomNumbers) && anyInv.roomNumbers.length > 0
          ? anyInv.roomNumbers.map(String)
          : String(inv.roomNumber || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean);

      const ciDate = String(inv.checkInDate || '').slice(0, 10);
      const coDate = String(inv.checkOutDate || '').slice(0, 10);
      const derivedNights =
        Number(anyInv.nights) > 0
          ? Number(anyInv.nights)
          : ciDate && coDate
          ? Math.max(
              1,
              Math.round(
                (new Date(`${coDate}T00:00:00`).getTime() - new Date(`${ciDate}T00:00:00`).getTime()) /
                  86400000
              ) || 1
            )
          : 1;

      const paymentStatus: InvoiceRecord['paymentStatus'] = resolvedTotals.paymentStatus;

      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber || inv.id,
        bookingId: inv.bookingId,
        bookingNo: anyInv.bookingNo || inv.bookingId,
        gstRate: isInvNoGst ? 0 : resolvedTotals.headlineGstRate,
        isWithoutGst: isInvNoGst,
        isSeparateInvoice: anyInv.isSeparateInvoice,
        isFoodRoomSplitSettled: Boolean(
          anyInv.isFoodRoomSplitSettled === true ||
            String(anyInv.invoiceScope || '').toLowerCase() === 'room_only' ||
            String(anyInv.invoiceScope || '').toLowerCase() === 'food_only' ||
            (resolveInvoiceScope(anyInv) === 'Only Other Services' && foodCharges > 0)
        ),
        parentInvoiceId: anyInv.parentInvoiceId,
        isFinalInvoice: anyInv.isFinalInvoice,
        invoiceStatus: anyInv.invoiceStatus,
        invoiceType: anyInv.invoiceType,
        invoiceSeries: anyInv.invoiceSeries,
        financialYear: anyInv.financialYear,
        exemptionReason: anyInv.exemptionReason,
        isCreditNote: isCreditNoteInv,
        isSuperseded: resolvedTotals.isSuperseded,
        supersededByInvoiceId: anyInv.supersededByInvoiceId,
        supersededByInvoiceNumber: anyInv.supersededByInvoiceNumber,
        supersededAt: anyInv.supersededAt,
        invoiceScope: resolveInvoiceScope(anyInv),
        rawInvoiceScope: typeof anyInv.invoiceScope === 'string' ? anyInv.invoiceScope : undefined,
        banquetBookingId: anyInv.banquetBookingId,
        customerName: inv.guestName,
        mobile: inv.mobile || inv.guestMobile || '',
        companyName: anyInv.companyName,
        gstNumber: inv.gstNumber || inv.guestGstNumber,
        nationality: anyInv.nationality,
        comingFrom: anyInv.comingFrom,
        goingTo: anyInv.goingTo,
        tourNo: anyInv.tourNo || anyInv.voucherNumber,
        roomNumbers: savedRoomNums.length > 0 ? savedRoomNums : [inv.roomNumber].filter(Boolean),
        checkInDateTime: inv.checkInDate,
        checkOutDateTime: inv.checkOutDate,
        arrivalTime: anyInv.arrivalTime || anyInv.checkInTime,
        departureTime: anyInv.departureTime || anyInv.checkOutTime,
        checkedOutDateTime: anyInv.checkedOutDateTime,
        plannedCheckOutDate: anyInv.plannedCheckOutDate,
        isEarlyCheckOut: anyInv.isEarlyCheckOut !== undefined ? Boolean(anyInv.isEarlyCheckOut) : undefined,
        bookedOnDateTime: inv.checkInDate,
        nights: derivedNights,
        roomCharges: r2(inv.roomCharges || 0),
        otherServicesCharges: otherSrv,
        foodCharges,
        waterCharges,
        laundryCharges,
        serviceCharges,
        extraBedCharges,
        extraPersonCharges,
        earlyCheckInCharges,
        lateCheckOutCharges,
        fineCharges,
        otherCharges: rawOtherCharges,
        subtotal: anyInv.subtotal !== undefined ? resolvedTotals.subtotal : undefined,
        discount: resolvedTotals.discount,
        taxableAmount: inv.taxableAmount !== undefined || Array.isArray(anyInv.taxRows) ? resolvedTotals.taxableAmount : undefined,
        cgst,
        sgst,
        totalTax,
        grandTotal: savedGrandTotal,
        amountPaid: savedPaid,
        balanceDue: savedPending,
        refundDue: resolvedTotals.refundDue > 0 ? resolvedTotals.refundDue : (anyInv.refundDue !== undefined ? r2(anyInv.refundDue) : undefined),
        paymentStatus,
        paymentMethod: (anyInv.paymentMethod as any) || 'UPI',
        createdAt: inv.dateCreated || inv.date || inv.checkOutDate,
        ledgerLines: anyInv.ledgerLines,
        taxRows: anyInv.taxRows,
        paymentHistory: Array.isArray(anyInv.paymentHistory) ? anyInv.paymentHistory : undefined,
        revisedAt: anyInv.revisedAt,
        amountInWords: anyInv.amountInWords,
        billEngine: anyInv.billEngine,
      };
    });
    setInvoices(mappedInvoices);
  return { mappedBookings, mappedRooms };
}
