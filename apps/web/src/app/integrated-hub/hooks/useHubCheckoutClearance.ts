import { isValidEmailAddress } from '../../../features/notifications/bookingEmailService';
import { sendGuestInvoiceEmail, sendCheckoutThankYouEmail } from '../../../features/notifications/pmsEmailDispatcher';
import { BookingRecord, FinanceVoucherRecord, HousekeepingTask, InvoiceRecord, PaymentMethod, PaymentRecordItem, RoomAsset } from '@directstay/shared/types/hub';
import { getLocalTodayDateStr, resolveActualCheckOutDate } from '../../../shared/lib/formatters';
import { BillCharge, BillChargeKind, BillPayment, r2 } from '@directstay/shared/billing/billCalculator';
import { extractExplicitRoomTax } from '@directstay/shared/billing/dashboardRoomTax';
import { allocateInvoiceNumber, buildInvoiceRecord, buildStayBill, formatIstTime12h } from '@directstay/shared/billing/stayBilling';
import { getSettledFoodInvoiceSummaryForStay, isFoodSettlementPayment } from '@directstay/shared/billing/undoCheckoutLifecycle';
import { hasAuthSessionToken } from '../../../data/billingApi';
import { type Invoice, type FinanceVoucher, type HousekeepingCleaningLog } from '@directstay/shared/types/pms';
import { runAuthoritativeCheckoutClearance } from '../utils/checkoutClearanceAuthoritative';
import { applyCheckoutGuestEdits, type CheckoutGuestEdits } from '@directstay/shared/billing/checkoutGuestEdits';

