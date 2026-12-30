/**
 * Shared Daily Collection Sheet and opening-cash engine.
 * Used by the backend finance APIs and re-exported for existing tests.
 */
import {
  Booking,
  CashHandover,
  DailyClosingRecord,
  Expense,
  FoodAdvanceBooking,
  GuestCheckIn,
  HotelSettings,
  Invoice,
  LaundryOrder,
  OwnerDirectorPayment,
  PosOrder,
  Room,
  WaterBottleRecord,
} from '../types/pms';
import { getTodayIst } from '../dates/reportingDates';
import { buildStayBill } from './stayBilling';
import { normalizeBillSettings, r2 } from './billCalculator';
import {
  collectCanonicalStayPayments,
  isActiveFinancialInvoice,
  normalizeCanonicalPayBucket,
  normalizePaymentDateYmd,
} from './canonicalPayments';

const localTodayStr = () => getTodayIst();

const toLocalYmd = (raw?: string): string => normalizePaymentDateYmd(raw);

const isCashModeStr = (raw?: string): boolean => {
  const m = String(raw || '').trim().toLowerCase();
  if (!m) return true; // default unspecified expense/handover to cash drawer
  return m.includes('cash') || m.includes('petty');
};

const isCapitalContributionPayment = (op: any): boolean => {
  const t = String(op?.type || op?.category || '').toLowerCase();
  return t.includes('capital') || t.includes('loan in') || t.includes('introduced') || t.includes('injection');
};

const isLaundryDescription = (raw?: string): boolean => {
  const d = String(raw || '').toLowerCase();
  return d.includes('laundry') || d.includes('dry clean') || /\biron(ing)?\b/.test(d);
};

export type StayDaysLeftStatus = 'upcoming' | 'staying' | 'checkout_today' | 'overdue' | 'checked_out';

/**
 * "Days left" for the Collection Report, counted on the report date (the last date of a range):
 * nights still to stay AFTER that date. A 4-night stay shows 3 on the arrival date, then 2, 1, 0 on the last night,
 * and "checkout today" on the checkout date. Pure display: no amount depends on it.
 */
export function computeStayDaysLeft(params: {
  reportYmd: string;
  checkInYmd?: string;
  checkOutYmd?: string;
  checkedOutYmd?: string;
}): { daysLeft: number | null; status: StayDaysLeftStatus | null } {
  const { reportYmd, checkInYmd, checkOutYmd, checkedOutYmd } = params;
  if (checkedOutYmd && checkedOutYmd <= reportYmd) return { daysLeft: null, status: 'checked_out' };
  if (!checkOutYmd || !/^\d{4}-\d{2}-\d{2}$/.test(checkOutYmd) || !/^\d{4}-\d{2}-\d{2}$/.test(reportYmd)) {
    return { daysLeft: null, status: null };
  }
  const dayMs = 24 * 60 * 60 * 1000;
  const toUtcDay = (ymd: string) => Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)));
  const nightsAfterReport = Math.round((toUtcDay(checkOutYmd) - toUtcDay(reportYmd)) / dayMs) - 1;
  if (checkInYmd && checkInYmd > reportYmd) {
    return { daysLeft: Math.max(0, Math.round((toUtcDay(checkOutYmd) - toUtcDay(checkInYmd)) / dayMs)), status: 'upcoming' };
  }
  if (nightsAfterReport >= 0) return { daysLeft: nightsAfterReport, status: 'staying' };
  if (nightsAfterReport === -1) return { daysLeft: 0, status: 'checkout_today' };
  return { daysLeft: null, status: 'overdue' };
}

export interface DailyCollectionReportInput {
  selectedDate: string;
  fromDate?: string;
  toDate?: string;
  searchTerm?: string;
  rooms?: Room[];
  bookings?: Booking[];
  checkins?: GuestCheckIn[];
  invoices?: Invoice[];
  expenses?: Expense[];
  posOrders?: PosOrder[];
  posAdvanceBookings?: FoodAdvanceBooking[];
  handovers?: CashHandover[];
  ownerPayments?: OwnerDirectorPayment[];
  waterBottles?: WaterBottleRecord[];
  laundryOrders?: LaundryOrder[];
  hotelSettings?: HotelSettings;
  todayYmdOverride?: string;
}

