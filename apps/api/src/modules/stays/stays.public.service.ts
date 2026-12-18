import { r2 } from '@directstay/shared/billing/billCalculator';
import { buildStayBill } from '@directstay/shared/billing/stayBilling';
import { validateBookingOrCheckinRecord } from '@directstay/shared/validation/idValidation';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import {
  computeAuthoritativeBookingPricing,
  computeAuthoritativePosBill,
  resolveHotelRecord,
} from '../billing/billing.service';
import { commitAuthoritativeStateMutation, stampEntityVersion } from '../../db/statePersistence';
import {
  AnyRec,
  OpHttpResult,
  StayOperationDeps,
  normRoomList,
  withIdempotency,
} from './stays.repository';

export async function executeAuthoritativePublicBooking(
  deps: StayOperationDeps,
  params: { requestedHotelId: string; booking: AnyRec; idempotencyKey?: string }
) {
  const { requestedHotelId, booking } = params;
  const guestName = String(booking?.guestName || '').trim();
  const mobile = String(booking?.mobile || '').trim();
  const roomNumber = String(booking?.roomNumber || '').trim();
  const checkInDate = String(booking?.checkInDate || '').trim().slice(0, 10);
  const checkOutDate = String(booking?.checkOutDate || '').trim().slice(0, 10);

  if (!guestName || !mobile || !roomNumber || !checkInDate || !checkOutDate) {
    return { status: 400, body: { success: false, error: 'Guest Name, Mobile, Room Number, Check-In and Check-Out dates are required.' } };
  }
  if (checkOutDate < checkInDate) {
    return { status: 400, body: { success: false, error: 'Check-Out date cannot be before Check-In date.' } };
  }
  const idCheck = validateBookingOrCheckinRecord(booking, null);
  if (!idCheck.valid) {
    return { status: 400, body: { success: false, error: idCheck.error || 'Invalid Guest ID proof or Corporate GSTIN.' } };
  }

  const exec = await withIdempotency(
    deps,
    requestedHotelId,
    'public_booking',
    params.idempotencyKey || (booking.id ? String(booking.id) : undefined),
    async () => {
      const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
        db: deps.db,
        rawDb: deps.rawDb,
        mongoClient: deps.mongoClient,
        isSandbox: deps.isSandbox,
        withLock: deps.withLock,
        changedKeys: new Set(['bookings', 'notifications', 'auditLogs']),
        syncMemState: deps.syncMemState,
        syncDomains: deps.syncDomains,
        mutate: async (stateData, ctx) => {
          const hotelsList: AnyRec[] = Array.isArray(stateData.hotels) ? stateData.hotels : [];
          const targetHotel =
            hotelsList.find((h) => h && h.id === requestedHotelId) ||
            hotelsList.find((h) => h && String(h.name || '').toLowerCase() === requestedHotelId.toLowerCase()) ||
            null;
          if (!targetHotel) {
            return {
              abortPersist: true,
              result: { status: 404, body: { success: false, error: 'Hotel property not found.' } },
            };
          }

          const effectiveHotelId = String(targetHotel.id);
          const bookingsList: AnyRec[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];

          // Check room date conflict on [checkInDate, checkOutDate)
          const conflict = bookingsList.find((b) => {
            if (!b || (b.hotelId || 'hotel-1') !== effectiveHotelId) return false;
            const st = String(b.status || '').toLowerCase();
            if (st === 'cancelled' || st === 'no-show' || st === 'checkedout' || st === 'checked-out' || b.isCompleted) {
              return false;
            }
            const bRooms = normRoomList(b.bookedRooms?.map((r: AnyRec) => r.roomNumber) || b.roomNumber);
            if (!bRooms.includes(roomNumber)) return false;
            const bIn = String(b.checkInDate || '').slice(0, 10);
            const bOut = String(b.checkOutDate || bIn).slice(0, 10);
            if (!bIn || !bOut) return false;
            return bIn < checkOutDate && checkInDate < bOut;
          });
          if (conflict) {
            return {
              abortPersist: true,
              result: {
                status: 409,
                body: { success: false, error: `Room ${roomNumber} is unavailable for ${checkInDate} to ${checkOutDate}.` },
              },
            };
          }

          const quote = computeAuthoritativeBookingPricing({
            stateData,
            hotelId: effectiveHotelId,
            allowExplicitZeroOrOverride: false,
            payload: {
              roomNumber,
              checkInDate,
              checkOutDate,
              adults: booking.adults,
              children: booking.children,
              hasExtraBed: Boolean(booking.hasExtraBed),
              extraBedCount: booking.extraBedCount,
              extraBedRate: booking.extraBedRate,
              hasExtraPerson: Boolean(booking.hasExtraPerson),
              extraPersonCount: booking.extraPersonCount,
              extraPersonRate: booking.extraPersonRate,
              advanceAmount: 0,
              gstMode: targetHotel.roomRateIncludesGst ? 'including_gst' : targetHotel.isGstEnabled === false ? 'non_gst' : 'gst_extra',
            },
          });

          const bkgId = String(booking.id || `WEB-BKG-${Date.now().toString().slice(-6)}`);
          const {
            roomRate: _cRate,
            bookingAmount: _cAmt,
            gstRate: _cGstR,
            gstAmount: _cGstA,
            isNc: _cNc,
            discount: _cDisc,
            discountAmount: _cDiscAmt,
            advanceAmount: _cAdv,
            ...safeDemographics
          } = booking;

          const newBookingRecord = stampEntityVersion(
            {
              ...safeDemographics,
              id: bkgId,
              hotelId: effectiveHotelId,
              guestName,
              mobile,
              roomNumber,
              checkInDate,
              checkOutDate,
              nights: quote.nights,
              roomSubtotal: quote.baseRoomTariff,
              bookingAmount: quote.bill.netSubtotal,
              totalPayable: quote.bill.grandTotal,
              gstRate: quote.isWithoutGst ? 0 : quote.resolvedSettings.roomGstRate,
              gstAmount: quote.bill.totalTax,
              isWithoutGst: quote.isWithoutGst,
              gstInvoice: !quote.isWithoutGst,
              roomRateIncludesGst: quote.gstMode === 'including_gst',
              extraPersonChargeApplied: quote.extraPersonTotal,
              advanceAmount: 0,
              amountPaid: 0,
              dueAmount: quote.bill.grandTotal,
              bookingSource: 'Website',
              status: 'Pending',
              isCheckedIn: false,
              paymentStatus: 'Unpaid',
              bookingDate: getTodayIst(),
            },
            null,
            ctx.nowIso,
            guestName
          );

          const notifRecord = {
            id: `NTF-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            hotelId: effectiveHotelId,
            recipientRole: 'All',
            title: `New Direct Booking (Needs Approval): ${guestName}`,
            message: `Guest ${guestName} (${mobile}) requested Room ${roomNumber} (${checkInDate} → ${checkOutDate}). Authoritative quote: ₹${quote.bill.grandTotal}.`,
            type: 'booking',
            severity: 'warning',
            isRead: false,
            createdAt: ctx.nowIso.replace('T', ' ').slice(0, 16),
            linkPath: '/admin/frontDesk/reservations',
            entityId: bkgId,
            dedupeKey: `${effectiveHotelId}:booking:pending:${bkgId}`,
          };

          const auditRecord = {
            id: deps.generateAuditId('AUD'),
            hotelId: effectiveHotelId,
            timestamp: ctx.nowIso,
            action: 'Direct Guest Booking Submitted (Pending Approval)',
            performedBy: `${guestName} (Guest Booking Link)`,
            actorRole: 'Guest',
            details: `Guest ${guestName} (${mobile}) submitted Direct Booking #${bkgId} for Room ${roomNumber} (${checkInDate} → ${checkOutDate}). Total: ₹${quote.bill.grandTotal}.`,
          };

          stateData.bookings = [...bookingsList.filter((b) => b && b.id !== bkgId), newBookingRecord];
          stateData.notifications = [notifRecord, ...(Array.isArray(stateData.notifications) ? stateData.notifications : [])];
          stateData.auditLogs = [auditRecord, ...(Array.isArray(stateData.auditLogs) ? stateData.auditLogs : [])];

          return {
            result: {
              status: 200,
              body: { success: true, data: newBookingRecord, booking: newBookingRecord, notification: notifRecord, bill: quote.bill },
            },
          };
        },
      });
      return committed.result;
    }
  );

  return exec.payload;
}