export function useHubCheckoutClearance(ctx: any): any {
  const {
    setActiveTab,
    selectedHotelId,
    hotelName,
    hotelAddress,
    hotelGst,
    hotelPhone,
    hotelSettings,
    loggedInUser,
    appRooms,
    appBookings,
    appCheckins,
    appInvoices,
    appWaterBottles,
    appPosOrders,
    appVouchers,
    appLaundryOrders,
    appCleaningLogs,
    onUpdateInvoices,
    onUpdateVouchers,
    onUpdateCleaningLogs,
    billSettings,
    setInvoiceSubTab,
    bookings,
    setBookings,
    rooms,
    setRooms,
    setInvoices,
    setTasks,
    setVouchers,
    selectedBookingForDrawer,
    setSelectedBookingForDrawer,
    setCheckoutClearanceBooking,
    setInvoiceModalState,
    syncRoomsToDb,
    syncBookingsToDb,
    logAudit,
    findPrimaryInvoiceForBooking,
  } = ctx;

  const handleCompleteCheckoutClearance = async (payload: {
    bookingId: string;
    addedServices: BookingRecord['otherServices'];
    updatedDiscount: number;
    billableNightsOverride?: number;
    withGst?: boolean;
    roomRateIncludesGst?: boolean;
    updatedGstRate: number;
    paymentsToRecord: Array<{
      amount: number;
      method: PaymentMethod;
      referenceNo: string;
      notes: string;
      date?: string;
    }>;
    refundAmount: number;
    isFoodRoomSplitSettled?: boolean;
    /** Check-out date picked on the check-out screen (defaults to the actual check-out day). */
    checkOutDate?: string;
    /** Guest details corrected on the check-out screen (printed on the bill). */
    guestEdits?: CheckoutGuestEdits;
  }) => {
    const targetBkg = bookings.find((b) => b.id === payload.bookingId);
    if (!targetBkg) return;

    const todayStr = getLocalTodayDateStr();
    const nowTimeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const { effectiveCheckOutDate: autoCheckOutDate } = resolveActualCheckOutDate({
      checkInDate: targetBkg.checkInDate,
      plannedCheckOutDate: targetBkg.checkOutDate,
      isOpenStay: targetBkg.isOpenStay,
      actualDateStr: todayStr,
    });
    const effectiveCheckOutDate = String(payload.checkOutDate || autoCheckOutDate || '').slice(0, 10);
    const guestEdits: CheckoutGuestEdits = payload.guestEdits || {};

    const checkoutDate = effectiveCheckOutDate || todayStr;
    const newPaymentItems: PaymentRecordItem[] = payload.paymentsToRecord.map((p, idx) => ({
      id: `PAY-CO-${Date.now()}-${idx}`,
      bookingId: targetBkg.id,
      amount: r2(p.amount),
      paymentMethod: p.method,
      transactionId: p.referenceNo || `TXN-${Date.now()}`,
      date: p.date || checkoutDate,
      time: nowTimeStr,
      recordedBy: loggedInUser || 'Reception Desk',
      notes: p.notes,
    }));

    const existingPrimaryInv = findPrimaryInvoiceForBooking(targetBkg);
    const lockedExistingNoGst = existingPrimaryInv
      ? existingPrimaryInv.isWithoutGst === true ||
        (existingPrimaryInv.gstRate !== undefined && Number(existingPrimaryInv.gstRate) <= 0) ||
        (existingPrimaryInv.gstRate === undefined && Number(existingPrimaryInv.totalTax || 0) <= 0)
      : false;

    // The check-out screen opens on the GST mode of a bill that is already made. If staff pick another mode there,
    // the server re-issues that bill under a new number (the old one is marked Superseded).
    const effectiveGstEnabled =
      payload.withGst !== undefined
        ? payload.withGst
        : existingPrimaryInv
        ? !lockedExistingNoGst
        : Number(payload.updatedGstRate) > 0;

    // Map ONLY newly added checkout charges to BillCharge[] (never duplicating existingServices!)
    const existingIds = new Set((targetBkg.otherServices || []).map((s) => s.id));
    const trulyNewServices = (payload.addedServices || []).filter((s) => !existingIds.has(s.id)).map((s) => ({ ...s, dateTime: checkoutDate }));

    const additionalCharges: BillCharge[] = trulyNewServices.map((s) => {
      const sv = String(s.serviceType || '').toLowerCase();
      const d = String(s.description || '').toLowerCase();
      const kind: BillChargeKind =
        sv.includes('damage') || sv.includes('fine') || d.includes('fine')
          ? 'fine'
          : sv.includes('room service') || sv.includes('food')
          ? 'food'
          : sv.includes('laundry')
          ? 'laundry'
          : sv.includes('water')
          ? 'water'
          : sv.includes('extra bed')
          ? 'extra_bed'
          : d.includes('late check')
          ? 'late_checkout'
          : 'service';
      return {
        id: s.id,
        kind,
        description: s.description,
        amount: r2(s.amount),
        date: checkoutDate,
        roomNumber: s.roomNumber || targetBkg.roomNumbers[0] || '',
        sourceKey: `chk:${s.id}`,
      };
    });

    const additionalPayments: BillPayment[] = newPaymentItems.map((np) => ({
      id: np.id,
      amount: r2(np.amount),
      method: np.paymentMethod,
      date: np.date,
      reference: np.transactionId,
      note: np.notes,
    }));
    if (payload.refundAmount > 0) {
      additionalPayments.push({
        id: `REF-CO-${targetBkg.id}`,
        amount: -r2(payload.refundAmount),
        method: newPaymentItems[0]?.paymentMethod || 'Cash',
        date: checkoutDate,
        note: 'Checkout Excess Advance Refund',
      });
    }

    const rawAppBkg = appBookings.find((ab) => ab.id === targetBkg.id);
    const linkedCheckin = appCheckins.find(
      (c) =>
        c.id === targetBkg.id ||
        (c as any).bookingId === targetBkg.id ||
        c.id === targetBkg.bookingNo
    );

    const settledFoodForCo = getSettledFoodInvoiceSummaryForStay(appInvoices, [
      targetBkg.id,
      targetBkg.bookingNo,
      linkedCheckin?.id,
    ]);

    // Same as the check-out screen: the GST mode, check-out date and guest details picked there go on the stay
    // copies (a saved "rate includes GST" flag on the stay overrides the bill settings, and nights follow the dates).
    const forCheckout = <T,>(rec: T): T => {
      if (!rec) return rec;
      const next: any = { ...(rec as any), checkOutDate: effectiveCheckOutDate };
      if (payload.roomRateIncludesGst !== undefined) next.roomRateIncludesGst = payload.roomRateIncludesGst;
      applyCheckoutGuestEdits(guestEdits, next);
      return next as T;
    };
    const { folio, bill } = buildStayBill({
      booking: forCheckout(rawAppBkg || targetBkg),
      checkin: forCheckout(linkedCheckin || null),
      posOrders: appPosOrders,
      laundryOrders: appLaundryOrders,
      waterBottles: appWaterBottles,
      rooms: appRooms,
      settings:
        payload.roomRateIncludesGst !== undefined
          ? { ...billSettings, roomRateIncludesGst: payload.roomRateIncludesGst }
          : billSettings,
      additionalCharges,
      additionalPayments,
      gstEnabledOverride: effectiveGstEnabled,
      discountOverride: payload.updatedDiscount,
      ...(settledFoodForCo.hasSettledFoodInvoice
        ? {
            excludeFoodOrderNumbers: settledFoodForCo.billedPosOrderNumbers,
            excludeAllPriorFood: settledFoodForCo.billedPosOrderNumbers.length === 0,
            excludeFoodSettlementPayments: true,
            excludePaymentIds: settledFoodForCo.settledFoodPaymentIds,
          }
        : {}),
    });

    const roomSubtotal = r2(
      bill.legacy.roomCharges +
        bill.legacy.extraBedCharges +
        bill.legacy.extraPersonCharges +
        bill.legacy.earlyCheckInCharges +
        bill.legacy.lateCheckOutCharges
    );
    const updatedOtherServicesTotal = r2(bill.subtotal - roomSubtotal);

    // Never hardcode 'Fully Paid' when bill.balance > 0!
    const checkoutPayStatus: BookingRecord['paymentStatus'] =
      payload.refundAmount > 0 && bill.balance <= 0
        ? 'Refunded'
        : bill.paymentStatus === 'Paid'
        ? 'Fully Paid'
        : bill.paymentStatus;

    const safeRoomNums =
      folio.roomNumbers.length > 0
        ? folio.roomNumbers
        : Array.isArray(targetBkg.roomNumbers) && targetBkg.roomNumbers.length > 0
        ? targetBkg.roomNumbers
        : ['101'];

    const refundPaymentRecord: PaymentRecordItem[] =
      payload.refundAmount > 0
        ? [
            {
              id: `REF-CO-${targetBkg.id}`,
              bookingId: targetBkg.id,
              amount: -r2(payload.refundAmount),
              paymentMethod: newPaymentItems[0]?.paymentMethod || 'UPI',
              transactionId: `REF-${Date.now().toString().slice(-6)}`,
              date: checkoutDate,
              time: nowTimeStr,
              recordedBy: loggedInUser || 'Reception Desk',
              notes: 'Checkout excess advance refund',
            },
          ]
        : [];

    const updatedBooking: BookingRecord = {
      ...targetBkg,
      ...(guestEdits.guestName ? { customerName: guestEdits.guestName } : {}),
      ...(guestEdits.companyName !== undefined ? { companyName: guestEdits.companyName } : {}),
      ...(guestEdits.gstNumber !== undefined ? { companyGst: guestEdits.gstNumber } : {}),
      ...(guestEdits.address !== undefined ? { address: guestEdits.address } : {}),
      status: 'Checked Out',
      paymentStatus: checkoutPayStatus,
      isCheckedOut: true,
      isOpenStay: false,
      checkOutDate: effectiveCheckOutDate,
      checkOutTime: `${todayStr}, ${nowTimeStr}`,
      roomNumbers: safeRoomNums,
      nights: folio.nights,
      roomSubtotal,
      otherServices: [...trulyNewServices, ...(targetBkg.otherServices || [])],
      otherServicesTotal: updatedOtherServicesTotal,
      discountAmount: bill.discount,
      gstInvoice: bill.isGstInvoice,
      taxRate: bill.headlineGstRate,
      taxAmount: bill.totalTax,
      roomTaxAmount: extractExplicitRoomTax(bill.roomTax),
      totalPayable: bill.grandTotal,
      amountPaid: bill.receipts,
      dueAmount: bill.balance,
      refundAmount: r2(payload.refundAmount),
      payments: [...newPaymentItems, ...refundPaymentRecord, ...(targetBkg.payments || [])],
    };

    const nextBookings = bookings.map((b) => (b.id === updatedBooking.id ? updatedBooking : b));
    // The check-in copy saved with the bookings carries the corrected guest details too, so it agrees with
    // the bill and the server's check-out record.
    syncBookingsToDb(nextBookings, [], (c, b) => {
      if (b.id !== updatedBooking.id) return;
      applyCheckoutGuestEdits(guestEdits, c);
      if (folio.nights > 0) c.nights = folio.nights;
    });

    if (selectedBookingForDrawer?.id === updatedBooking.id) {
      setSelectedBookingForDrawer(updatedBooking);
    }

    // Allocate proper PREFIX/1014/2026-27 invoice number (preserving existing invoice's number if one already exists!)
    const resolvedInvId = existingPrimaryInv?.id || `INV-${Date.now()}`;
    const resolvedInvNumber =
      existingPrimaryInv?.invoiceNumber ||
      allocateInvoiceNumber(appInvoices, billSettings, new Date(), {
        series: bill.isGstInvoice ? 'GST' : 'NON_GST',
        gstEnabled: bill.isGstInvoice,
        isWithoutGst: !bill.isGstInvoice,
        hotelId: selectedHotelId,
      }).invoiceNumber;

    const effectivePayMethod: PaymentMethod =
      newPaymentItems[0]?.paymentMethod ||
      updatedBooking.payments[0]?.paymentMethod ||
      'UPI';

    const clearanceVouchers: FinanceVoucherRecord[] = newPaymentItems.map((np) => ({
      id: `VCH-${np.id}`,
      voucherNo: `RV-${Date.now().toString().slice(-5)}`,
      type: 'Receipt Voucher',
      date: np.date,
      partyName: `${updatedBooking.customerName} (Booking ${updatedBooking.bookingNo})`,
      category: 'Checkout Final Bill Settlement',
      amount: np.amount,
      paymentMethod: np.paymentMethod,
      referenceNo: np.transactionId,
      narration: np.notes || 'Checkout clearance payment',
      preparedBy: loggedInUser || 'Reception Desk',
      sourceType: 'booking_payment',
      sourceId: updatedBooking.id,
    }));
    const clearanceDbVouchers: FinanceVoucher[] = clearanceVouchers.map((nv) => ({
      id: nv.id,
      hotelId: selectedHotelId,
      voucherNumber: nv.voucherNo,
      voucherType: 'Receipt',
      date: nv.date,
      amount: nv.amount,
      paymentMode: (nv.paymentMethod as any) || 'Cash',
      partyName: nv.partyName,
      category: nv.category,
      referenceNumber: nv.referenceNo,
      description: nv.narration,
      createdBy: nv.preparedBy,
      ...({ sourceType: 'booking_payment', sourceId: updatedBooking.id } as any),
    }));

    if (hasAuthSessionToken()) {
      await runAuthoritativeCheckoutClearance({ effectiveCheckOutDate, setActiveTab, selectedHotelId, hotelSettings, billSettings, setInvoiceSubTab, setBookings, rooms, setRooms, setInvoices, setTasks, setVouchers, selectedBookingForDrawer, setSelectedBookingForDrawer, setCheckoutClearanceBooking, setInvoiceModalState, payload, targetBkg, todayStr, nowTimeStr, checkoutDate, existingPrimaryInv, effectiveGstEnabled, trulyNewServices, additionalCharges, additionalPayments, linkedCheckin, folio, bill, roomSubtotal, updatedOtherServicesTotal, safeRoomNums, updatedBooking, resolvedInvId, resolvedInvNumber, effectivePayMethod, clearanceVouchers, clearanceDbVouchers });
      return;
    }
    const newInvoiceRecord: InvoiceRecord = {
      id: resolvedInvId,
      invoiceNumber: resolvedInvNumber,
      bookingId: updatedBooking.id,
      bookingNo: updatedBooking.bookingNo,
      gstRate: bill.headlineGstRate,
      isWithoutGst: !bill.isGstInvoice,
      isSeparateInvoice: false,
      isFoodRoomSplitSettled: Boolean(payload.isFoodRoomSplitSettled),
      invoiceScope:
        updatedOtherServicesTotal > 0 ? 'Booking + Other Services' : 'Only Booking',
      customerName: updatedBooking.customerName,
      mobile: updatedBooking.mobile || '',
      companyName: updatedBooking.companyName,
      gstNumber: bill.isGstInvoice ? updatedBooking.companyGst : undefined,
      nationality: updatedBooking.nationality,
      comingFrom: updatedBooking.comingFrom,
      goingTo: updatedBooking.goingTo,
      tourNo: updatedBooking.tourNo || updatedBooking.voucherNumber,
      roomNumbers: safeRoomNums,
      checkInDateTime: updatedBooking.checkInDate,
      checkOutDateTime: updatedBooking.checkOutDate,
      bookedOnDateTime: updatedBooking.bookedOn || updatedBooking.checkInDate,
      nights: folio.nights,
      roomCharges: roomSubtotal,
      otherServicesCharges: updatedOtherServicesTotal,
      foodCharges: bill.legacy.foodCharges,
      waterCharges: bill.legacy.waterCharges,
      laundryCharges: bill.legacy.laundryCharges,
      serviceCharges: bill.legacy.serviceCharges,
      extraBedCharges: bill.legacy.extraBedCharges,
      extraPersonCharges: bill.legacy.extraPersonCharges,
      earlyCheckInCharges: bill.legacy.earlyCheckInCharges,
      lateCheckOutCharges: bill.legacy.lateCheckOutCharges,
      fineCharges: bill.legacy.fineCharges,
      otherCharges: r2(bill.legacy.otherCharges + bill.legacy.fineCharges),
      subtotal: bill.subtotal,
      discount: bill.discount,
      taxableAmount: bill.taxableAmount,
      cgst: bill.cgst,
      sgst: bill.sgst,
      totalTax: bill.totalTax,
      grandTotal: bill.grandTotal,
      amountPaid: bill.receipts,
      balanceDue: bill.balance,
      refundDue: bill.refundDue,
      paymentStatus: bill.paymentStatus,
      paymentMethod: effectivePayMethod,
      invoiceStatus: 'Finalized',
      isSuperseded: false,
      createdAt: existingPrimaryInv?.createdAt || checkoutDate,
      ledgerLines: bill.lines,
      taxRows: bill.taxRows,
      amountInWords: bill.amountInWords,
      billEngine: 'v2',
    };

    setInvoices((prev) =>
      existingPrimaryInv
        ? prev.map((inv) => (inv.id === existingPrimaryInv.id ? newInvoiceRecord : inv))
        : [newInvoiceRecord, ...prev]
    );

    if (onUpdateInvoices) {
      const nowCoIso = new Date().toISOString();
      const coTimeLabel = formatIstTime12h(nowCoIso);
      const coArrTime = String((linkedCheckin as any)?.arrivalTime || targetBkg.checkInTime || '').trim();
      const settledFoodPayIds = new Set(settledFoodForCo.settledFoodPaymentIds || []);
      const isRoomOnlyPostFood = Boolean(settledFoodForCo.hasSettledFoodInvoice && bill.legacy.foodCharges <= 0);
      const checkoutPaymentHistory = (updatedBooking.payments || [])
        .filter((p) => {
          if (!p || Number(p.amount) === 0) return false;
          if (isRoomOnlyPostFood && (settledFoodPayIds.has(String(p.id || '')) || isFoodSettlementPayment(p))) {
            return false;
          }
          return true;
        })
        .map((p) => ({
          id: p.id,
          amount: r2(p.amount),
          paymentMethod: String(p.paymentMethod || 'Cash') as any,
          date: String(p.date || checkoutDate).slice(0, 10),
          referenceNo: p.transactionId,
          notes: p.notes,
        }));

      const newAppInvoice = buildInvoiceRecord({
        id: resolvedInvId,
        invoiceNumber: resolvedInvNumber,
        hotelId: selectedHotelId,
        bookingId: updatedBooking.id,
        checkInId: linkedCheckin?.id,
        guestName: updatedBooking.customerName,
        guestMobile: updatedBooking.mobile,
        guestAddress: updatedBooking.address,
        companyName: updatedBooking.companyName,
        guestGstNumber: updatedBooking.companyGst,
        roomNumbers: safeRoomNums,
        checkInDate: updatedBooking.checkInDate,
        checkOutDate: updatedBooking.checkOutDate,
        nights: folio.nights,
        bill,
        paymentMethod: effectivePayMethod,
        isSeparateInvoice: false,
        invoiceScope:
          isRoomOnlyPostFood
            ? ('room_only' as any)
            : updatedOtherServicesTotal > 0
            ? 'Booking + Other Services'
            : 'Only Booking',
        dateCreated: existingPrimaryInv?.createdAt || checkoutDate,
        invoiceStatus: 'Finalized',
        extra: {
          bookingNo: updatedBooking.bookingNo,
          isFinalInvoice: true,
          ...(coArrTime ? { arrivalTime: coArrTime } : {}),
          ...(coTimeLabel ? { departureTime: coTimeLabel, checkOutTime: coTimeLabel } : {}),
          checkedOutDateTime: nowCoIso,
          ...(targetBkg.checkOutDate && targetBkg.checkOutDate !== updatedBooking.checkOutDate
            ? { plannedCheckOutDate: targetBkg.checkOutDate, isEarlyCheckOut: true }
            : {}),
          ...(updatedBooking.nationality ? { nationality: updatedBooking.nationality } : {}),
          ...(updatedBooking.comingFrom ? { comingFrom: updatedBooking.comingFrom } : {}),
          ...(updatedBooking.goingTo ? { goingTo: updatedBooking.goingTo } : {}),
          ...(updatedBooking.tourNo || updatedBooking.voucherNumber ? { tourNo: updatedBooking.tourNo || updatedBooking.voucherNumber, voucherNumber: updatedBooking.voucherNumber || updatedBooking.tourNo } : {}),
          isFoodRoomSplitSettled: Boolean(payload.isFoodRoomSplitSettled || isRoomOnlyPostFood),
          ...(checkoutPaymentHistory.length > 0 ? { paymentHistory: checkoutPaymentHistory } : {}),
        },
      }) as Invoice;

      // Preserve existing superseded/separate invoice history; replace only the provisional primary invoice if present
      const filteredPrev = appInvoices.filter(
        (inv) =>
          inv.id !== resolvedInvId &&
          !(
            inv.bookingId === updatedBooking.id &&
            !(inv as any).isSeparateInvoice &&
            !(inv as any).isSuperseded &&
            inv.invoiceStatus !== 'Superseded'
          )
      );
      onUpdateInvoices([newAppInvoice, ...filteredPrev]);
    }

    if (newPaymentItems.length > 0) {
      const newVouchers: FinanceVoucherRecord[] = newPaymentItems.map((np) => ({
        id: `VCH-${np.id}`,
        voucherNo: `RV-${Date.now().toString().slice(-5)}`,
        type: 'Receipt Voucher',
        date: np.date,
        partyName: `${updatedBooking.customerName} (Booking ${updatedBooking.bookingNo})`,
        category: 'Checkout Final Bill Settlement',
        amount: np.amount,
        paymentMethod: np.paymentMethod,
        referenceNo: np.transactionId,
        narration: np.notes || 'Checkout clearance payment',
        preparedBy: loggedInUser || 'Reception Desk',
        sourceType: 'booking_payment',
        sourceId: updatedBooking.id,
      }));
      setVouchers((prev) => [...newVouchers, ...prev]);
      if (onUpdateVouchers) {
        const dbVouchers: FinanceVoucher[] = newVouchers.map((nv) => ({
          id: nv.id,
          hotelId: selectedHotelId,
          voucherNumber: nv.voucherNo,
          voucherType: 'Receipt',
          date: nv.date,
          amount: nv.amount,
          paymentMode: (nv.paymentMethod as any) || 'Cash',
          partyName: nv.partyName,
          category: nv.category,
          referenceNumber: nv.referenceNo,
          description: nv.narration,
          createdBy: nv.preparedBy,
          ...({ sourceType: 'booking_payment', sourceId: updatedBooking.id } as any),
        }));
        onUpdateVouchers([...dbVouchers, ...appVouchers]);
      }
    }

    const shouldAutoDirty = hotelSettings?.autoMarkDirtyOnCheckout !== false;
    const nextRooms = rooms.map((rm) =>
      safeRoomNums.includes(rm.number)
        ? {
            ...rm,
            status: (shouldAutoDirty ? 'Dirty' : 'Available') as RoomAsset['status'],
            cleaningStatus: (shouldAutoDirty ? 'Dirty' : 'Clean') as RoomAsset['cleaningStatus'],
            housekeepingPriority: shouldAutoDirty ? ('High' as const) : rm.housekeepingPriority,
            housekeepingNotes: shouldAutoDirty
              ? `Post-Checkout Turnaround (${updatedBooking.customerName})`
              : rm.housekeepingNotes,
            currentBookingId: undefined,
            currentGuestName: undefined,
          }
        : rm
    );
    syncRoomsToDb(nextRooms);

    if (shouldAutoDirty) {
      const newAutoTasks: HousekeepingTask[] = safeRoomNums.map((rn) => {
        const rmObj = rooms.find((r) => r.number === rn);
        return {
          id: `HK-${Date.now()}-${rn}`,
          roomId: rmObj?.id || `rm-${rn}`,
          roomName: rmObj?.name || `Room ${rn}`,
          roomNumber: rn,
          category: rmObj?.category || 'Standard',
          floor: rmObj?.floor || '1st Floor',
          priority: 'High',
          notes: `Post-Checkout Turnaround Cleaning & Inspection for Booking ${updatedBooking.bookingNo} (${updatedBooking.customerName})`,
          description: `Post-Checkout Turnaround Cleaning & Inspection for Booking ${updatedBooking.bookingNo} (${updatedBooking.customerName})`,
          taskType: 'Cleaning',
          assignedTo: rmObj?.assignedStaff || 'Unassigned',
          timing: `${todayStr} ${nowTimeStr}`,
          status: 'Pending',
          checklist: [
            'Strip & replace bedsheets',
            'Sanitize bathroom & floor',
            'Inspect mini-bar & restock water bottles',
          ],
          autoCreatedFromBookingId: updatedBooking.id,
        };
      });

      setTasks((prev) => [...newAutoTasks, ...prev]);
      if (onUpdateCleaningLogs) {
        const newLogs: HousekeepingCleaningLog[] = newAutoTasks.map((t) => ({
          id: t.id,
          hotelId: selectedHotelId,
          roomNumber: t.roomNumber,
          category: t.category,
          floor: t.floor,
          priority: 'High',
          assignedStaff: t.assignedTo,
          assignedAt: `${todayStr} ${nowTimeStr}`,
          status: 'Pending',
          checklistCompleted: [],
          notes: t.description,
        }));
        onUpdateCleaningLogs([...newLogs, ...appCleaningLogs]);
      }
    }

    setCheckoutClearanceBooking(null);
    setSelectedBookingForDrawer(null);

    // Redirect directly to Invoice page and open the generated GST Invoice
    setActiveTab('invoice');
    setInvoiceSubTab('all');
    setInvoiceModalState({
      booking: updatedBooking,
      scope: 'Booking + Other Services',
      invoiceRecord: newInvoiceRecord,
    });

    logAudit(
      'Front Desk',
      'Guest Checked Out & Invoice Generated',
      `Completed checkout for ${updatedBooking.customerName} (Room ${safeRoomNums.join(', ')}). Generated Invoice ${resolvedInvNumber}, marked room Dirty & redirected to Invoice Center.`,
      'success'
    );

    // Auto-dispatch #6 Guest Tax Invoice Email & #9 Checkout Thank You Email (non-blocking)
    const guestEmail = String(updatedBooking.email || (linkedCheckin as any)?.email || '').trim();
    if (isValidEmailAddress(guestEmail)) {
      const resolvedHotelNm = hotelName || hotelSettings?.name || 'DirectStay Hotel';
      const resolvedHotelPh = hotelPhone || hotelSettings?.phone || '';
      const resolvedHotelAddr = hotelAddress || hotelSettings?.address || '';
      void sendGuestInvoiceEmail({
        hotelId: selectedHotelId,
        hotelName: resolvedHotelNm,
        hotelGstin: bill.isGstInvoice ? (hotelGst || hotelSettings?.gstNumber || '') : '',
        hotelAddress: resolvedHotelAddr,
        hotelPhone: resolvedHotelPh,
        guestName: updatedBooking.customerName,
        invoiceNumber: resolvedInvNumber,
        roomNumber: safeRoomNums.join(', '),
        checkInDate: updatedBooking.checkInDate,
        checkOutDate: updatedBooking.checkOutDate,
        tariffAmount: roomSubtotal,
        foodCharges: bill.legacy.foodCharges,
        otherCharges: r2(
          bill.legacy.waterCharges +
            bill.legacy.laundryCharges +
            bill.legacy.serviceCharges +
            bill.legacy.otherCharges +
            bill.legacy.fineCharges
        ),
        discount: bill.discount,
        cgst: bill.cgst,
        sgst: bill.sgst,
        totalAmount: bill.grandTotal,
        amountPaid: bill.receipts,
        balanceDue: bill.balance,
        isWithoutGst: !bill.isGstInvoice,
        paymentMode: effectivePayMethod,
        recipientEmail: guestEmail,
      });
      void sendCheckoutThankYouEmail({
        hotelId: selectedHotelId,
        bookingId: updatedBooking.id,
        hotelName: resolvedHotelNm,
        hotelPhone: resolvedHotelPh,
        hotelAddress: resolvedHotelAddr,
        guestName: updatedBooking.customerName,
        roomNumber: safeRoomNums.join(', '),
        checkInDate: updatedBooking.checkInDate,
        checkOutDate: updatedBooking.checkOutDate,
        invoiceNumber: resolvedInvNumber,
        totalAmount: bill.grandTotal,
        reviewUrl: String((hotelSettings as any)?.googleReviewUrl || ''),
        recipientEmail: guestEmail,
      });
    }
  };

  return {
    handleCompleteCheckoutClearance,
  };
}
