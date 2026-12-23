import { isValidEmailAddress } from '../../../features/notifications/bookingEmailService';
import { sendCheckInWelcomeEmail } from '../../../features/notifications/pmsEmailDispatcher';
import { BookingRecord, GuestPerson, InvoiceRecord, InvoiceScope, PaymentMethod, PaymentRecordItem, RoomAsset } from '@directstay/shared/types/hub';
import { BillCharge, r2 } from '@directstay/shared/billing/billCalculator';
import { extractExplicitRoomTax } from '@directstay/shared/billing/dashboardRoomTax';
import { allocateInvoiceNumber, buildInvoiceRecord, buildStayBill, reconcileScopedStayInvoice, ROOM_ONLY_CHARGE_KINDS } from '@directstay/shared/billing/stayBilling';
import { extractDetailedFoodLinesForStay } from '@directstay/shared/print/pdfDownload';
import { showToast } from '@directstay/shared/lib/toast';
import { callAuthoritativeBillingApi, generateIdempotencyKey, getClientKnownStateRevision, hasAuthSessionToken, publishAuthoritativeStatePatch } from '../../../data/billingApi';
import { type Invoice } from '@directstay/shared/types/pms';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function useHubSeparateInvoiceAndCheckin(ctx: any): any {
  const {
    selectedHotelId,
    hotelName,
    hotelAddress,
    hotelPhone,
    hotelSettings,
    loggedInUser,
    appRooms,
    appBookings,
    appCheckins,
    appInvoices,
    appWaterBottles,
    appPosOrders,
    appLaundryOrders,
    onUpdateInvoices,
    billSettings,
    bookings,
    setBookings,
    rooms,
    invoices,
    setInvoices,
    selectedBookingForDrawer,
    setSelectedBookingForDrawer,
    setCheckInBooking,
    setInvoiceModalState,
    syncRoomsToDb,
    syncBookingsToDb,
    logAudit,
    findPrimaryInvoiceForBooking,
  } = ctx;

  // Option A: Generate Official / Split-Scope Separate / Replacement Invoice without overlapping charges or phantom refunds
  const handleCreateSeparateInvoiceInHub = async (
    targetBkg: BookingRecord,
    scope: InvoiceScope,
    withGst: boolean,
    requestedGstRate: number,
    confirmedRefundAmount = 0
  ) => {
    void requestedGstRate;
    const todayStr = getTodayIst();
    const nowIso = new Date().toISOString();

    if (hasAuthSessionToken()) {
      try {
        const authRes = await callAuthoritativeBillingApi(
          '/api/billing/invoices/reissue',
          {
            action: 'scoped_reissue',
            hotelId: selectedHotelId,
            bookingId: targetBkg.id,
            scope,
            targetWithGst: withGst,
            confirmedRefundAmount,
          },
          {
            idempotencyKey: generateIdempotencyKey(`scp-${targetBkg.id}`),
            expectedRevision: getClientKnownStateRevision(),
          }
        );

        const srvInv = authRes?.invoice;
        const supIds = new Set<string>(Array.isArray(authRes?.supersededIds) ? authRes.supersededIds : []);
        const toHubInvoiceRecord = (srvInv: any, recScope: InvoiceScope): InvoiceRecord => ({
              id: srvInv.id,
              invoiceNumber: srvInv.invoiceNumber,
              bookingId: srvInv.bookingId || targetBkg.id,
              bookingNo: srvInv.bookingNo || targetBkg.bookingNo,
              gstRate: srvInv.gstRate ?? 0,
              isWithoutGst: Boolean(srvInv.isWithoutGst),
              isSeparateInvoice: Boolean(srvInv.isSeparateInvoice),
              isFoodRoomSplitSettled: Boolean(srvInv.isFoodRoomSplitSettled),
              parentInvoiceId: srvInv.parentInvoiceId,
              invoiceStatus: 'Finalized',
              isSuperseded: false,
              invoiceScope: recScope,
              rawInvoiceScope: srvInv.invoiceScope || recScope,
              customerName: srvInv.guestName || targetBkg.customerName,
              mobile: srvInv.guestMobile || targetBkg.mobile || '',
              companyName: srvInv.companyName || targetBkg.companyName,
              gstNumber: srvInv.guestGstNumber,
              roomNumbers: Array.isArray(srvInv.roomNumbers) ? srvInv.roomNumbers : targetBkg.roomNumbers,
              checkInDateTime: srvInv.checkInDate || targetBkg.checkInDate,
              checkOutDateTime: srvInv.checkOutDate || targetBkg.checkOutDate,
              bookedOnDateTime: targetBkg.bookedOn || targetBkg.checkInDate,
              nights: Number(srvInv.nights || 1),
              roomCharges: Number(srvInv.roomCharges || 0),
              otherServicesCharges: Number(srvInv.otherCharges || 0),
              foodCharges: Number(srvInv.foodCharges || 0),
              waterCharges: Number(srvInv.waterCharges || 0),
              laundryCharges: Number(srvInv.laundryCharges || 0),
              serviceCharges: Number(srvInv.serviceCharges || 0),
              extraBedCharges: Number(srvInv.extraBedCharges || 0),
              extraPersonCharges: Number(srvInv.extraPersonCharges || 0),
              earlyCheckInCharges: Number(srvInv.earlyCheckInCharges || 0),
              lateCheckOutCharges: Number(srvInv.lateCheckOutCharges || 0),
              fineCharges: Number(srvInv.fineCharges || 0),
              otherCharges: Number(srvInv.otherCharges || 0),
              subtotal: Number(srvInv.subtotal || 0),
              discount: Number(srvInv.discount || 0),
              taxableAmount: Number(srvInv.taxableAmount || 0),
              cgst: Number(srvInv.cgst || 0),
              sgst: Number(srvInv.sgst || 0),
              totalTax: Number(srvInv.taxAmount ?? srvInv.gst ?? 0),
              grandTotal: Number(srvInv.totalAmount ?? srvInv.finalAmount ?? 0),
              amountPaid: Number(srvInv.paidAmount ?? srvInv.amountPaid ?? 0),
              balanceDue: Number(srvInv.pendingAmount ?? 0),
              refundDue: 0,
              paymentStatus: (srvInv.paymentStatus as any) || 'Paid',
              paymentMethod: (srvInv.paymentMethod as any) || 'UPI',
              createdAt: srvInv.dateCreated || todayStr,
              ledgerLines: srvInv.ledgerLines,
              taxRows: srvInv.taxRows,
              amountInWords: srvInv.amountInWords,
              billEngine: 'v2',
            });
        const srvRec: InvoiceRecord | null = srvInv ? toHubInvoiceRecord(srvInv, scope) : null;
        // Room / services bill the server issued alongside a split re-issue, so the
        // other part of the stay is not left without a bill.
        const companionSrv = authRes?.companionInvoice;
        const companionRec: InvoiceRecord | null = companionSrv
          ? toHubInvoiceRecord(
              companionSrv,
              (companionSrv.invoiceScope as InvoiceScope) ||
                (scope === 'Only Other Services' ? 'Only Booking' : 'Only Other Services')
            )
          : null;

        if (srvRec) {
          setInvoices((prev) => [
            srvRec,
            ...(companionRec ? [companionRec] : []),
            ...prev.map((inv) =>
              supIds.has(inv.id)
                ? {
                    ...inv,
                    invoiceStatus: 'Superseded' as const,
                    isSuperseded: true,
                    supersededByInvoiceId: srvRec.id,
                    supersededByInvoiceNumber: srvRec.invoiceNumber,
                    supersededAt: nowIso,
                  }
                : inv
            ),
          ]);
        }

        const matchedSrvBkg = Array.isArray(authRes?.bookings)
          ? authRes.bookings.find((b: any) => b && b.id === targetBkg.id)
          : null;
        const nextModalBkg: BookingRecord = matchedSrvBkg
          ? {
              ...targetBkg,
              gstInvoice: Boolean(matchedSrvBkg.gstInvoice ?? !srvInv?.isWithoutGst),
              taxRate: Number(matchedSrvBkg.taxRate ?? matchedSrvBkg.gstRate ?? srvInv?.gstRate ?? targetBkg.taxRate),
              taxAmount: Number(matchedSrvBkg.taxAmount ?? srvInv?.taxAmount ?? targetBkg.taxAmount),
              totalPayable: Number(matchedSrvBkg.totalPayable ?? matchedSrvBkg.totalAmount ?? targetBkg.totalPayable),
              amountPaid: Number(matchedSrvBkg.amountPaid ?? targetBkg.amountPaid),
              dueAmount: Number(matchedSrvBkg.dueAmount ?? targetBkg.dueAmount),
            }
          : targetBkg;

        setBookings((prev) => prev.map((b) => (b.id === nextModalBkg.id ? nextModalBkg : b)));

        publishAuthoritativeStatePatch({
          hotelId: selectedHotelId,
          stateRevision: authRes.stateRevision,
          mergeMode: authRes.mergeMode,
          invoices: authRes.invoices,
          bookings: authRes.bookings,
          checkins: authRes.checkins,
          vouchers: authRes.vouchers,
          auditLogs: authRes.auditLogs,
        });

        logAudit('Invoice Center', 'Official Invoice Re-Issued', authRes.summary || `Generated ${srvRec?.invoiceNumber}`, 'success');
        if (companionRec) {
          showToast(
            `${companionRec.invoiceNumber} also issued for the ${
              companionRec.invoiceScope === 'Only Booking' ? 'room' : 'food / services'
            } charges.`,
            'success'
          );
        }
        if (typeof authRes?.refundNote === 'string' && authRes.refundNote) {
          showToast(authRes.refundNote, 'info');
        }
        if (srvRec) {
          setInvoiceModalState({
            booking: nextModalBkg,
            scope,
            invoiceRecord: srvRec,
          });
        }
        return;
      } catch (err: any) {
        showToast(err?.message || 'Unable to generate invoice for the selected scope.', 'error');
        logAudit('Invoice Center', 'Invoice Reissue Rejected', err?.message || `Failed to issue ${scope}`, 'warning');
        return;
      }
    }

    const newInvId = `INV-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
    const { invoiceNumber: newInvNumber } = allocateInvoiceNumber(appInvoices, billSettings, new Date(), {
      series: withGst ? 'GST' : 'NON_GST',
      gstEnabled: withGst,
      isWithoutGst: !withGst,
      hotelId: selectedHotelId,
    });

    const rawAppBkg = appBookings.find((ab) => ab.id === targetBkg.id);
    const linkedCheckin = appCheckins.find(
      (c) =>
        c.id === targetBkg.id ||
        (c as any).bookingId === targetBkg.id ||
        c.id === targetBkg.bookingNo
    );

    const stay = buildStayBill({
      booking: rawAppBkg || targetBkg,
      checkin: linkedCheckin || null,
      posOrders: appPosOrders,
      laundryOrders: appLaundryOrders,
      waterBottles: appWaterBottles,
      rooms: appRooms,
      settings: billSettings,
      gstEnabledOverride: withGst,
    });

    // When generating a Separate Food / Services Bill, expand generic POS food summary lines
    // into item-wise dish lines (matching Checkout's Separate Food Bill).
    let folioForReconcile = stay.folio;
    if (scope === 'Only Other Services') {
      const folioFoodCharges = stay.folio.charges.filter((c) => c.kind === 'food');
      if (folioFoodCharges.length > 0) {
        const detailedFood = extractDetailedFoodLinesForStay({
          checkinRecord: (linkedCheckin || null) as any,
          bookingRecord: (rawAppBkg || targetBkg) as any,
          posOrders: appPosOrders as any[],
        });
        if (detailedFood.length > 0) {
          const folioFoodTotal = r2(folioFoodCharges.reduce((s, c) => s + r2(c.amount), 0));
          const detTotal = r2(detailedFood.reduce((s, d) => s + r2(d.amount), 0));
          const shouldScale =
            folioFoodTotal > 0 && detTotal > 0 && Math.abs(detTotal - folioFoodTotal) > 0.05;
          let running = 0;
          const fallbackRoom = stay.folio.roomNumbers[0] || targetBkg.roomNumbers?.[0] || '';
          const expandedFoodCharges: BillCharge[] = detailedFood.map((it, idx) => {
            let amt = r2(it.amount);
            if (shouldScale) {
              amt =
                idx === detailedFood.length - 1
                  ? Math.max(0, r2(folioFoodTotal - running))
                  : r2((amt / detTotal) * folioFoodTotal);
            }
            running = r2(running + amt);
            return {
              id: `sep-food-${idx}-${it.orderNo}`,
              kind: 'food' as const,
              description: it.description,
              amount: amt,
              date: it.dateLabel || it.dateIso || todayStr,
              roomNumber: fallbackRoom,
              itemName: it.itemName,
              quantity: it.qty,
              rate: it.rate,
              orderNo: it.orderNo,
              ...(it.itemGstRate !== undefined && it.itemGstRate <= 0 ? { zeroRatedItem: true } : {}),
            };
          });
          folioForReconcile = {
            ...stay.folio,
            charges: [
              ...stay.folio.charges.filter((c) => c.kind !== 'food'),
              ...expandedFoodCharges,
            ],
          };
        }
      }
    }

    const existingForStay = invoices.filter(
      (inv) =>
        !inv.id.startsWith('FOLIO-') &&
        (inv.bookingId === targetBkg.id || inv.bookingNo === targetBkg.bookingNo)
    );

    const reconciled = reconcileScopedStayInvoice({
      folio: folioForReconcile,
      scope,
      withGst,
      settings: stay.settings,
      existingInvoicesForStay: existingForStay,
      confirmedRefundAmount,
      forceNoGstOverride: true,
    });

    if (reconciled.scopedCharges.length === 0) {
      logAudit(
        'Invoice Center',
        'Invoice Scope Empty',
        `Cannot generate "${scope}" invoice for Booking #${targetBkg.bookingNo}: no charges exist in that scope.`,
        'warning'
      );
      return;
    }

    const finalBill = reconciled.bill;
    const supersededSet = new Set(reconciled.supersededInvoiceIds);
    const retainedIdsSet = new Set(reconciled.retainedActiveInvoices.map((i) => String(i.id)));
    const hasRetainedSplitInvoices = reconciled.retainedActiveInvoices.length > 0;
    const existingParent = findPrimaryInvoiceForBooking(targetBkg);
    const isSeparate = hasRetainedSplitInvoices || scope === 'Only Other Services';
    const hasFoodInScoped = r2(finalBill.legacy.foodCharges) > 0;
    const nonFoodScopedCharges = reconciled.scopedCharges.filter(
      (c) => !ROOM_ONLY_CHARGE_KINDS.includes(c.kind) && c.kind !== 'food'
    );
    const isPureFoodSeparate = scope === 'Only Other Services' && hasFoodInScoped && nonFoodScopedCharges.length === 0;
    const isFoodSplitInvoice = scope === 'Only Other Services' && hasFoodInScoped;
    const finalInvNumber = isPureFoodSeparate && !newInvNumber.endsWith('-F') ? `${newInvNumber}-F` : newInvNumber;

    const safeRoomNums =
      stay.folio.roomNumbers.length > 0
        ? stay.folio.roomNumbers
        : Array.isArray(targetBkg.roomNumbers) && targetBkg.roomNumbers.length > 0
        ? targetBkg.roomNumbers
        : ['101'];

    const roomTotal = reconciled.roomChargesTotal;
    const srvTotal = reconciled.otherServicesTotal;

    const newInvoiceRecord: InvoiceRecord = {
      id: newInvId,
      invoiceNumber: finalInvNumber,
      bookingId: targetBkg.id,
      bookingNo: targetBkg.bookingNo,
      gstRate: finalBill.headlineGstRate,
      isWithoutGst: !finalBill.isGstInvoice,
      isSeparateInvoice: isSeparate,
      isFoodRoomSplitSettled: isFoodSplitInvoice || undefined,
      parentInvoiceId: existingParent?.id,
      invoiceStatus: 'Finalized',
      isSuperseded: false,
      invoiceScope: scope,
      rawInvoiceScope: isPureFoodSeparate ? 'food_only' : scope,
      customerName: targetBkg.customerName,
      mobile: targetBkg.mobile || '',
      companyName: targetBkg.companyName,
      gstNumber: finalBill.isGstInvoice ? targetBkg.companyGst : undefined,
      nationality: targetBkg.nationality,
      comingFrom: targetBkg.comingFrom,
      goingTo: targetBkg.goingTo,
      tourNo: targetBkg.tourNo || targetBkg.voucherNumber,
      roomNumbers: safeRoomNums,
      checkInDateTime: targetBkg.checkInDate,
      checkOutDateTime: targetBkg.checkOutDate,
      bookedOnDateTime: targetBkg.bookedOn || targetBkg.checkInDate,
      nights: stay.folio.nights,
      roomCharges: roomTotal,
      otherServicesCharges: srvTotal,
      foodCharges: finalBill.legacy.foodCharges,
      waterCharges: finalBill.legacy.waterCharges,
      laundryCharges: finalBill.legacy.laundryCharges,
      serviceCharges: finalBill.legacy.serviceCharges,
      extraBedCharges: finalBill.legacy.extraBedCharges,
      extraPersonCharges: finalBill.legacy.extraPersonCharges,
      earlyCheckInCharges: finalBill.legacy.earlyCheckInCharges,
      lateCheckOutCharges: finalBill.legacy.lateCheckOutCharges,
      fineCharges: finalBill.legacy.fineCharges,
      otherCharges: r2(finalBill.legacy.otherCharges + finalBill.legacy.fineCharges),
      subtotal: finalBill.subtotal,
      discount: finalBill.discount,
      taxableAmount: finalBill.taxableAmount,
      cgst: finalBill.cgst,
      sgst: finalBill.sgst,
      totalTax: finalBill.totalTax,
      grandTotal: finalBill.grandTotal,
      amountPaid: finalBill.receipts,
      balanceDue: finalBill.balance,
      refundDue: finalBill.refundDue,
      paymentStatus: finalBill.paymentStatus,
      paymentMethod: (targetBkg.payments[0]?.paymentMethod as any) || 'UPI',
      createdAt: todayStr,
      ledgerLines: finalBill.lines,
      taxRows: finalBill.taxRows,
      amountInWords: finalBill.amountInWords,
      billEngine: 'v2',
    };

    setInvoices((prev) => [
      newInvoiceRecord,
      ...prev.map((inv) =>
        supersededSet.has(inv.id)
          ? {
              ...inv,
              invoiceStatus: 'Superseded' as const,
              isSuperseded: true,
              supersededByInvoiceId: newInvId,
              supersededByInvoiceNumber: finalInvNumber,
              supersededAt: nowIso,
            }
          : isFoodSplitInvoice && retainedIdsSet.has(inv.id)
          ? { ...inv, isFoodRoomSplitSettled: true }
          : inv
      ),
    ]);

    // When superseding a Full-Bill invoice to switch GST <-> No-GST, keep BookingRecord tax & payment totals synchronized
    let reconciledBooking = targetBkg;
    if (scope === 'Booking + Other Services' && supersededSet.size > 0) {
      const reconciledPayments: PaymentRecordItem[] = reconciled.allocatedPayments.map((ap, idx) => ({
        id: ap.id || `PAY-REC-${idx}`,
        bookingId: targetBkg.id,
        amount: r2(ap.amount),
        paymentMethod: (ap.method as PaymentMethod) || 'UPI',
        transactionId: ap.reference || `TXN-${idx + 1}`,
        date: ap.date || todayStr,
        time: '',
        recordedBy: loggedInUser || 'Admin',
        notes: ap.note || 'Stay Receipt',
      }));
      if (finalBill.refundDue > 0) {
        reconciledPayments.push({
          id: `REF-REC-${Date.now()}`,
          bookingId: targetBkg.id,
          amount: -r2(finalBill.refundDue),
          paymentMethod: reconciledPayments[0]?.paymentMethod || 'UPI',
          transactionId: `REF-${Date.now().toString().slice(-6)}`,
          date: todayStr,
          time: '',
          recordedBy: loggedInUser || 'Admin',
          notes: 'Confirmed refund on tax-mode re-issue',
        });
      }
      reconciledBooking = {
        ...targetBkg,
        gstInvoice: finalBill.isGstInvoice,
        taxRate: finalBill.headlineGstRate,
        taxAmount: finalBill.totalTax,
        totalPayable: finalBill.grandTotal,
        amountPaid: finalBill.receipts,
        dueAmount: finalBill.balance,
        refundAmount: finalBill.refundDue,
        paymentStatus:
          finalBill.refundDue > 0 && finalBill.balance <= 0
            ? 'Refunded'
            : finalBill.paymentStatus === 'Paid'
            ? 'Fully Paid'
            : finalBill.paymentStatus,
        payments: reconciledPayments,
      };
      syncBookingsToDb(bookings.map((b) => (b.id === reconciledBooking.id ? reconciledBooking : b)));
    }

    if (onUpdateInvoices) {
      const newAppInvoice = buildInvoiceRecord({
        id: newInvId,
        invoiceNumber: finalInvNumber,
        hotelId: selectedHotelId,
        bookingId: targetBkg.id,
        checkInId: linkedCheckin?.id,
        guestName: targetBkg.customerName,
        guestMobile: targetBkg.mobile,
        guestAddress: targetBkg.address,
        companyName: targetBkg.companyName,
        guestGstNumber: targetBkg.companyGst,
        roomNumbers: safeRoomNums,
        checkInDate: targetBkg.checkInDate,
        checkOutDate: targetBkg.checkOutDate,
        nights: stay.folio.nights,
        bill: finalBill,
        paymentMethod: (targetBkg.payments[0]?.paymentMethod as any) || 'UPI',
        isSeparateInvoice: isSeparate,
        parentInvoiceId: existingParent?.id,
        invoiceScope: scope,
        dateCreated: todayStr,
        invoiceStatus: 'Finalized',
        extra: {
          bookingNo: targetBkg.bookingNo,
          isFinalInvoice: true,
          ...(targetBkg.nationality ? { nationality: targetBkg.nationality } : {}),
          ...(targetBkg.comingFrom ? { comingFrom: targetBkg.comingFrom } : {}),
          ...(targetBkg.goingTo ? { goingTo: targetBkg.goingTo } : {}),
          ...(targetBkg.tourNo || targetBkg.voucherNumber ? { tourNo: targetBkg.tourNo || targetBkg.voucherNumber, voucherNumber: targetBkg.voucherNumber || targetBkg.tourNo } : {}),
          ...(isFoodSplitInvoice ? { isFoodRoomSplitSettled: true } : {}),
          ...(isPureFoodSeparate ? { invoiceScope: 'food_only' } : {}),
        },
      }) as Invoice;

      const updatedAppInvoices = appInvoices.map((inv) =>
        supersededSet.has(inv.id)
          ? ({
              ...inv,
              invoiceStatus: 'Superseded',
              isSuperseded: true,
              supersededByInvoiceId: newInvId,
              supersededByInvoiceNumber: finalInvNumber,
              supersededAt: nowIso,
            } as Invoice)
          : isFoodSplitInvoice && retainedIdsSet.has(inv.id)
          ? ({ ...inv, isFoodRoomSplitSettled: true } as Invoice)
          : inv
      );
      onUpdateInvoices([newAppInvoice, ...updatedAppInvoices]);
    }

    const supersededNumbers = existingForStay
      .filter((i) => supersededSet.has(i.id))
      .map((i) => i.invoiceNumber)
      .join(', ');

    logAudit(
      'Invoice Center',
      supersededSet.size > 0
        ? 'Invoice Superseded & Re-Issued'
        : isSeparate
        ? 'Split-Scope Separate Invoice Generated'
        : 'Official Invoice Generated',
      `Generated Invoice ${finalInvNumber} [${isPureFoodSeparate ? 'Separate Food Bill' : scope}, ${
        finalBill.isGstInvoice ? `With GST ${finalBill.headlineGstRate}%` : 'No GST 0%'
      }] for Booking #${targetBkg.bookingNo} (${targetBkg.customerName})${
        supersededNumbers ? ` — Superseded ${supersededNumbers} (audit preserved)` : ''
      }.`,
      'success'
    );

    setInvoiceModalState({
      booking: reconciledBooking,
      scope,
      invoiceRecord: newInvoiceRecord,
    });
  };

  // 2. Confirm Guest Check-In (Uses Single Bill Calculator + Settings GST %)
  const handleConfirmCheckIn = (
    bookingId: string,
    verifiedGuests: GuestPerson[],
    checkInTimeStr: string,
    withGst?: boolean,
    gstRate?: number
  ) => {
    void gstRate;
    let targetBooking: BookingRecord | undefined;
    const existingInv = invoices.find(
      (inv) => !inv.id.startsWith('FOLIO-') && (inv.bookingId === bookingId || inv.bookingNo === bookingId)
    );
    const nextBookings = bookings.map((b) => {
      if (b.id !== bookingId) return b;
      const effectiveGstEnabled = !existingInv && withGst !== undefined ? withGst : b.gstInvoice;
      const rawAppBkg = appBookings.find((ab) => ab.id === b.id);
      const linkedCheckin = appCheckins.find(
        (c) => c.id === b.id || (c as any).bookingId === b.id
      );
      const { bill } = buildStayBill({
        booking: rawAppBkg || b,
        checkin: linkedCheckin || null,
        posOrders: appPosOrders,
        laundryOrders: appLaundryOrders,
        waterBottles: appWaterBottles,
        rooms: appRooms,
        settings: billSettings,
        gstEnabledOverride: effectiveGstEnabled,
      });

      const updated: BookingRecord = {
        ...b,
        status: 'Checked In',
        isCheckedIn: true,
        checkInTime: checkInTimeStr,
        guests: verifiedGuests,
        gstInvoice: effectiveGstEnabled,
        taxRate: bill.headlineGstRate,
        taxAmount: bill.totalTax,
        roomTaxAmount: extractExplicitRoomTax(bill.roomTax),
        totalPayable: bill.grandTotal,
        dueAmount: bill.balance,
        paymentStatus: bill.paymentStatus === 'Paid' ? 'Fully Paid' : bill.paymentStatus,
      };
      targetBooking = updated;
      return updated;
    });
    syncBookingsToDb(nextBookings);

    if (targetBooking) {
      const tb = targetBooking;
      const nextRooms = rooms.map((rm) =>
        tb.roomNumbers.includes(rm.number)
          ? {
              ...rm,
              status: 'Occupied' as RoomAsset['status'],
              currentBookingId: tb.id,
              currentGuestName: tb.customerName,
              currentNights: tb.nights,
            }
          : rm
      );
      syncRoomsToDb(nextRooms);
      if (selectedBookingForDrawer?.id === tb.id) {
        setSelectedBookingForDrawer(tb);
      }
      logAudit(
        'Front Desk',
        'Guest Checked In',
        `Checked in ${tb.customerName} (${verifiedGuests.length} guests verified) into Room(s) ${tb.roomNumbers.join(', ')}.`,
        'success'
      );
      if (isValidEmailAddress(tb.email)) {
        void sendCheckInWelcomeEmail({
          hotelId: selectedHotelId,
          bookingId: tb.id,
          hotelName: hotelName || hotelSettings?.name || 'DirectStay Hotel',
          hotelPhone: hotelPhone || hotelSettings?.phone || '',
          hotelAddress: hotelAddress || hotelSettings?.address || '',
          guestName: tb.customerName,
          roomNumber: tb.roomNumbers.join(', '),
          roomType: tb.roomCategorySummary,
          checkInDate: tb.checkInDate,
          checkOutDate: tb.checkOutDate,
          checkOutTime: String((hotelSettings as any)?.checkOutTime || '11:00 AM'),
          wifiName: String((hotelSettings as any)?.wifiName || ''),
          wifiPassword: String((hotelSettings as any)?.wifiPassword || ''),
          recipientEmail: tb.email,
        });
      }
    }
    setCheckInBooking(null);
  };


  return {
    handleCreateSeparateInvoiceInHub,
    handleConfirmCheckIn,
  };
}