/**
 * Authoritative Public QR Digital Menu Order (recomputes prices & food GST from DB,
 * eliminates client grandTotal trust and duplicate extraCharge/pendingAmount on replays).
 */
export async function executeAuthoritativeDigitalMenuOrder(
  deps: StayOperationDeps,
  params: { targetHotelId: string; order: AnyRec; idempotencyKey?: string }
) {
  const { targetHotelId, order } = params;
  if (!order || !Array.isArray(order.items) || order.items.length === 0) {
    return { status: 400, body: { success: false, error: 'Please add at least one item to the order.' } };
  }
  const orderId = String(order.id || `order-qr-${Date.now()}`);
  // Room / table is optional: only a checked-in room puts the order on a room bill.
  const cleanRoom = String(order.roomNumber ?? '').trim().slice(0, 40);

  const exec = await withIdempotency(
    deps,
    targetHotelId,
    'digital_menu_order',
    params.idempotencyKey || orderId,
    async () => {
      const committed = await commitAuthoritativeStateMutation<OpHttpResult>({
        db: deps.db,
        rawDb: deps.rawDb,
        mongoClient: deps.mongoClient,
        isSandbox: deps.isSandbox,
        withLock: deps.withLock,
        changedKeys: new Set(['posOrders', 'checkins']),
        syncMemState: deps.syncMemState,
        syncDomains: deps.syncDomains,
        mutate: async (stateData, ctx) => {
          const hotel = resolveHotelRecord(stateData, targetHotelId);
          if (!hotel) {
            return {
              abortPersist: true,
              result: { status: 404, body: { success: false, error: 'Hotel property not found.' } },
            };
          }

          const existingOrders: AnyRec[] = Array.isArray(stateData.posOrders) ? stateData.posOrders : [];
          const existingSame = existingOrders.find((o) => o && o.id === orderId);
          if (existingSame) {
            return {
              abortPersist: true,
              result: { status: 200, body: { success: true, replayed: true, order: existingSame } },
            };
          }

          const existingCheckins: AnyRec[] = Array.isArray(stateData.checkins) ? stateData.checkins : [];
          const activeStay = !cleanRoom ? undefined : existingCheckins.find(
            (c) =>
              c &&
              (c.hotelId || 'hotel-1') === targetHotelId &&
              !c.checkedOutDateTime &&
              c.status !== 'Checked Out' &&
              (String(c.roomNumber).trim().toLowerCase() === cleanRoom.toLowerCase() ||
                (Array.isArray(c.bookedRooms) &&
                  c.bookedRooms.some((br: AnyRec) => String(br?.roomNumber).trim().toLowerCase() === cleanRoom.toLowerCase())))
          );

          const authPos = computeAuthoritativePosBill({
            stateData,
            hotelId: targetHotelId,
            allowManualPriceOverride: false,
            payload: {
              items: order.items,
              applyGst: hotel.isGstEnabled !== false,
              date: getTodayIst(),
            },
          });

          const orderNumber = String(
            order.orderNumber || `QR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
          );
          const todayIst = getTodayIst();
          const enrichedItems = authPos.lineDetails.map((ld, idx) => ({
            ...(order.items[idx] || {}),
            itemId: ld.itemId,
            itemName: ld.itemName,
            price: ld.unitPrice,
            taxRate: ld.taxRate,
            quantity: ld.quantity,
            total: r2(ld.unitPrice * ld.quantity),
          }));

          const enrichedOrder = stampEntityVersion(
            {
              ...order,
              id: orderId,
              orderNumber,
              hotelId: targetHotelId,
              roomNumber: cleanRoom,
              checkinId: activeStay?.id || order.checkinId,
              checkInId: activeStay?.id || order.checkInId,
              folioChargeId: activeStay ? `EC-POS-${orderId}` : order.folioChargeId,
              items: enrichedItems,
              subtotal: authPos.bill.subtotal,
              discount: authPos.bill.discount,
              taxAmount: authPos.bill.totalTax,
              cgst: authPos.bill.cgst,
              sgst: authPos.bill.sgst,
              grandTotal: authPos.bill.grandTotal,
              gstRate: authPos.gstEnabled ? authPos.foodGstRate : 0,
              isWithoutGst: !authPos.gstEnabled,
              date: todayIst,
              orderType: activeStay ? 'Room Service' : (order.orderType === 'Takeaway' ? 'Takeaway' : 'Dine In'),
              ...(activeStay || !cleanRoom ? {} : { tableNumber: cleanRoom }),
              paymentMethod: activeStay ? 'Room Charge' : 'Cash',
              paymentStatus: 'Unpaid',
              postToRoomBill: Boolean(activeStay),
            },
            null,
            ctx.nowIso,
            'Digital QR Menu'
          );

          stateData.posOrders = [enrichedOrder, ...existingOrders.filter((o) => o && o.id !== orderId)];

          let updatedStay: AnyRec | null = null;
          if (activeStay) {
            const folioChargeId = `EC-POS-${orderId}`;
            const itemsSummary = enrichedItems.map((i) => `${i.itemName} x${i.quantity}`).join(', ');
            const extraChargeEntry = {
              id: folioChargeId,
              category: 'Food',
              sourceType: 'pos_order',
              sourceId: orderId,
              amount: enrichedOrder.subtotal,
              preTaxAmount: enrichedOrder.subtotal,
              amountIncludesGst: false,
              taxAmount: enrichedOrder.taxAmount,
              gstRate: enrichedOrder.gstRate,
              isWithoutGst: enrichedOrder.isWithoutGst,
              date: todayIst,
              description: `QR Menu Order #${orderNumber} (${itemsSummary})`,
              dateTime: ctx.nowIso,
              addedBy: 'Digital QR Menu',
            };
            stateData.checkins = existingCheckins.map((c) => {
              if (!c || c.id !== activeStay.id) return c;
              const prevExtras: AnyRec[] = Array.isArray(c.extraCharges) ? c.extraCharges : [];
              if (prevExtras.some((e) => e && (e.id === folioChargeId || (e.sourceType === 'pos_order' && e.sourceId === orderId)))) {
                updatedStay = c;
                return c;
              }
              const nextCi: AnyRec = {
                ...c,
                extraCharges: [...prevExtras, extraChargeEntry],
              };
              const bookingsList: AnyRec[] = Array.isArray(stateData.bookings) ? stateData.bookings : [];
              const linkedBkg = bookingsList.find(
                (b) => b && (b.id === c.id || (c.bookingId && b.id === c.bookingId))
              );
              const rebuilt = buildStayBill({
                booking: linkedBkg || null,
                checkin: nextCi,
                posOrders: stateData.posOrders,
                waterBottles: Array.isArray(stateData.waterBottles) ? stateData.waterBottles : [],
                laundryOrders: Array.isArray(stateData.laundryOrders) ? stateData.laundryOrders : [],
                rooms: Array.isArray(stateData.rooms) ? stateData.rooms : [],
                hotelSettings: hotel,
              });
              updatedStay = stampEntityVersion(
                {
                  ...nextCi,
                  totalAmount: rebuilt.bill.grandTotal,
                  pendingAmount: rebuilt.bill.balance,
                },
                c,
                ctx.nowIso,
                'Digital QR Menu'
              );
              return updatedStay;
            });
          }

          return {
            result: {
              status: 200,
              body: {
                success: true,
                order: enrichedOrder,
                checkin: updatedStay,
                stateRevision: ctx.revision,
              },
            },
          };
        },
      });
      return committed.result;
    }
  );

  return exec.payload;
}

/**
 * Authoritative Check-In Execution (`POST /api/billing/stays/checkin`).
 * Computes authoritative room/extra-bed/extra-person/early-checkin/discount/GST,
 * allocates GRC atomically, syncs CheckIn + Booking + Room + Water Stock + optional Invoice.
 */