export function computeDailyCollectionSheet(input: DailyCollectionReportInput) {
  const {
    selectedDate,
    fromDate,
    toDate,
    searchTerm = '',
    rooms = [],
    bookings = [],
    checkins = [],
    invoices = [],
    expenses = [],
    posOrders = [],
    posAdvanceBookings = [],
    handovers = [],
    ownerPayments = [],
    waterBottles = [],
    laundryOrders = [],
    hotelSettings,
    todayYmdOverride,
  } = input;

  const rawStart = toLocalYmd(fromDate || selectedDate) || selectedDate;
  const rawEnd = toLocalYmd(toDate || selectedDate) || rawStart;
  const startYmd = rawStart <= rawEnd ? rawStart : rawEnd;
  const endYmd = rawStart <= rawEnd ? rawEnd : rawStart;
  const inRange = (ymd?: string): boolean => Boolean(ymd && ymd >= startYmd && ymd <= endYmd);

  const billSettings = normalizeBillSettings(hotelSettings as any);
  const rowsMap = new Map<string, any>();
  const makeRowKey = (roomNum: any, guest: any) =>
    `${String(roomNum || '').trim()}_${String(guest || '').trim().toLowerCase()}`;

  // 1. Check-ins with activity inside [startYmd, endYmd], currently in-house on startYmd, or carrying forward an unpaid balance
  void todayYmdOverride;
  checkins.forEach((c) => {
    const inDate = toLocalYmd(c.checkInDate);
    const outDate = toLocalYmd(c.checkOutDate);
    const checkedOutLocal = toLocalYmd(c.checkedOutDateTime);
    const hasPaymentInRange = Array.isArray(c.payments)
      ? c.payments.some((p: any) => inRange(toLocalYmd(p?.dateTime || p?.date)))
      : false;
    const isInHouseOnStart = Boolean(
      inDate &&
        inDate < startYmd &&
        (!checkedOutLocal || checkedOutLocal >= startYmd) &&
        (!outDate || outDate >= startYmd)
    );
    const hasUnpaidCarryForward = Boolean(
      inDate &&
        inDate < startYmd &&
        (Number(c.pendingAmount || 0) > 0.01 || (!checkedOutLocal && !(c as any).isCheckedOut))
    );

    const isActiveOnDate =
      inRange(inDate) ||
      inRange(outDate) ||
      inRange(checkedOutLocal) ||
      hasPaymentInRange ||
      isInHouseOnStart ||
      hasUnpaidCarryForward;

    if (isActiveOnDate) {
      const key = makeRowKey(c.roomNumber, c.guestName);
      rowsMap.set(key, {
        source: 'checkin',
        checkin: c,
        guestName: c.guestName,
        roomNumber: c.roomNumber,
        checkInDate: inDate,
        checkOutDate: outDate,
        roomRate: c.roomRate || 0,
        nights: Math.max(
          1,
          Math.round(
            Math.abs(new Date(outDate || selectedDate).getTime() - new Date(inDate || selectedDate).getTime()) /
              (1000 * 60 * 60 * 24)
          ) || 1
        ),
        advancePayment: Number(c.advanceAmount ?? (c as any).advancePayment ?? 0),
        paymentMethod: c.paymentMethod || 'Cash',
        extraCharges: c.extraCharges || [],
        separateInvoices: [],
      });
    }
  });

  // 2. Invoices generated or settled on selected date (skip superseded/cancelled/credit notes; never overwrite primary stay invoice with INV-SEP)
  invoices.forEach((inv) => {
    if (
      (inv as any).banquetBookingId || // hall money is counted from the hall booking itself (section 5B)
      inv.isSuperseded ||
      (inv as any).isCreditNote ||
      inv.invoiceType === 'Credit Note' ||
      inv.invoiceStatus === 'Superseded' ||
      inv.invoiceStatus === 'Cancelled'
    ) {
      return;
    }
    const invDate = toLocalYmd(inv.dateCreated || (inv as any).createdAt || (inv as any).invoiceDate || '');
    const inDate = toLocalYmd(inv.checkInDate);
    const outDate = toLocalYmd(inv.checkOutDate);
    const hasPayInRange = Array.isArray(inv.paymentHistory)
      ? inv.paymentHistory.some((p: any) => inRange(toLocalYmd(p?.date || p?.dateTime)))
      : false;

    const key = makeRowKey(inv.roomNumber, inv.guestName);
    const hasPriorUnpaidInv = Boolean(
      (inDate || invDate) &&
        (inDate || invDate) < startYmd &&
        Number(inv.pendingAmount || 0) > 0.01
    );
    const isMatch =
      rowsMap.has(key) ||
      inRange(invDate) ||
      inRange(inDate) ||
      inRange(outDate) ||
      hasPayInRange ||
      hasPriorUnpaidInv;

    if (isMatch) {
      const existing = rowsMap.get(key) || {
        source: 'invoice',
        guestName: inv.guestName,
        roomNumber: inv.roomNumber,
        checkInDate: inDate,
        checkOutDate: outDate,
        roomRate: inv.roomCharges || 0,
        nights: inv.nights || 1,
        extraCharges: [],
        separateInvoices: [],
      };

      const isSep = Boolean(
        inv.isSeparateInvoice ||
          String(inv.id || '').startsWith('INV-SEP-') ||
          String((inv as any).invoiceScope || '').toLowerCase() === 'food_only' ||
          String(inv.invoiceNumber || '').toUpperCase().endsWith('-F')
      );
      if (isSep) {
        const prevSeps: Invoice[] = existing.separateInvoices || [];
        if (!prevSeps.some((s) => s.id === inv.id)) {
          existing.separateInvoices = [...prevSeps, inv];
        }
      } else {
        existing.invoice = inv;
      }
      rowsMap.set(key, existing);
    }
  });

  // 3. Bookings on that date if not already in checkins (attach matching booking even if checkin exists so booking payments/metadata are available)
  bookings.forEach((b) => {
    const inDate = toLocalYmd(b.checkInDate);
    const outDate = toLocalYmd(b.checkOutDate);
    const bookedOn = toLocalYmd(b.bookingDate);
    const hasBookingPayInRange = Array.isArray((b as any).payments)
      ? (b as any).payments.some((p: any) => inRange(toLocalYmd(p?.date || p?.dateTime)))
      : false;
    const key = makeRowKey(b.roomNumber, b.guestName);
    const isInHouseBookingOnStart = Boolean(
      inDate &&
        inDate < startYmd &&
        !(b as any).isCheckedOut &&
        (!outDate || outDate >= startYmd)
    );
    const hasPriorUnpaidBooking = Boolean(
      inDate && inDate < startYmd && Number((b as any).dueAmount || 0) > 0.01
    );
    const isActive =
      rowsMap.has(key) ||
      inRange(inDate) ||
      inRange(outDate) ||
      hasBookingPayInRange ||
      isInHouseBookingOnStart ||
      hasPriorUnpaidBooking ||
      (inRange(bookedOn) && Number(b.advanceAmount || 0) > 0);

    const stLower = String(b.status || '').toLowerCase().trim();
    const isNonBillableStatus =
      stLower === 'cancelled' ||
      stLower === 'waiting' ||
      stLower === 'waitlist' ||
      stLower === 'draft' ||
      stLower === 'no-show';

    if (isActive && !isNonBillableStatus) {
      const existing = rowsMap.get(key);
      if (existing) {
        existing.booking = b;
      } else {
        rowsMap.set(key, {
          source: 'booking',
          booking: b,
          guestName: b.guestName,
          roomNumber: b.roomNumber,
          checkInDate: inDate,
          checkOutDate: outDate,
          roomRate: b.bookingAmount ? Math.round(b.bookingAmount / (b.nights || 1)) : 2000,
          nights: b.nights || 1,
          advancePayment: Number(b.advanceAmount ?? (b as any).advancePayment ?? 0),
          paymentMethod: b.paymentMethod || 'Cash',
          extraCharges: [],
          separateInvoices: [],
        });
      }
    }
  });

  // 4. POS Food Orders on selected date (excluding Cancelled/Voided/Held)
  const ordersOnDate = posOrders.filter((o) => {
    const st = String(o.status || '').toLowerCase();
    const kotSt = String((o as any).kotStatus || '').toLowerCase();
    if (st === 'cancelled' || st === 'voided' || st === 'held' || kotSt === 'cancelled' || (o as any).isHeld) {
      return false;
    }
    const oDate = toLocalYmd((o as any).date || (o as any).createdAt || (o as any).orderTime || (o as any).timestamp || '');
    return inRange(oDate);
  });

  const allMatchedOrderIds = new Set<string>();
  const cleanNum = (str: any) => String(str || '').replace(/[^\d]/g, '').trim();

  // Transform mapped rows into exact 19-column settlement register using centralized billing engine
  const processed = Array.from(rowsMap.values()).map((row, idx) => {
    const c: GuestCheckIn | undefined = row.checkin;
    const inv: Invoice | undefined = row.invoice;
    const b: Booking | undefined = row.booking;

    const guestName = (row.guestName || 'GUEST').toUpperCase();
    const roomNumber = row.roomNumber || 'N/A';
    const splitRoomNums = String(roomNumber)
      .split(',')
      .map((rn: string) => rn.trim())
      .filter(Boolean);
    const rowRoomClean = cleanNum(roomNumber);
    const cleanSplitRooms = splitRoomNums.map(cleanNum).filter(Boolean);

    // Match POS orders on selectedDate belonging to this room/stay
    // Guard same-day room turnover: reject orders explicitly tied to a DIFFERENT stay's bookingId/checkinId
    const rowStayIds = new Set([c?.id, (c as any)?.bookingId, b?.id, inv?.id].filter(Boolean).map(String));
    const orderBelongsToDifferentStay = (o: PosOrder): boolean => {
      const explicitIds = [(o as any).bookingId, o.checkinId, (o as any).checkInId].filter(Boolean).map(String);
      if (explicitIds.length === 0 || rowStayIds.size === 0) return false;
      return !explicitIds.some((eid) => rowStayIds.has(eid));
    };

    const roomOrders = ordersOnDate.filter((o) => {
      if (orderBelongsToDifferentStay(o)) return false;
      const oRoomClean = cleanNum(o.roomNumber);
      const oGuest = String(o.guestName || '').toLowerCase().trim();
      const rGuest = String(guestName || '').toLowerCase().trim();
      const isRoomMatch = Boolean(
        rowRoomClean && oRoomClean && (rowRoomClean === oRoomClean || cleanSplitRooms.includes(oRoomClean))
      );
      const isCheckinMatch = Boolean(
        (c && (o.checkinId === c.id || (o as any).checkInId === c.id)) ||
          (b && (o as any).bookingId === b.id) ||
          (inv && (o as any).linkedInvoiceId === inv.id)
      );
      const isGuestMatch = Boolean(oGuest && rGuest && (oGuest.includes(rGuest) || rGuest.includes(oGuest)));
      return isRoomMatch || isCheckinMatch || (isGuestMatch && Boolean(o.roomNumber));
    });

    const roomBilledOrders: PosOrder[] = [];
    let counterPaidFoodPreTax = 0;
    let counterPaidFoodTax = 0;
    let kitchenUpi = 0;
    let kitchenCash = 0;
    let kitchenIcici = 0;
    let kitchenDue = 0;

    roomOrders.forEach((o) => {
      const oId = String(o.id || (o as any)._id);
      allMatchedOrderIds.add(oId);

      const pMethod = String(o.paymentMethod || '').toLowerCase();
      const pStatus = String(o.paymentStatus || '').toLowerCase();
      const toRoom = (o as any).postToRoomBill === true || pMethod.includes('room');
      const isPaidAtCounter = ((o as any).isPaid === true || pStatus === 'paid') && !toRoom && !pMethod.includes('due') && !pMethod.includes('credit');
      const gross = r2(Number(o.grandTotal ?? (o as any).totalAmount ?? (o as any).total ?? (o as any).subtotal ?? 0));
      if (gross <= 0) return;

      if (isPaidAtCounter) {
        const taxAmt = r2(Number(o.taxAmount ?? (o as any).gstAmount ?? 0));
        const preTax = r2(Math.max(0, gross - taxAmt));
        counterPaidFoodPreTax = r2(counterPaidFoodPreTax + preTax);
        counterPaidFoodTax = r2(counterPaidFoodTax + taxAmt);
        const orderSplits = Array.isArray((o as any).payments) && (o as any).payments.length > 0
          ? (o as any).payments
          : Array.isArray((o as any).splitPayments)
          ? (o as any).splitPayments
          : [];
        if (orderSplits.length > 0) {
          orderSplits.forEach((sp: any) => {
            const amt = r2(Number(sp?.amount || 0));
            if (amt <= 0) return;
            const m = String(sp?.method || sp?.paymentMethod || '').toLowerCase();
            if (m.includes('advance')) return; // Advance Deposit was already collected on booking/advance date
            if (m.includes('cash')) kitchenCash = r2(kitchenCash + amt);
            else if (m.includes('card') || m.includes('bank') || m.includes('icici')) kitchenIcici = r2(kitchenIcici + amt);
            else kitchenUpi = r2(kitchenUpi + amt);
          });
        } else if (pMethod.includes('cash')) kitchenCash = r2(kitchenCash + gross);
        else if (pMethod.includes('card') || pMethod.includes('bank') || pMethod.includes('icici')) kitchenIcici = r2(kitchenIcici + gross);
        else kitchenUpi = r2(kitchenUpi + gross);
      } else {
        roomBilledOrders.push(o);
        kitchenDue = r2(kitchenDue + gross);
      }
    });

    const openingBalance = r2(Number((c as any)?.openingBalance || (b as any)?.openingBalance || 0));

    const checkInYmdForRow = toLocalYmd(row.checkInDate);
    const isCarryForwardDay = Boolean(checkInYmdForRow && checkInYmdForRow < startYmd);
    const isDateBefore = (raw: unknown, cutoff: string, inclusive: boolean): boolean => {
      const d = toLocalYmd(String(raw || '')) || checkInYmdForRow;
      if (!d) return true;
      return inclusive ? d <= cutoff : d < cutoff;
    };

    const buildFilteredBillAtCutoff = (cutoffYmd: string, inclusive: boolean) => {
      const filteredPos = posOrders.filter((o) => {
        if (!o) return false;
        const st = String(o.status || '').toLowerCase();
        const kotSt = String((o as any).kotStatus || '').toLowerCase();
        if (st === 'cancelled' || st === 'voided' || st === 'held' || kotSt === 'cancelled' || (o as any).isHeld) return false;
        if (orderBelongsToDifferentStay(o)) return false;
        const pm = String(o.paymentMethod || '').toLowerCase();
        const toRoom = (o as any).postToRoomBill === true || pm.includes('room');
        if (!toRoom) return false;
        const oDate = (o as any).date || (o as any).createdAt || (o as any).orderTime || (o as any).timestamp || '';
        return isDateBefore(oDate, cutoffYmd, inclusive);
      });
      const filteredWater = waterBottles.filter((w: any) =>
        isDateBefore(w?.date || w?.dateTime || w?.createdAt, cutoffYmd, inclusive)
      );
      const filteredLaundry = laundryOrders.filter((l: any) =>
        isDateBefore(l?.date || l?.dateTime || l?.createdAt, cutoffYmd, inclusive)
      );
      const filteredCheckin = c
        ? {
            ...c,
            extraCharges: Array.isArray(c.extraCharges)
              ? c.extraCharges.filter((ec: any) =>
                  isDateBefore(ec?.dateTime || ec?.date || ec?.createdAt, cutoffYmd, inclusive)
                )
              : c.extraCharges,
          }
        : null;
      const filteredBooking = b
        ? {
            ...b,
            otherServices: Array.isArray((b as any).otherServices)
              ? (b as any).otherServices.filter((sv: any) =>
                  isDateBefore(sv?.dateTime || sv?.date || sv?.createdAt, cutoffYmd, inclusive)
                )
              : (b as any).otherServices,
          }
        : null;
      return buildStayBill({
        booking: filteredBooking,
        checkin: filteredCheckin,
        posOrders: filteredPos,
        waterBottles: filteredWater,
        laundryOrders: filteredLaundry,
        rooms,
        settings: billSettings,
      });
    };

    let nights = row.nights || 1;
    let baseRoomTariff = 0;
    let extraBed = 0;
    let extraPerson = 0;
    let earlyCheckIn = 0;
    let lateCheckOut = 0;
    let discount = 0;
    let roomTariffNum = 0;
    let gstNum = 0;
    let gstDisplay: number | string = 0;
    let foodAmt = 0;
    let waterBottleAmt = 0;
    let laundryAmt = 0;
    let anyOthersAmt = 0;

    // Respect IMMUTABLE finalized historical invoices without recalculating or mutating them.
    // For active stays (no invoice yet or provisional/non-finalized invoice), use centralized buildStayBill().
    const isImmutableFinalInvoice = Boolean(
      inv && !inv.isSuperseded && (inv.isFinalInvoice === true || inv.invoiceStatus === 'Finalized')
    );

    if (isImmutableFinalInvoice && inv) {
      nights = Number(inv.nights) || nights;
      baseRoomTariff = r2(Number(inv.roomCharges) || 0);
      extraBed = r2(Number(inv.extraBedCharges) || 0);
      extraPerson = r2(Number(inv.extraPersonCharges) || 0);
      earlyCheckIn = r2(Number(inv.earlyCheckInCharges) || 0);
      lateCheckOut = r2(Number(inv.lateCheckOutCharges) || 0);
      discount = r2(Number(inv.discount) || 0);
      foodAmt = r2((Number(inv.foodCharges) || 0) + counterPaidFoodPreTax);
      waterBottleAmt = r2(Number(inv.waterCharges) || 0);
      laundryAmt = r2(Number(inv.laundryCharges) || 0);
      // buildInvoiceRecord (billEngine === 'v2') stores otherCharges = legacy.otherCharges + legacy.fineCharges;
      // avoid double-counting fineCharges on top of otherCharges (UI-BUG-04).
      const rawOther = r2(Number(inv.otherCharges) || 0);
      const rawFine = r2(Number(inv.fineCharges) || 0);
      const nonOverlapOtherAndFine =
        (inv as any).billEngine === 'v2' && rawFine > 0 && rawOther >= rawFine
          ? rawOther
          : r2(rawOther + rawFine);
      let serviceMisc = r2((Number(inv.serviceCharges) || 0) + nonOverlapOtherAndFine);

      // Re-classify display column if a historical invoice stored laundry under serviceCharges
      if (laundryAmt === 0 && serviceMisc > 0 && Array.isArray((inv as any).ledgerLines)) {
        let detectedLaundry = 0;
        (inv as any).ledgerLines.forEach((ll: any) => {
          if (ll?.type === 'charge' && (ll.kind === 'service' || ll.kind === 'other') && isLaundryDescription(ll.description)) {
            detectedLaundry = r2(detectedLaundry + (Number(ll.charges) || 0));
          }
        });
        if (detectedLaundry > 0 && detectedLaundry <= serviceMisc + 0.01) {
          laundryAmt = Math.min(detectedLaundry, serviceMisc);
          serviceMisc = r2(Math.max(0, serviceMisc - laundryAmt));
        }
      }

      anyOthersAmt = serviceMisc;
      const roomGross = r2(baseRoomTariff + extraBed + extraPerson + earlyCheckIn + lateCheckOut);
      const roomDisc = Math.min(roomGross, discount);
      const extraDisc = r2(Math.max(0, discount - roomDisc));
      roomTariffNum = r2(roomGross - roomDisc);
      anyOthersAmt = r2(Math.max(0, anyOthersAmt - extraDisc));
      gstNum = r2((Number(inv.gst ?? (inv as any).tax ?? 0) || 0) + counterPaidFoodTax);
      // Fold companion split food/services invoices (e.g. INV/2/2026-27-F) into this stay's settlement row
      // when primary invoice is room_only (foodCharges === 0), so Food charges & Food GST reconcile with payments!
      const companionSplitInvoices: Invoice[] = Array.isArray(row.separateInvoices)
        ? row.separateInvoices.filter(
            (sep: Invoice) =>
              isActiveFinancialInvoice(sep) &&
              sep.id !== inv.id &&
              Number(sep.roomCharges || 0) <= 0 &&
              (String((sep as any).invoiceScope || '').toLowerCase() === 'food_only' ||
                String(sep.invoiceNumber || '').toUpperCase().endsWith('-F') ||
                (sep.parentInvoiceId && sep.parentInvoiceId === inv.id))
          )
        : [];
      let companionSplitTotalAdded = 0;
      companionSplitInvoices.forEach((sep) => {
        const sepFood = r2(Number(sep.foodCharges) || 0);
        const sepWater = r2(Number(sep.waterCharges) || 0);
        const sepLaundry = r2(Number(sep.laundryCharges) || 0);
        const sepService = r2(Number(sep.serviceCharges) || 0);
        const sepGst = r2(Number(sep.gst ?? (sep as any).taxAmount ?? (sep as any).tax ?? 0) || 0);
        const sepFinal = r2(Number(sep.finalAmount ?? sep.totalAmount ?? 0) || 0);
        if (sepFood > 0) foodAmt = r2(foodAmt + sepFood);
        if (sepWater > 0) waterBottleAmt = r2(waterBottleAmt + sepWater);
        if (sepLaundry > 0) laundryAmt = r2(laundryAmt + sepLaundry);
        if (sepService > 0) anyOthersAmt = r2(anyOthersAmt + sepService);
        if (sepGst > 0) gstNum = r2(gstNum + sepGst);
        companionSplitTotalAdded = r2(companionSplitTotalAdded + sepFinal);
      });
      gstDisplay = gstNum;

      // Guarantee finalized invoice reconciliation if a legacy invoice omitted granular breakdown fields
      const expectedTotal = r2(
        (Number(inv.finalAmount ?? inv.totalAmount) || 0) +
          companionSplitTotalAdded +
          counterPaidFoodPreTax +
          counterPaidFoodTax
      );
      const computedSum = r2(roomTariffNum + gstNum + foodAmt + waterBottleAmt + laundryAmt + anyOthersAmt);
      if (expectedTotal > 0 && Math.abs(expectedTotal - computedSum) > 0.01) {
        const delta = r2(expectedTotal - computedSum);
        if (roomTariffNum + delta >= 0) {
          roomTariffNum = r2(roomTariffNum + delta);
        } else {
          anyOthersAmt = r2(Math.max(0, anyOthersAmt + delta));
        }
      }
    } else {
      const stay = buildFilteredBillAtCutoff(endYmd, true);

      nights = stay.folio.nights || nights;
      baseRoomTariff = stay.bill.totalsByKind.room;
      extraBed = stay.bill.totalsByKind.extra_bed;
      extraPerson = stay.bill.totalsByKind.extra_person;
      earlyCheckIn = stay.bill.totalsByKind.early_checkin;
      lateCheckOut = stay.bill.totalsByKind.late_checkout;
      discount = stay.bill.discount;

      const roomGross = r2(baseRoomTariff + extraBed + extraPerson + earlyCheckIn + lateCheckOut);
      const roomDisc = Math.min(roomGross, discount);
      const extraDisc = r2(Math.max(0, discount - roomDisc));
      roomTariffNum = r2(roomGross - roomDisc);

      foodAmt = r2(stay.bill.totalsByKind.food + counterPaidFoodPreTax);
      waterBottleAmt = r2(stay.bill.totalsByKind.water);
      laundryAmt = r2(stay.bill.totalsByKind.laundry);
      const rawOtherExtras = r2(
        stay.bill.totalsByKind.service + stay.bill.totalsByKind.other + stay.bill.totalsByKind.fine
      );
      anyOthersAmt = r2(Math.max(0, rawOtherExtras - extraDisc));

      gstNum = r2(stay.bill.totalTax + counterPaidFoodTax);
      if (gstNum === 0 && !inv && !c?.gstAmount && ((b as any)?.otaName === 'MakeMyTrip' || (b as any)?.otaName === 'MMT')) {
        gstDisplay = 'MMT';
      } else {
        gstDisplay = gstNum;
      }
    }

    const totalRoom = r2(openingBalance + roomTariffNum + gstNum);
    const totalExtra = r2(foodAmt + waterBottleAmt + laundryAmt + anyOthersAmt);
    const grandTotal = r2(totalRoom + totalExtra);
    const taxableSubtotal = r2(roomTariffNum + totalExtra);

    // Room Payment Modes (Hybrid / Split Payment Aware across checkin.payments, invoice.paymentHistory, invoice.paymentDetails, booking.payments)
    // UI-BUG-02: Separate SELECTED-DAY cash/UPI/card inflows (for Col 15-18 & Daily Vault) from
    // CUMULATIVE stay receipts up through selectedDate (for Col 19 Balance Due), using actual payment date (never checkOutDate).
    let cashPay = 0;
    let upiPay = 0;
    let iciciPay = 0; // Card / Bank / Online (selectedDate inflow only)
    let priorRoomPaidBeforeStart = 0; // Cumulative stay receipts strictly BEFORE startYmd (for Carry-Forward Opening Balance)
    let cumulativeRoomPaid = 0; // Cumulative stay receipts on or before endYmd

    const fallbackPayDate = toLocalYmd(
      c?.checkInDate || b?.bookingDate || b?.checkInDate || inv?.dateCreated || ''
    );

    const normalizeModeBucket = (modeRaw: string): 'cash' | 'upi' | 'icici' =>
      normalizeCanonicalPayBucket(modeRaw);

    const addPaymentRecord = (modeRaw: string, amtRaw: number, payDateRaw?: string) => {
      const amt = r2(Number(amtRaw) || 0);
      if (amt === 0) return;
      const pYmd = toLocalYmd(payDateRaw || '') || fallbackPayDate;
      if (pYmd && pYmd < startYmd) {
        priorRoomPaidBeforeStart = r2(priorRoomPaidBeforeStart + amt);
      }
      // Cumulative stay payment includes any payment (or explicit refund) made on or before selectedDate
      if (!pYmd || pYmd <= endYmd) {
        cumulativeRoomPaid = r2(cumulativeRoomPaid + amt);
      }
      // Collection inflow/refund ONLY counts transactions actually recorded inside [startYmd, endYmd]
      if (pYmd && !inRange(pYmd)) return;
      const bucket = normalizeModeBucket(modeRaw);
      if (bucket === 'cash') cashPay = r2(cashPay + amt);
      else if (bucket === 'upi') upiPay = r2(upiPay + amt);
      else iciciPay = r2(iciciPay + amt);
    };

    // Canonical stay payment resolution (deduplicated strictly by source hierarchy + stable transaction ID;
    // never drops legitimate equal-value payments and never double-counts mirrored invoice/booking copies!)
    const canonicalPayments = collectCanonicalStayPayments({
      checkin: c,
      booking: b,
      primaryInvoice: inv,
      separateInvoices: row.separateInvoices || [],
      fallbackDate: fallbackPayDate,
    });

    if (canonicalPayments.length > 0) {
      canonicalPayments.forEach((sp) => addPaymentRecord(sp.mode, sp.amount, sp.date));
    } else {
      const pMode = String(c?.paymentMethod || b?.paymentMethod || inv?.paymentMethod || 'Cash');
      const splitMatches = Array.from(pMode.matchAll(/(Cash|UPI|Card|Bank(?:\s*Transfer)?|Online)\s*₹?\s*([\d.]+)/gi));
      if (splitMatches.length > 0) {
        splitMatches.forEach((m) => addPaymentRecord(m[1], Number(m[2]), fallbackPayDate));
      } else {
        const legacyCash = Number(c?.cashAmountPaid || 0);
        const legacyOnline = Number(c?.onlineAmountPaid || 0);
        if (legacyCash + legacyOnline > 0) {
          addPaymentRecord('Cash', legacyCash, fallbackPayDate);
          addPaymentRecord(
            pMode.toLowerCase().includes('card') || pMode.toLowerCase().includes('bank') ? pMode : 'UPI',
            legacyOnline,
            fallbackPayDate
          );
        } else {
          const paid = Number(
            inv?.paidAmount ?? inv?.amountPaid ?? Number(c?.advanceAmount || 0) ?? Number(b?.advanceAmount || 0)
          );
          addPaymentRecord(pMode, paid, fallbackPayDate);
        }
      }
    }

    const payCash = r2(cashPay + kitchenCash);
    const payUpi = r2(upiPay + kitchenUpi);
    const payIcici = r2(iciciPay + kitchenIcici);
    const totalPayment = r2(payCash + payUpi + payIcici);
    const cumulativeTotalPaid = r2(cumulativeRoomPaid + kitchenCash + kitchenUpi + kitchenIcici);

    // Running Carry-Forward Ledger:
    // On Day 2+ (checkInDate < startYmd), Room Tariff + prior days' extras are NOT re-billed;
    // yesterday's exact Balance Due carries forward into Column 6 (Opening Balance),
    // and only NEW extra services / payments recorded on [startYmd, endYmd] appear in today's columns.
    let effOpeningBalance = openingBalance;
    let effRoomTariff = roomTariffNum;
    let effGstNum = gstNum;
    let effGstDisplay: number | string = gstDisplay;
    let effFood = foodAmt;
    let effWater = waterBottleAmt;
    let effLaundry = laundryAmt;
    let effAnyOthers = anyOthersAmt;
    let effTotalRoom = totalRoom;
    let effTotalExtra = totalExtra;
    let effGrandTotal = grandTotal;
    let effTaxableSubtotal = taxableSubtotal;
    let effBalanceDue = Math.max(0, r2(grandTotal - cumulativeTotalPaid));

    if (isCarryForwardDay) {
      if (!isImmutableFinalInvoice) {
        const billBeforeStart = buildFilteredBillAtCutoff(startYmd, false);
        const billUpToEnd = buildFilteredBillAtCutoff(endYmd, true);
        const priorGross = r2(openingBalance + billBeforeStart.bill.grandTotal);
        const upToEndGross = r2(openingBalance + billUpToEnd.bill.grandTotal);

        effOpeningBalance = Math.max(0, r2(priorGross - priorRoomPaidBeforeStart));
        effRoomTariff = 0;

        const newFoodRoomBilled = Math.max(0, r2(billUpToEnd.bill.totalsByKind.food - billBeforeStart.bill.totalsByKind.food));
        const newWater = Math.max(0, r2(billUpToEnd.bill.totalsByKind.water - billBeforeStart.bill.totalsByKind.water));
        const newLaundry = Math.max(0, r2(billUpToEnd.bill.totalsByKind.laundry - billBeforeStart.bill.totalsByKind.laundry));
        const priorOthers = r2(
          billBeforeStart.bill.totalsByKind.service +
            billBeforeStart.bill.totalsByKind.other +
            billBeforeStart.bill.totalsByKind.fine
        );
        const endOthers = r2(
          billUpToEnd.bill.totalsByKind.service +
            billUpToEnd.bill.totalsByKind.other +
            billUpToEnd.bill.totalsByKind.fine
        );
        const newOthers = Math.max(0, r2(endOthers - priorOthers));
        const newRoomBilledExtrasPreTax = r2(newFoodRoomBilled + newWater + newLaundry + newOthers);
        const newRoomBilledTax = Math.max(0, r2((upToEndGross - priorGross) - newRoomBilledExtrasPreTax));

        effFood = r2(newFoodRoomBilled + counterPaidFoodPreTax);
        effWater = newWater;
        effLaundry = newLaundry;
        effAnyOthers = newOthers;
        effGstNum = r2(newRoomBilledTax + counterPaidFoodTax);
        effGstDisplay = effGstNum;
      } else {
        const todayCounterFoodGross = r2(counterPaidFoodPreTax + counterPaidFoodTax);
        const priorGross = Math.max(0, r2(grandTotal - todayCounterFoodGross));
        effOpeningBalance = Math.max(0, r2(priorGross - priorRoomPaidBeforeStart));
        effRoomTariff = 0;
        effFood = counterPaidFoodPreTax;
        effWater = 0;
        effLaundry = 0;
        effAnyOthers = 0;
        effGstNum = counterPaidFoodTax;
        effGstDisplay = effGstNum;
      }
      effTotalRoom = r2(effOpeningBalance + effRoomTariff + effGstNum);
      effTotalExtra = r2(effFood + effWater + effLaundry + effAnyOthers);
      effGrandTotal = r2(effTotalRoom + effTotalExtra);
      effTaxableSubtotal = r2(effRoomTariff + effTotalExtra);
      effBalanceDue = Math.max(0, r2(effGrandTotal - totalPayment));
    }

    const bookingStatus = String(b?.status || '').toLowerCase().replace(/[\s_-]/g, '');
    const checkedOutYmd =
      toLocalYmd(c?.checkedOutDateTime) ||
      (c?.checkedOutBy ? toLocalYmd(row.checkOutDate) : '') ||
      (!c && (bookingStatus === 'checkedout' || bookingStatus === 'completed' || inv)
        ? toLocalYmd(inv?.dateCreated) || toLocalYmd(row.checkOutDate)
        : '');
    const stayDays = computeStayDaysLeft({
      reportYmd: endYmd,
      checkInYmd: toLocalYmd(row.checkInDate),
      checkOutYmd: toLocalYmd(row.checkOutDate),
      checkedOutYmd,
    });

    // Exclude fully-settled historical stays on carry-forward days (0 opening, 0 new charges, 0 payments, not staying)
    const isStillStaying = stayDays.status === 'staying';
    if (
      isCarryForwardDay &&
      effOpeningBalance <= 0.01 &&
      effRoomTariff === 0 &&
      effGstNum === 0 &&
      effTotalExtra === 0 &&
      totalPayment === 0 &&
      !isStillStaying &&
      !inRange(checkedOutYmd)
    ) {
      return null;
    }

    const checkinTarget: GuestCheckIn | null =
      c ||
      (b
        ? ({
            id: b.id,
            guestName: b.guestName,
            mobile: b.mobile || '',
            roomNumber: b.roomNumber || roomNumber,
            roomType: b.roomType || 'Standard',
            roomRate:
              Number(b.bookedRooms?.[0]?.rate) ||
              Math.round((Number(baseRoomTariff || roomTariffNum) || 0) / Math.max(1, Number(nights) || 1)) ||
              2000,
            checkInDate: b.checkInDate,
            checkOutDate: b.checkOutDate,
            advanceAmount: Number(b.advanceAmount) || 0,
            paymentMethod: b.paymentMethod || 'Cash',
            discount,
            totalAmount: effGrandTotal,
            pendingAmount: effBalanceDue,
            checkedOutDateTime: inv?.dateCreated || b.checkOutDate,
          } as GuestCheckIn)
        : null);

    return {
      no: idx + 1,
      guestName,
      roomNumber,
      nights,
      daysLeft: stayDays.daysLeft as number | null,
      stayStatus: stayDays.status as StayDaysLeftStatus | null,
      openingBalance: effOpeningBalance,
      roomTariff: effRoomTariff,
      roomRatePerNight: effRoomTariff > 0 ? r2(effRoomTariff / Math.max(1, nights)) : 0,
      gst: effGstDisplay,
      totalRoom: effTotalRoom,
      food: effFood,
      waterBottle: effWater,
      laundry: effLaundry,
      anyOthers: effAnyOthers,
      totalExtra: effTotalExtra,
      grandTotal: effGrandTotal,
      cash: payCash,
      upi: payUpi,
      icici: payIcici,
      totalPayment,
      balanceDue: effBalanceDue,
      // Detailed components for audit transparency & tooltips
      baseRoomTariff: isCarryForwardDay ? 0 : baseRoomTariff,
      extraBed: isCarryForwardDay ? 0 : extraBed,
      extraPerson: isCarryForwardDay ? 0 : extraPerson,
      earlyCheckIn: isCarryForwardDay ? 0 : earlyCheckIn,
      lateCheckOut: isCarryForwardDay ? 0 : lateCheckOut,
      discount: isCarryForwardDay ? 0 : discount,
      taxableSubtotal: effTaxableSubtotal,
      kitchenUpi,
      kitchenCash,
      kitchenDue,
      totalFoodAmt: effFood,
      checkinTarget,
    };
  }).filter((r): r is NonNullable<typeof r> => r !== null);

  // 5. Append any walk-in / non-room food orders on the selected date so no food sales are omitted
  const unallocatedOrders = ordersOnDate.filter(
    (o) => !allMatchedOrderIds.has(String(o.id || (o as any)._id))
  );

  unallocatedOrders.forEach((o) => {
    const grossAmt = r2(Number(o.grandTotal ?? (o as any).totalAmount ?? (o as any).total ?? (o as any).subtotal ?? 0));
    if (grossAmt <= 0) return;
    const taxAmt = r2(Number(o.taxAmount ?? (o as any).gstAmount ?? 0));
    const foodPreTax = r2(Math.max(0, grossAmt - taxAmt));

    const pMethod = String(o.paymentMethod || '').toLowerCase();
    const pStatus = String(o.paymentStatus || '').toLowerCase();
    const isPaid = (o as any).isPaid === true || pStatus === 'paid';
    let kUpi = 0;
    let kCash = 0;
    let kIcici = 0;
    let kDue = 0;
    const orderSplits = Array.isArray((o as any).payments) && (o as any).payments.length > 0
      ? (o as any).payments
      : Array.isArray((o as any).splitPayments)
      ? (o as any).splitPayments
      : [];
    if (!isPaid || pMethod.includes('due') || pMethod.includes('room') || pMethod.includes('credit')) {
      kDue = grossAmt;
    } else if (orderSplits.length > 0) {
      orderSplits.forEach((sp: any) => {
        const amt = r2(Number(sp?.amount || 0));
        if (amt <= 0) return;
        const m = String(sp?.method || sp?.paymentMethod || '').toLowerCase();
        if (m.includes('advance')) return; // Do not misclassify Advance Deposit as UPI
        if (m.includes('cash')) kCash = r2(kCash + amt);
        else if (m.includes('card') || m.includes('bank') || m.includes('icici')) kIcici = r2(kIcici + amt);
        else kUpi = r2(kUpi + amt);
      });
    } else if (pMethod.includes('cash')) {
      kCash = grossAmt;
    } else if (pMethod.includes('card') || pMethod.includes('bank') || pMethod.includes('icici')) {
      kIcici = grossAmt;
    } else {
      kUpi = grossAmt;
    }

    processed.push({
      no: processed.length + 1,
      guestName: String(o.guestName || `WALK-IN FOOD (${o.orderType || 'KITCHEN'})`).toUpperCase(),
      roomNumber: o.roomNumber ? String(o.roomNumber) : o.tableNo ? `TBL ${o.tableNo}` : 'KITCHEN',
      nights: 0,
      daysLeft: null as number | null,
      stayStatus: null as StayDaysLeftStatus | null,
      openingBalance: 0,
      roomTariff: 0,
      roomRatePerNight: 0,
      gst: taxAmt,
      totalRoom: taxAmt,
      food: foodPreTax,
      waterBottle: 0,
      laundry: 0,
      anyOthers: 0,
      totalExtra: foodPreTax,
      grandTotal: r2(foodPreTax + taxAmt),
      cash: kCash,
      upi: kUpi,
      icici: kIcici,
      totalPayment: r2(kCash + kUpi + kIcici),
      balanceDue: !isPaid ? grossAmt : 0,
      baseRoomTariff: 0,
      extraBed: 0,
      extraPerson: 0,
      earlyCheckIn: 0,
      lateCheckOut: 0,
      discount: 0,
      taxableSubtotal: foodPreTax,
      kitchenUpi: kUpi,
      kitchenCash: kCash,
      kitchenDue: kDue,
      totalFoodAmt: foodPreTax,
      checkinTarget: null,
    });
  });

  // 5B. Append POS Advance Food Booking hybrid payments collected on selectedDate
  // Skip bookings already converted to a POS Order to prevent double-counting with Section 5!
  (posAdvanceBookings || []).forEach((adv) => {
    if (!adv || adv.status === 'Cancelled' || adv.convertedPosOrderId || String(adv.status || '').toLowerCase() === 'converted') return;
    const rawSplits = Array.isArray(adv.payments) && adv.payments.length > 0
      ? adv.payments
      : Number(adv.advanceAmount || 0) > 0
      ? [
          {
            id: `adv-leg-${adv.id}`,
            method: adv.paymentMethod || 'Cash',
            amount: r2(Number(adv.advanceAmount || 0)),
            date: adv.bookingDate || adv.eventDate || '',
          },
        ]
      : [];
    const todaySplits = rawSplits.filter((p) => inRange(toLocalYmd(p.date || adv.bookingDate)) && Number(p.amount) > 0);
    if (todaySplits.length === 0) return;

    let advCash = 0;
    let advUpi = 0;
    let advIcici = 0;
    todaySplits.forEach((sp) => {
      const amt = r2(Number(sp.amount || 0));
      const m = String(sp.method || '').toLowerCase();
      if (m.includes('cash')) advCash = r2(advCash + amt);
      else if (m.includes('card') || m.includes('bank') || m.includes('icici')) advIcici = r2(advIcici + amt);
      else advUpi = r2(advUpi + amt);
    });
    const collectedToday = r2(advCash + advUpi + advIcici);
    if (collectedToday <= 0) return;

    // Avoid repeating full totalAmount/gstAmount across multi-day installment dates
    const primaryBookingYmd = toLocalYmd(adv.bookingDate || adv.eventDate || '');
    const isPrimaryDate = !primaryBookingYmd || inRange(primaryBookingYmd);
    const totalAdvVal = isPrimaryDate ? r2(Number(adv.totalAmount || collectedToday)) : collectedToday;
    const gstAmt = isPrimaryDate ? r2(Number(adv.gstAmount || 0)) : 0;
    const foodPreTax = r2(Math.max(0, totalAdvVal - gstAmt));
    const balDue = isPrimaryDate ? r2(Number(adv.balanceAmount || 0)) : 0;

    processed.push({
      no: processed.length + 1,
      guestName: `${String(adv.guestOrGroupName || 'ADVANCE FOOD').toUpperCase()} (${adv.bookingNumber})`,
      roomNumber: adv.tableNumber ? `TBL ${adv.tableNumber}` : 'ADV FOOD',
      nights: 0,
      daysLeft: null as number | null,
      stayStatus: null as StayDaysLeftStatus | null,
      openingBalance: 0,
      roomTariff: 0,
      roomRatePerNight: 0,
      gst: gstAmt,
      totalRoom: gstAmt,
      food: foodPreTax,
      waterBottle: 0,
      laundry: 0,
      anyOthers: 0,
      totalExtra: foodPreTax,
      grandTotal: totalAdvVal,
      cash: advCash,
      upi: advUpi,
      icici: advIcici,
      totalPayment: collectedToday,
      balanceDue: balDue,
      baseRoomTariff: 0,
      extraBed: 0,
      extraPerson: 0,
      earlyCheckIn: 0,
      lateCheckOut: 0,
      discount: 0,
      taxableSubtotal: foodPreTax,
      kitchenUpi: advUpi,
      kitchenCash: advCash,
      kitchenDue: balDue,
      totalFoodAmt: foodPreTax,
      checkinTarget: null,
    });
  });

  // Re-index row numbers
  processed.forEach((p, i) => {
    p.no = i + 1;
  });

  const filteredRows = !searchTerm.trim()
    ? processed
    : processed.filter((r) => {
        const term = searchTerm.toLowerCase();
        return r.guestName.toLowerCase().includes(term) || String(r.roomNumber).toLowerCase().includes(term);
      });

  // Cash Expenses on selected date (only PAID physical cash / petty cash leaves the drawer)
  const dailyExpenses = expenses.filter((e) => {
    const eDate = toLocalYmd((e as any).paidDate || e.date || (e as any).createdAt || '');
    if (!inRange(eDate)) return false;
    if (String((e as any).approvalStatus || (e as any).status || '').toLowerCase() === 'rejected') return false;
    const paySt = String((e as any).paymentStatus || '').toLowerCase();
    if (paySt === 'unpaid' || paySt === 'pending / payable') return false;
    return isCashModeStr((e as any).paymentMethod || (e as any).paymentMode || (e as any).paymentSource);
  });

  const totalExpenseAmt = r2(dailyExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0));

  // Auto-calculated Cash Taken by Owner (strictly physical Cash from CashHandovers + Cash Owner Withdrawals on selectedDate)
  let handoverSum = 0;
  (handovers || []).forEach((h) => {
    if (!inRange(toLocalYmd(h.date))) return;
    const st = String((h as any).status || '').toLowerCase();
    if (st === 'cancelled' || st === 'rejected') return;
    // Never mix UPI / Card / Bank transfers into physical cash handovers
    const method = (h as any).paymentMethod || (h as any).paymentMode;
    if (method && !isCashModeStr(method)) return;
    handoverSum += Number(h.amount) || 0;
  });
  (ownerPayments || []).forEach((op) => {
    if (!inRange(toLocalYmd(op.date))) return;
    if (op.status === 'Cancelled') return;
    if (isCapitalContributionPayment(op)) return;
    if (isCashModeStr(op.paymentMethod || (op as any).paymentMode)) {
      handoverSum += Number(op.amount) || 0;
    }
  });
  const autoOwnerHandover = r2(handoverSum);

  // Table Column Totals
  let tOpeningBalance = 0;
  let tRoomTariff = 0;
  let tGst = 0;
  let tTotalRoom = 0;
  let tFood = 0;
  let tWaterBottle = 0;
  let tLaundry = 0;
  let tAnyOthers = 0;
  let tTotalExtra = 0;
  let tGrandTotal = 0;
  let tCash = 0;
  let tUpi = 0;
  let tIcici = 0;
  let tTotalPayment = 0;
  let tBalanceDue = 0;
  let tTaxableSubtotal = 0;
  let tExtraPerson = 0;
  let tExtraBed = 0;
  let tEarlyCheckIn = 0;
  let tKitchenUpi = 0;
  let tKitchenCash = 0;
  let tKitchenDue = 0;
  let tTotalFoodAmt = 0;

  filteredRows.forEach((r) => {
    tOpeningBalance = r2(tOpeningBalance + (Number(r.openingBalance) || 0));
    tRoomTariff = r2(tRoomTariff + (Number(r.roomTariff) || 0));
    if (typeof r.gst === 'number') tGst = r2(tGst + r.gst);
    tTotalRoom = r2(tTotalRoom + (Number(r.totalRoom) || 0));
    tFood = r2(tFood + (Number(r.food) || 0));
    tWaterBottle = r2(tWaterBottle + (Number(r.waterBottle) || 0));
    tLaundry = r2(tLaundry + (Number(r.laundry) || 0));
    tAnyOthers = r2(tAnyOthers + (Number(r.anyOthers) || 0));
    tTotalExtra = r2(tTotalExtra + (Number(r.totalExtra) || 0));
    tGrandTotal = r2(tGrandTotal + (Number(r.grandTotal) || 0));
    tCash = r2(tCash + (Number(r.cash) || 0));
    tUpi = r2(tUpi + (Number(r.upi) || 0));
    tIcici = r2(tIcici + (Number(r.icici) || 0));
    tTotalPayment = r2(tTotalPayment + (Number(r.totalPayment) || 0));
    tBalanceDue = r2(tBalanceDue + (Number(r.balanceDue) || 0));
    tTaxableSubtotal = r2(tTaxableSubtotal + (Number(r.taxableSubtotal) || 0));
    tExtraPerson = r2(tExtraPerson + (Number(r.extraPerson) || 0));
    tExtraBed = r2(tExtraBed + (Number(r.extraBed) || 0));
    tEarlyCheckIn = r2(tEarlyCheckIn + (Number(r.earlyCheckIn) || 0));
    tKitchenUpi = r2(tKitchenUpi + (Number(r.kitchenUpi) || 0));
    tKitchenCash = r2(tKitchenCash + (Number(r.kitchenCash) || 0));
    tKitchenDue = r2(tKitchenDue + (Number(r.kitchenDue) || 0));
    tTotalFoodAmt = r2(tTotalFoodAmt + (Number(r.totalFoodAmt || r.food) || 0));
  });

  return {
    reportRows: filteredRows,
    dailyExpenses,
    totalExpenseAmt,
    autoOwnerHandover,
    totals: {
      openingBalance: tOpeningBalance,
      roomTariff: tRoomTariff,
      gst: tGst,
      totalRoom: tTotalRoom,
      food: tFood,
      waterBottle: tWaterBottle,
      laundry: tLaundry,
      anyOthers: tAnyOthers,
      totalExtra: tTotalExtra,
      grandTotal: tGrandTotal,
      cash: tCash,
      upi: tUpi,
      icici: tIcici,
      totalPayment: tTotalPayment,
      balanceDue: tBalanceDue,
      taxableSubtotal: tTaxableSubtotal,
      extraPerson: tExtraPerson,
      extraBed: tExtraBed,
      earlyCheckIn: tEarlyCheckIn,
      kitchenUpi: tKitchenUpi,
      kitchenCash: tKitchenCash,
      kitchenDue: tKitchenDue,
      totalFoodAmt: tTotalFoodAmt,
    },
  };
}

