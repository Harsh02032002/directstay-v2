import { BookingRecord, OtherServiceItem, PaymentMethod, PosOrderRecord } from '@directstay/shared/types/hub';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { extractExplicitRoomTax } from '@directstay/shared/billing/dashboardRoomTax';
import { buildStayBill } from '@directstay/shared/billing/stayBilling';
import { getSettledFoodInvoiceSummaryForStay } from '@directstay/shared/billing/undoCheckoutLifecycle';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { showToast } from '@directstay/shared/lib/toast';
import { callAuthoritativeBillingApi, generateIdempotencyKey, hasAuthSessionToken, publishAuthoritativeStatePatch } from '../../../data/billingApi';
import { type PosOrder } from '@directstay/shared/types/pms';

export function useHubPosActions(ctx: any): any {
  const {
    selectedHotelId,
    appRooms,
    appBookings,
    appCheckins,
    appWaterBottles,
    appPosOrders,
    appLaundryOrders,
    onUpdatePosOrders,
    billSettings,
    bookings,
    posOrders,
    setPosOrders,
    selectedBookingForDrawer,
    setSelectedBookingForDrawer,
    isPosOrderDead,
    recordMatchesDeadPos,
    syncBookingsToDb,
    logAudit,
  } = ctx;

  const handleSettlePosOrders = (
    updates: {
      id: string;
      payments: any[];
      amountPaid: number;
      balanceDue: number;
      paymentStatus: 'Paid' | 'Partially Paid' | 'Unpaid';
      paymentMethod: PaymentMethod;
      paymentSummary: string;
    }[]
  ) => {
    const map = new Map(updates.map((u) => [u.id, u]));
    setPosOrders((prev) =>
      prev.map((o) => {
        const u = map.get(o.id);
        return u
          ? {
              ...o,
              payments: u.payments,
              amountPaid: u.amountPaid,
              balanceDue: u.balanceDue,
              paymentStatus: u.paymentStatus,
              paymentMethod: u.paymentMethod,
              paymentSummary: u.paymentSummary,
              isOpenCheck: u.balanceDue > 0.5,
            }
          : o;
      })
    );
    if (hasAuthSessionToken() && updates.length > 0) {
      const firstId = updates[0].id;
      const newPaysToSend: Array<{ method: string; amount: number; reference?: string; notes?: string }> = [];
      const seenPayIds = new Set<string>();
      updates.forEach((u) => {
        const prevOrd = posOrders.find((p) => p.id === u.id);
        const prevLen = Array.isArray(prevOrd?.payments) ? prevOrd!.payments.length : 0;
        const added = (u.payments || []).slice(prevLen);
        added.forEach((p: any) => {
          const pid = String(p?.id || '');
          if (pid && seenPayIds.has(pid)) return;
          if (pid) seenPayIds.add(pid);
          const amt = Number(p?.amount) || 0;
          if (amt > 0) {
            newPaysToSend.push({
              method: String(p.method || p.paymentMethod || 'Cash'),
              amount: amt,
              reference: p.reference,
              notes: p.notes,
            });
          }
        });
      });
      if (newPaysToSend.length > 0) {
        callAuthoritativeBillingApi(
          `/api/pos/orders/${encodeURIComponent(firstId)}/settle`,
          {
            hotelId: selectedHotelId,
            orderIds: updates.map((u) => u.id),
            payments: newPaysToSend,
          },
          { idempotencyKey: generateIdempotencyKey(`pos-settle-${firstId}`) }
        )
          .then((authRes) => {
            publishAuthoritativeStatePatch({
              hotelId: selectedHotelId,
              stateRevision: authRes.stateRevision,
              mergeMode: authRes.mergeMode,
              posOrders: authRes.posOrders,
              auditLogs: authRes.auditLogs,
            });
          })
          .catch((err: any) => {
            showToast(err?.message || 'Failed to persist POS settlement on server.', 'error');
          });
        return;
      }
    }

    if (onUpdatePosOrders) {
      onUpdatePosOrders(
        appPosOrders.map((po) => {
          const u = map.get(po.id);
          if (!u) return po;
          const paid = u.paymentStatus === 'Paid';
          return {
            ...po,
            paymentMethod: u.paymentMethod as any,
            paymentStatus: paid ? 'Paid' : 'Unpaid',
            status: paid ? 'Settled' : po.status,
            isSettled: paid,
            settledAt: paid ? new Date().toISOString() : (po as any).settledAt,
            ...({
              payments: u.payments,
              amountPaid: u.amountPaid,
              balanceDue: u.balanceDue,
              paymentSummary: u.paymentSummary,
              paymentStatusDetail: u.paymentStatus,
              isOpenCheck: u.balanceDue > 0.5,
            } as any),
          } as PosOrder;
        })
      );
    }
  };

  const reconcileBookingIdsWithPosOrders = (
    bookingIdsToSync: Array<string | undefined>,
    nextAppPosOrders: PosOrder[],
    deadPosOrders: Array<{ id?: string; orderNumber?: string; folioChargeId?: string; roomNumber?: string; bookingId?: string; checkInId?: string; checkinId?: string }> = [],
    fallbackRoomNumbers: Array<string | undefined> = []
  ) => {
    const validIds = new Set(bookingIdsToSync.filter(Boolean).map(String));
    const roomSet = new Set(
      [
        ...fallbackRoomNumbers,
        ...deadPosOrders.map((d) => d.roomNumber),
      ]
        .filter(Boolean)
        .map((r) => String(r).trim())
    );
    // Also match active stay(s) by roomNumber if the POS order had no bookingId stored
    if (roomSet.size > 0) {
      bookings.forEach((b) => {
        if (b.status !== 'Cancelled' && (b.roomNumbers || []).some((rn) => roomSet.has(String(rn).trim()))) {
          validIds.add(b.id);
        }
      });
    }
    if (validIds.size === 0) return;

    const allDeadPos = [
      ...nextAppPosOrders.filter((po) => isPosOrderDead(po)),
      ...deadPosOrders,
    ];
    const todayIso = getTodayIst();
    const roomStayKinds = new Set<string>([
      'room',
      'extra_bed',
      'extra_person',
      'early_checkin',
      'late_checkout',
    ]);

    const nextBookings = bookings.map((b) => {
      if (!validIds.has(b.id)) return b;
      const rawAppBkg = appBookings.find((ab) => ab.id === b.id);
      const linkedCheckin = appCheckins.find(
        (c) => c.id === b.id || (c as any).bookingId === b.id
      );
      const cleanedRawBkg =
        rawAppBkg && allDeadPos.length > 0 && Array.isArray((rawAppBkg as any).otherServices)
          ? {
              ...rawAppBkg,
              otherServices: (rawAppBkg as any).otherServices.filter(
                (sv: any) => !recordMatchesDeadPos(sv, allDeadPos)
              ),
            }
          : rawAppBkg;
      const cleanedCheckin =
        linkedCheckin && allDeadPos.length > 0 && Array.isArray(linkedCheckin.extraCharges)
          ? {
              ...linkedCheckin,
              extraCharges: linkedCheckin.extraCharges.filter(
                (ec: any) => !recordMatchesDeadPos(ec, allDeadPos)
              ),
            }
          : linkedCheckin;

      const settledFood = Array.isArray(ctx.appInvoices)
        ? getSettledFoodInvoiceSummaryForStay(ctx.appInvoices, [b.id, linkedCheckin?.id])
        : null;
      const { bill } = buildStayBill({
        booking: cleanedRawBkg || b,
        checkin: cleanedCheckin || null,
        posOrders: nextAppPosOrders,
        laundryOrders: appLaundryOrders,
        waterBottles: appWaterBottles,
        rooms: appRooms,
        settings: billSettings,
        gstEnabledOverride: b.gstInvoice,
        ...(settledFood?.hasSettledFoodInvoice
          ? {
              excludeFoodOrderNumbers: settledFood.billedPosOrderNumbers,
              excludeAllPriorFood: settledFood.billedPosOrderNumbers.length === 0,
              excludeFoodSettlementPayments: true,
              excludePaymentIds: settledFood.settledFoodPaymentIds,
            }
          : {}),
      });

      const deDupedServices: OtherServiceItem[] = bill.chargeLines
        .filter((cl) => !roomStayKinds.has(cl.kind || ''))
        .map((cl, idx) => ({
          id: cl.sourceId || `srv-${b.id}-${idx}`,
          bookingId: b.id,
          orderNumber: cl.sourceId || `ORD-${idx + 1}`,
          roomNumber: cl.roomNumber || b.roomNumbers[0] || '',
          roomName: `Room ${cl.roomNumber || b.roomNumbers[0] || ''}`,
          serviceType:
            cl.kind === 'food'
              ? 'ROOM SERVICE'
              : cl.kind === 'laundry'
              ? 'LAUNDRY'
              : cl.kind === 'water'
              ? 'WATER BOTTLE'
              : cl.kind === 'fine'
              ? 'DAMAGE / FINE'
              : 'SPA / OTHER',
          description: cl.description,
          itemsSummary: cl.description,
          quantity: 1,
          amount: cl.charges,
          taxAmount: 0,
          dateTime: cl.dateLabel || todayIso,
          isPaid: false,
        }));

      const roomSubtotal = r2(
        bill.legacy.roomCharges +
          bill.legacy.extraBedCharges +
          bill.legacy.extraPersonCharges +
          bill.legacy.earlyCheckInCharges +
          bill.legacy.lateCheckOutCharges
      );
      const otherServicesTotal = r2(bill.subtotal - roomSubtotal);

      const updated: BookingRecord = {
        ...b,
        roomSubtotal,
        otherServices: deDupedServices,
        otherServicesTotal,
        taxRate: bill.headlineGstRate,
        taxAmount: bill.totalTax,
        roomTaxAmount: extractExplicitRoomTax(bill.roomTax),
        totalPayable: bill.grandTotal,
        amountPaid: bill.receipts,
        dueAmount: bill.balance,
        paymentStatus: bill.paymentStatus === 'Paid' ? 'Fully Paid' : bill.paymentStatus,
      };
      if (selectedBookingForDrawer?.id === b.id) {
        setSelectedBookingForDrawer(updated);
      }
      return updated;
    });

    syncBookingsToDb(nextBookings, allDeadPos);
  };

  // Delete / remove a Room Food Bill or extra service directly from the Room / Booking Details Drawer
  const handleRemoveServiceFromBooking = (bookingId: string, srv: OtherServiceItem) => {
    const cleanId = String(srv.id || '').replace(/^EC-POS-/i, '');
    const ordMatch = String(srv.description || '').match(/#([A-Za-z0-9_-]+)/);
    const ordFromDesc = ordMatch ? ordMatch[1] : '';
    const srvOrd = String(srv.orderNumber || '').replace(/^EC-POS-/i, '');

    const matchesPosOrder = (po: any): boolean => {
      const pid = String(po?.id || '');
      const pno = String(po?.orderNumber || '');
      if (cleanId && (pid === cleanId || pno === cleanId)) return true;
      if (srvOrd && (pid === srvOrd || pno === srvOrd)) return true;
      if (ordFromDesc && (pid === ordFromDesc || pno === ordFromDesc)) return true;
      return false;
    };

    const matchedPos = appPosOrders.filter(matchesPosOrder);
    let nextAppOrders = appPosOrders;
    if (matchedPos.length > 0) {
      nextAppOrders = appPosOrders.map((po) =>
        matchesPosOrder(po)
          ? ({
              ...po,
              status: 'Cancelled',
              kitchenStatus: 'Cancelled',
              kotStatus: 'Cancelled',
              balanceDue: 0,
              voidReason: 'Removed from Room Folio',
              voidedAt: new Date().toISOString(),
            } as any)
          : po
      );
      setPosOrders((prev) =>
        prev.map((o) =>
          matchesPosOrder(o)
            ? { ...o, kotStatus: 'Cancelled', balanceDue: 0, voidReason: 'Removed from Room Folio' }
            : o
        )
      );
      if (onUpdatePosOrders) {
        onUpdatePosOrders(nextAppOrders);
      }
    }

    const removedMarker = [
      { id: srv.id, orderNumber: srv.orderNumber || ordFromDesc, folioChargeId: srv.id, description: srv.description },
      ...matchedPos.map((p: any) => ({
        id: p.id,
        orderNumber: p.orderNumber,
        folioChargeId: p.folioChargeId || `EC-POS-${p.id}`,
        roomNumber: p.roomNumber,
      })),
    ];

    reconcileBookingIdsWithPosOrders([bookingId], nextAppOrders, removedMarker, [srv.roomNumber]);
    logAudit(
      'Front Desk',
      'Room Service / Food Charge Removed',
      `Removed "${srv.description}" (₹${srv.amount}) from Booking #${bookingId}${matchedPos.length > 0 ? ' & cancelled linked POS order' : ''}.`,
      'warning'
    );
  };

  // 9. Create POS Order (Uses billSettings.foodGstRate; excludes counter-paid Dine-In/Takeaway from room folio; recalculates Room Service via buildStayBill so F&B GST is NEVER taxed twice!)
  const handleCreatePosOrder = (order: PosOrderRecord, postToBookingId?: string) => {
    const isPostToRoom =
      order.paymentMethod === 'Room Charge' ||
      (order.orderType === 'Room Service' && order.paymentStatus === 'Unpaid (Room Folio)');

    const targetBooking = isPostToRoom
      ? bookings.find((b) => b.id === (postToBookingId || order.bookingId)) ||
        (order.roomNumber
          ? bookings.find(
              (b) =>
                b.roomNumbers.includes(String(order.roomNumber)) &&
                b.status !== 'Cancelled' &&
                !b.isCheckedOut
            ) ||
            bookings.find((b) => b.roomNumbers.includes(String(order.roomNumber)))
          : undefined)
      : undefined;

    const effectiveBookingId = isPostToRoom
      ? postToBookingId || order.bookingId || targetBooking?.id
      : undefined;
    const effectiveRoomNumber = isPostToRoom
      ? order.roomNumber || targetBooking?.roomNumbers[0]
      : undefined;

    const enrichedOrder: PosOrderRecord = {
      ...order,
      bookingId: effectiveBookingId,
      roomNumber: effectiveRoomNumber,
      roomName: effectiveRoomNumber ? `Room ${effectiveRoomNumber}` : undefined,
      paymentStatus: isPostToRoom ? 'Unpaid (Room Folio)' : order.paymentStatus || 'Paid',
    };

    setPosOrders((prev) => [enrichedOrder, ...prev]);

    const todayIso = getTodayIst();
    const rawOrderDt = String(enrichedOrder.dateTime || '').trim();
    const resolvedOrderDate = /^\d{4}-\d{2}-\d{2}/.test(rawOrderDt) ? rawOrderDt.slice(0, 10) : todayIso;
    const dbOrder: PosOrder = {
      id: enrichedOrder.id,
      hotelId: selectedHotelId,
      orderNumber: enrichedOrder.orderNumber,
      orderType:
        enrichedOrder.orderType === 'Room Service'
          ? 'Room Service'
          : enrichedOrder.orderType === 'Takeaway'
          ? 'Takeaway'
          : 'Dine In',
      roomNumber: enrichedOrder.roomNumber,
      bookingId: enrichedOrder.bookingId,
      tableNo: enrichedOrder.tableNumber,
      guestName: enrichedOrder.customerName,
      customerPhone: enrichedOrder.customerPhone,
      items: enrichedOrder.items.map((it) => ({
        itemId: it.itemId,
        itemName: it.name,
        itemCode: it.itemId.slice(-5).toUpperCase(),
        quantity: it.qty,
        price: it.price,
        unitPrice: it.price,
        taxRate: enrichedOrder.isWithoutGst ? 0 : (enrichedOrder.gstRate ?? billSettings.foodGstRate),
        total: it.total,
        ...({
          menuPrice: it.menuPrice,
          overrideReason: it.overrideReason,
          selectedVariant: it.variant,
          variant: it.variant,
          variantName: it.variant,
          selectedAddons: it.addons,
          addons: it.addons,
          addonPriceTotal: it.addonPriceTotal,
          kitchenStation: it.kitchenStation,
          itemNotes: it.itemNotes,
          itemDiscount: it.itemDiscount,
          itemStatus: it.itemStatus || 'KOT Sent',
        } as any),
      })),
      subtotal: enrichedOrder.subtotal,
      discount: enrichedOrder.discount,
      taxAmount: enrichedOrder.taxAmount,
      grandTotal: enrichedOrder.grandTotal,
      paymentMethod: isPostToRoom ? 'Room Charge' : (enrichedOrder.paymentMethod as any) || 'Cash',
      paymentStatus: isPostToRoom ? 'Unpaid' : enrichedOrder.paymentStatus === 'Paid' ? 'Paid' : 'Unpaid',
      status: enrichedOrder.isHeld
        ? 'Held'
        : enrichedOrder.kotStatus === 'Cancelled'
        ? 'Cancelled'
        : 'KOT Sent',
      date: resolvedOrderDate,
      ...({
        kitchenStatus: enrichedOrder.kotStatus || 'KOT Sent',
        kotStatus: enrichedOrder.kotStatus || 'KOT Sent',
        notes: enrichedOrder.instructions,
        instructions: enrichedOrder.instructions,
        payments: enrichedOrder.payments,
        amountPaid: enrichedOrder.amountPaid,
        balanceDue: enrichedOrder.balanceDue,
        paymentSummary: enrichedOrder.paymentSummary,
        paymentStatusDetail: enrichedOrder.paymentStatus,
        pax: enrichedOrder.pax,
        waiterName: enrichedOrder.waiterName,
        packagingCharge: enrichedOrder.packagingCharge,
        isOpenCheck: enrichedOrder.isOpenCheck,
        isHeld: enrichedOrder.isHeld,
        holdNote: enrichedOrder.holdNote,
        checkId: enrichedOrder.checkId,
        kotNumber: enrichedOrder.kotNumber,
        isSupplementaryKot: enrichedOrder.isSupplementaryKot,
        reprintCount: enrichedOrder.reprintCount,
        pickupTime: enrichedOrder.pickupTime,
        pickupStatus: enrichedOrder.pickupStatus,
        advanceBookingId: enrichedOrder.advanceBookingId,
        advanceDepositApplied: enrichedOrder.advanceDepositApplied,
        isWithoutGst: enrichedOrder.isWithoutGst,
        pricesIncludeGst: enrichedOrder.pricesIncludeGst,
        customerGstin: enrichedOrder.customerGstin,
        companyName: enrichedOrder.companyName,
        customerAddress: enrichedOrder.customerAddress,
        tourNo: enrichedOrder.tourNo,
        nationality: enrichedOrder.nationality,
        discountMeta: enrichedOrder.discountMeta,
        settlement: enrichedOrder.settlement,
        priceOverrides: enrichedOrder.priceOverrides,
        bomDeducted: enrichedOrder.bomDeducted,
        bomReversed: enrichedOrder.bomReversed,
        bomDeductionSnapshot: enrichedOrder.bomDeductionSnapshot,
        postToRoomBill: isPostToRoom,
        gstRate: enrichedOrder.isWithoutGst ? 0 : (enrichedOrder.gstRate ?? billSettings.foodGstRate),
        gstAmount: enrichedOrder.taxAmount,
        totalAmount: enrichedOrder.grandTotal,
        createdAt: enrichedOrder.dateTime || resolvedOrderDate,
      } as any),
    };

    if (hasAuthSessionToken()) {
      callAuthoritativeBillingApi(
        '/api/pos/orders',
        {
          hotelId: selectedHotelId,
          order: dbOrder,
          applyGst: !enrichedOrder.isWithoutGst,
          postToBookingId: effectiveBookingId,
        },
        { idempotencyKey: generateIdempotencyKey(`pos-create-${dbOrder.id}`) }
      )
        .then((authRes) => {
          publishAuthoritativeStatePatch({
            hotelId: selectedHotelId,
            stateRevision: authRes.stateRevision,
            mergeMode: authRes.mergeMode,
            posOrders: authRes.posOrders,
            bookings: authRes.bookings,
            checkins: authRes.checkins,
            auditLogs: authRes.auditLogs,
          });
          // POST /api/pos/orders returns the re-totalled room stay as singular `booking` / `checkin`
          // (not `bookings` / `checkins` arrays). Without this the room folio totals for a
          // room-posted food bill stayed stale in the browser until the next login reloaded state.
          const stayBookings =
            !Array.isArray(authRes.bookings) && authRes.booking ? [authRes.booking] : undefined;
          const stayCheckins =
            !Array.isArray(authRes.checkins) && authRes.checkin ? [authRes.checkin] : undefined;
          const stayInvoices =
            !Array.isArray(authRes.invoices) && authRes.invoice ? [authRes.invoice] : undefined;
          if (stayBookings || stayCheckins || stayInvoices) {
            publishAuthoritativeStatePatch({
              hotelId: selectedHotelId,
              stateRevision: authRes.stateRevision,
              mergeMode: 'upsert',
              bookings: stayBookings,
              checkins: stayCheckins,
              invoices: stayInvoices,
            });
          }
        })
        .catch((err: any) => {
          showToast(err?.message || 'Failed to save POS order to server.', 'error');
        });
      return;
    }

    if (onUpdatePosOrders) {
      onUpdatePosOrders([dbOrder, ...appPosOrders]);
    }

    // Only post to room folio when Room Service / Room Charge (never counter-paid Dine-In/Takeaway!)
    if (isPostToRoom && effectiveBookingId) {
      const nextBookings = bookings.map((b) => {
        if (b.id !== effectiveBookingId) return b;
        const rawAppBkg = appBookings.find((ab) => ab.id === b.id);
        const linkedCheckin = appCheckins.find(
          (c) => c.id === b.id || (c as any).bookingId === b.id
        );
        const settledFood = Array.isArray(ctx.appInvoices)
          ? getSettledFoodInvoiceSummaryForStay(ctx.appInvoices, [b.id, linkedCheckin?.id])
          : null;
        const { bill } = buildStayBill({
          booking: rawAppBkg || b,
          checkin: linkedCheckin || null,
          posOrders: [dbOrder, ...appPosOrders],
          laundryOrders: appLaundryOrders,
          waterBottles: appWaterBottles,
          rooms: appRooms,
          settings: billSettings,
          gstEnabledOverride: b.gstInvoice,
          ...(settledFood?.hasSettledFoodInvoice
            ? {
                excludeFoodOrderNumbers: settledFood.billedPosOrderNumbers,
                excludeAllPriorFood: settledFood.billedPosOrderNumbers.length === 0,
                excludeFoodSettlementPayments: true,
                excludePaymentIds: settledFood.settledFoodPaymentIds,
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
          .map((cl, idx) => ({
            id: cl.sourceId || `srv-${b.id}-${idx}`,
            bookingId: b.id,
            orderNumber: cl.sourceId || `ORD-${idx + 1}`,
            roomNumber: cl.roomNumber || b.roomNumbers[0] || '',
            roomName: `Room ${cl.roomNumber || b.roomNumbers[0] || ''}`,
            serviceType:
              cl.kind === 'food'
                ? 'ROOM SERVICE'
                : cl.kind === 'laundry'
                ? 'LAUNDRY'
                : cl.kind === 'water'
                ? 'WATER BOTTLE'
                : cl.kind === 'fine'
                ? 'DAMAGE / FINE'
                : 'SPA / OTHER',
            description: cl.description,
            itemsSummary: cl.description,
            quantity: 1,
            amount: cl.charges,
            taxAmount: 0,
            dateTime: cl.dateLabel || todayIso,
            isPaid: false,
          }));

        const roomSubtotal = r2(
          bill.legacy.roomCharges +
            bill.legacy.extraBedCharges +
            bill.legacy.extraPersonCharges +
            bill.legacy.earlyCheckInCharges +
            bill.legacy.lateCheckOutCharges
        );
        const otherServicesTotal = r2(bill.subtotal - roomSubtotal);

        const updated: BookingRecord = {
          ...b,
          roomSubtotal,
          otherServices: deDupedServices,
          otherServicesTotal,
          taxRate: bill.headlineGstRate,
          taxAmount: bill.totalTax,
          roomTaxAmount: extractExplicitRoomTax(bill.roomTax),
          totalPayable: bill.grandTotal,
          amountPaid: bill.receipts,
          dueAmount: bill.balance,
          paymentStatus: bill.paymentStatus === 'Paid' ? 'Fully Paid' : bill.paymentStatus,
        };
        if (selectedBookingForDrawer?.id === b.id) {
          setSelectedBookingForDrawer(updated);
        }
        return updated;
      });
      syncBookingsToDb(nextBookings);
    }

    logAudit(
      'POS Terminal',
      'POS KOT & Order Created',
      `Created ${enrichedOrder.orderNumber} (${enrichedOrder.orderType}) for ${enrichedOrder.customerName}${enrichedOrder.roomNumber ? ` (Room ${enrichedOrder.roomNumber})` : ''} — ₹${enrichedOrder.grandTotal}.`,
      'info'
    );
  };

  return {
    handleSettlePosOrders,
    reconcileBookingIdsWithPosOrders,
    handleRemoveServiceFromBooking,
    handleCreatePosOrder,
  };
}