/**
 * Authoritative cross-device Opening Cash Carry-Forward (BUG-P2-08).
 * Never depends on browser localStorage and NEVER mixes UPI/Card/Bank into physical Cash.
 *
 * Strategy:
 * 1. Anchor to the latest DailyClosingRecord in DB strictly before `selectedDate` (if any),
 *    using its `closingCashActual ?? closingCashSystem`.
 * 2. Roll forward strictly physical Cash net delta (+ Cash Payments - Cash Expenses - Cash Handovers/Owner Cash Withdrawals)
 *    for every transaction date strictly after the anchor closing date and strictly before `selectedDate`.
 */
export function computeAuthoritativeOpeningCash(params: {
  selectedDate: string;
  dailyClosings?: DailyClosingRecord[];
  bookings?: Booking[];
  checkins?: GuestCheckIn[];
  invoices?: Invoice[];
  posOrders?: PosOrder[];
  posAdvanceBookings?: FoodAdvanceBooking[];
  expenses?: Expense[];
  handovers?: CashHandover[];
  ownerPayments?: OwnerDirectorPayment[];
}): {
  openingCash: number;
  anchorDate: string | null;
  anchorClosingCash: number;
  rolledCashIn: number;
  rolledCashOut: number;
} {
  const {
    selectedDate,
    dailyClosings = [],
    bookings = [],
    checkins = [],
    invoices = [],
    posOrders = [],
    expenses = [],
    handovers = [],
    ownerPayments = [],
  } = params;

  let anchorDate: string | null = null;
  let anchorClosingCash = 0;

  // 1. Find latest DB DailyClosingRecord strictly before selectedDate
  const priorClosings = (dailyClosings || [])
    .filter((dc) => {
      const d = toLocalYmd(dc?.date);
      return Boolean(d && d < selectedDate);
    })
    .sort((a, b) => toLocalYmd(b.date).localeCompare(toLocalYmd(a.date)));

  if (priorClosings.length > 0) {
    const latest = priorClosings[0];
    const val = Number(latest.closingCashActual ?? latest.closingCashSystem ?? 0);
    if (Number.isFinite(val)) {
      anchorDate = toLocalYmd(latest.date);
      anchorClosingCash = r2(val);
    }
  }

  const inRollWindow = (ymd: string): boolean => {
    if (!ymd || ymd >= selectedDate) return false;
    if (anchorDate && ymd <= anchorDate) return false;
    return true;
  };

  // 2. Roll forward strictly physical Cash receipts using the canonical per-stay payment resolver
  //    (deduplicated strictly by stay + stable transaction ID — never by amount, preserving equal-value cash payments!)
  let rolledCashIn = 0;
  const seenCashPayIds = new Set<string>();

  const recordRolledCash = (idRaw: any, modeRaw: any, amtRaw: any, dateRaw: any) => {
    const amt = r2(Number(amtRaw) || 0);
    if (amt === 0) return;
    if (!isCashModeStr(String(modeRaw || ''))) return;
    const ymd = toLocalYmd(String(dateRaw || ''));
    if (!inRollWindow(ymd)) return;
    const pid = String(idRaw || '').trim();
    if (pid && seenCashPayIds.has(pid)) return;
    if (pid) seenCashPayIds.add(pid);
    rolledCashIn = r2(rolledCashIn + amt);
  };

  // Group checkins, active invoices, and bookings by stay identity so each stay runs through collectCanonicalStayPayments ONCE
  type StayBundle = {
    checkin?: GuestCheckIn;
    booking?: Booking;
    primaryInvoice?: Invoice;
    separateInvoices: Invoice[];
  };
  const stayBundles = new Map<string, StayBundle>();
  const getOrCreateBundle = (key: string): StayBundle => {
    let b = stayBundles.get(key);
    if (!b) {
      b = { separateInvoices: [] };
      stayBundles.set(key, b);
    }
    return b;
  };
  const normStayKey = (id?: string, room?: string, guest?: string) =>
    String(id || '').trim() || `${String(room || '').trim()}_${String(guest || '').trim().toLowerCase()}`;

  (checkins || []).forEach((c) => {
    const key = normStayKey(c.bookingId || c.id, c.roomNumber, c.guestName);
    getOrCreateBundle(key).checkin = c;
  });

  (invoices || []).forEach((inv) => {
    if (!isActiveFinancialInvoice(inv) || (inv as any).banquetBookingId) return;
    const key = normStayKey(inv.bookingId || inv.checkInId, inv.roomNumber, inv.guestName);
    const bundle = getOrCreateBundle(key);
    const isSep = Boolean(
      inv.isSeparateInvoice ||
        String(inv.id || '').startsWith('INV-SEP-') ||
        String((inv as any).invoiceScope || '').toLowerCase() === 'food_only' ||
        String(inv.invoiceNumber || '').toUpperCase().endsWith('-F')
    );
    if (isSep) {
      if (!bundle.separateInvoices.some((s) => s.id === inv.id)) {
        bundle.separateInvoices.push(inv);
      }
    } else {
      bundle.primaryInvoice = inv;
    }
  });

  (bookings || []).forEach((b) => {
    const bStLower = String(b?.status || '').toLowerCase().trim();
    if (
      !b ||
      bStLower === 'cancelled' ||
      bStLower === 'waiting' ||
      bStLower === 'waitlist' ||
      bStLower === 'draft' ||
      bStLower === 'no-show'
    ) {
      return;
    }
    const key = normStayKey(b.id, b.roomNumber, b.guestName);
    getOrCreateBundle(key).booking = b;
  });

  stayBundles.forEach((bundle, stayKey) => {
    const canonical = collectCanonicalStayPayments({
      checkin: bundle.checkin,
      booking: bundle.booking,
      primaryInvoice: bundle.primaryInvoice,
      separateInvoices: bundle.separateInvoices,
    });
    if (canonical.length > 0) {
      canonical.forEach((tx) => {
        if (tx.modeBucket === 'cash') {
          recordRolledCash(tx.id, tx.mode, tx.amount, tx.date);
        }
      });
    } else {
      // Legacy scalar fallback when no structured payments[] exists anywhere on this stay
      const c = bundle.checkin;
      const b = bundle.booking;
      if (c && Number(c.cashAmountPaid || 0) > 0) {
        recordRolledCash(`ci-cash-${stayKey}`, 'Cash', c.cashAmountPaid, c.checkInDate);
      } else if (c && Number(c.advanceAmount || 0) > 0 && isCashModeStr(c.paymentMethod)) {
        recordRolledCash(`ci-adv-${stayKey}`, c.paymentMethod, c.advanceAmount, c.checkInDate);
      } else if (b && Number(b.advanceAmount || 0) > 0 && isCashModeStr(b.paymentMethod)) {
        recordRolledCash(`bkg-adv-${stayKey}`, b.paymentMethod, b.advanceAmount, b.bookingDate || b.checkInDate);
      }
    }
  });

  // Counter-paid Cash POS food orders (excluding room-billed & cancelled/voided/held)
  (posOrders || []).forEach((o) => {
    const st = String(o?.status || '').toLowerCase();
    const kotSt = String((o as any)?.kotStatus || '').toLowerCase();
    if (st === 'cancelled' || st === 'voided' || st === 'held' || kotSt === 'cancelled' || (o as any)?.isHeld) return;
    const pm = String(o?.paymentMethod || '').toLowerCase();
    const ps = String(o?.paymentStatus || '').toLowerCase();
    const toRoom = (o as any)?.postToRoomBill === true || pm.includes('room');
    if (toRoom || !((o as any)?.isPaid === true || ps === 'paid')) return;
    const orderSplits = Array.isArray((o as any).payments) && (o as any).payments.length > 0
      ? (o as any).payments
      : Array.isArray((o as any).splitPayments)
      ? (o as any).splitPayments
      : [];
    if (orderSplits.length > 0) {
      orderSplits.forEach((sp: any, idx: number) => {
        const m = String(sp?.method || sp?.paymentMethod || '');
        if (isCashModeStr(m)) {
          recordRolledCash(sp?.id || `pos-${o.id}-sp-${idx}`, m, sp.amount, (o as any).date || (o as any).createdAt);
        }
      });
    } else if (pm.includes('cash')) {
      const gross = r2(Number(o.grandTotal ?? (o as any).totalAmount ?? 0));
      recordRolledCash(`pos-${o.id}`, 'Cash', gross, (o as any).date || (o as any).createdAt);
    }
  });

  // Food Advance Bookings cash deposits (non-converted, non-cancelled)
  (params.posAdvanceBookings || []).forEach((adv) => {
    if (!adv || adv.status === 'Cancelled' || adv.convertedPosOrderId || String(adv.status || '').toLowerCase() === 'converted') return;
    const rawSplits = Array.isArray(adv.payments) && adv.payments.length > 0
      ? adv.payments
      : Number(adv.advanceAmount || 0) > 0
      ? [{ id: `adv-cash-${adv.id}`, method: adv.paymentMethod || 'Cash', amount: r2(Number(adv.advanceAmount || 0)), date: adv.bookingDate || adv.eventDate || '' }]
      : [];
    rawSplits.forEach((sp: any, idx: number) => {
      if (isCashModeStr(sp?.method)) {
        recordRolledCash(sp?.id || `adv-${adv.id}-${idx}`, sp.method, sp.amount, sp.date || adv.bookingDate);
      }
    });
  });

  // 3. Roll forward strictly physical Cash outflows (Cash expenses + Cash handovers + Cash owner withdrawals)
  let rolledCashOut = 0;

  (expenses || []).forEach((e) => {
    const ymd = toLocalYmd((e as any)?.paidDate || e?.date || (e as any)?.createdAt || '');
    if (!inRollWindow(ymd)) return;
    if (String((e as any).approvalStatus || (e as any).status || '').toLowerCase() === 'rejected') return;
    const paySt = String((e as any).paymentStatus || '').toLowerCase();
    if (paySt === 'unpaid' || paySt === 'pending / payable') return;
    if (!isCashModeStr((e as any).paymentMethod || (e as any).paymentMode || (e as any).paymentSource)) return;
    rolledCashOut = r2(rolledCashOut + (Number(e.amount) || 0));
  });

  (handovers || []).forEach((h) => {
    const ymd = toLocalYmd(h?.date);
    if (!inRollWindow(ymd)) return;
    const st = String((h as any).status || '').toLowerCase();
    if (st === 'cancelled' || st === 'rejected') return;
    const method = (h as any).paymentMethod || (h as any).paymentMode;
    if (method && !isCashModeStr(method)) return;
    rolledCashOut = r2(rolledCashOut + (Number(h.amount) || 0));
  });

  (ownerPayments || []).forEach((op) => {
    const ymd = toLocalYmd(op?.date);
    if (!inRollWindow(ymd)) return;
    if (op.status === 'Cancelled' || isCapitalContributionPayment(op)) return;
    if (!isCashModeStr(op.paymentMethod || (op as any).paymentMode)) return;
    rolledCashOut = r2(rolledCashOut + (Number(op.amount) || 0));
  });

  const openingCash = r2(anchorClosingCash + rolledCashIn - rolledCashOut);

  return {
    openingCash,
    anchorDate,
    anchorClosingCash,
    rolledCashIn,
    rolledCashOut,
  };
}
