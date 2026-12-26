import { BookingRecord, HousekeepingTask, InvoiceRecord, RoomAsset } from '@directstay/shared/types/hub';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { extractExplicitRoomTax } from '@directstay/shared/billing/dashboardRoomTax';
import { showToast } from '@directstay/shared/lib/toast';
import { callAuthoritativeBillingApi, generateIdempotencyKey, publishAuthoritativeStatePatch } from '../../../data/billingApi';

export async function runAuthoritativeCheckoutClearance(ctx: any): Promise<boolean> {
  const { effectiveCheckOutDate, setActiveTab, selectedHotelId, hotelSettings, billSettings, setInvoiceSubTab, setBookings, rooms, setRooms, setInvoices, setTasks, setVouchers, selectedBookingForDrawer, setSelectedBookingForDrawer, setCheckoutClearanceBooking, setInvoiceModalState, payload, targetBkg, todayStr, nowTimeStr, checkoutDate, existingPrimaryInv, effectiveGstEnabled, trulyNewServices, additionalCharges, additionalPayments, linkedCheckin, folio, bill, roomSubtotal, updatedOtherServicesTotal, safeRoomNums, updatedBooking, resolvedInvId, resolvedInvNumber, effectivePayMethod, clearanceVouchers, clearanceDbVouchers } = ctx;
      try {
        const authRes = await callAuthoritativeBillingApi(
          '/api/billing/checkout/finalize',
          {
            hotelId: selectedHotelId,
            bookingId: targetBkg.id,
            checkinId: linkedCheckin?.id || targetBkg.id,
            checkOutDate: effectiveCheckOutDate,
            gstMode: !effectiveGstEnabled
              ? 'non_gst'
              : payload.roomRateIncludesGst ?? billSettings.roomRateIncludesGst
              ? 'including_gst'
              : 'gst_extra',
            overrideGstRate: effectiveGstEnabled ? Number(payload.updatedGstRate ?? billSettings.roomGstRate) : 0,
            discountOverride: payload.updatedDiscount,
            ...(payload.billableNightsOverride !== undefined ? { billableNightsOverride: payload.billableNightsOverride } : {}),
            addedServices: trulyNewServices,
            additionalCharges,
            additionalPayments,
            vouchers: clearanceDbVouchers,
            splitRoomAndFood: Boolean(payload.isFoodRoomSplitSettled),
            ...(payload.guestEdits && Object.keys(payload.guestEdits).length > 0 ? { guestEdits: payload.guestEdits } : {}),
          },
          { idempotencyKey: generateIdempotencyKey(`hub-co-${targetBkg.id}`) }
        );

        const srvInv = authRes?.invoice;
        const srvBill = authRes?.bill || bill;
        const srvInvNo = srvInv?.invoiceNumber || resolvedInvNumber;
        const srvInvRec: InvoiceRecord = {
          id: srvInv?.id || resolvedInvId,
          invoiceNumber: srvInvNo,
          bookingId: updatedBooking.id,
          bookingNo: updatedBooking.bookingNo,
          gstRate: srvBill.headlineGstRate ?? bill.headlineGstRate,
          isWithoutGst: srvInv?.isWithoutGst ?? !srvBill.isGstInvoice,
          isSeparateInvoice: false,
          isFoodRoomSplitSettled: Boolean(payload.isFoodRoomSplitSettled),
          invoiceScope:
            updatedOtherServicesTotal > 0 ? 'Booking + Other Services' : 'Only Booking',
          customerName: updatedBooking.customerName,
          mobile: updatedBooking.mobile || '',
          companyName: updatedBooking.companyName,
          gstNumber: srvBill.isGstInvoice ? updatedBooking.companyGst : undefined,
          nationality: updatedBooking.nationality,
          comingFrom: updatedBooking.comingFrom,
          goingTo: updatedBooking.goingTo,
          tourNo: updatedBooking.tourNo || updatedBooking.voucherNumber,
          roomNumbers: safeRoomNums,
          checkInDateTime: updatedBooking.checkInDate,
          checkOutDateTime: effectiveCheckOutDate,
          bookedOnDateTime: updatedBooking.bookedOn || updatedBooking.checkInDate,
          nights: folio.nights,
          roomCharges: srvBill.legacy?.roomCharges ?? roomSubtotal,
          otherServicesCharges: updatedOtherServicesTotal,
          foodCharges: srvBill.legacy?.foodCharges ?? bill.legacy.foodCharges,
          waterCharges: srvBill.legacy?.waterCharges ?? bill.legacy.waterCharges,
          laundryCharges: srvBill.legacy?.laundryCharges ?? bill.legacy.laundryCharges,
          serviceCharges: srvBill.legacy?.serviceCharges ?? bill.legacy.serviceCharges,
          extraBedCharges: srvBill.legacy?.extraBedCharges ?? bill.legacy.extraBedCharges,
          extraPersonCharges: srvBill.legacy?.extraPersonCharges ?? bill.legacy.extraPersonCharges,
          earlyCheckInCharges: srvBill.legacy?.earlyCheckInCharges ?? bill.legacy.earlyCheckInCharges,
          lateCheckOutCharges: srvBill.legacy?.lateCheckOutCharges ?? bill.legacy.lateCheckOutCharges,
          fineCharges: srvBill.legacy?.fineCharges ?? bill.legacy.fineCharges,
          otherCharges: r2((srvBill.legacy?.otherCharges ?? 0) + (srvBill.legacy?.fineCharges ?? 0)),
          subtotal: srvBill.subtotal,
          discount: srvBill.discount,
          taxableAmount: srvBill.taxableAmount,
          cgst: srvBill.cgst,
          sgst: srvBill.sgst,
          totalTax: srvBill.totalTax,
          grandTotal: srvBill.grandTotal,
          amountPaid: srvBill.receipts,
          balanceDue: srvBill.balance,
          refundDue: srvBill.refundDue,
          paymentStatus: srvBill.paymentStatus,
          paymentMethod: effectivePayMethod,
          invoiceStatus: 'Finalized',
          isSuperseded: false,
          createdAt: srvInv?.dateCreated || existingPrimaryInv?.createdAt || checkoutDate,
          ledgerLines: srvBill.lines,
          taxRows: srvBill.taxRows,
          amountInWords: srvBill.amountInWords,
          billEngine: 'v2',
        };

        const canonicalBkg: BookingRecord = {
          ...updatedBooking,
          discountAmount: srvBill.discount,
          taxRate: srvBill.headlineGstRate ?? updatedBooking.taxRate,
          taxAmount: srvBill.totalTax,
          roomTaxAmount: extractExplicitRoomTax(srvBill.roomTax),
          totalPayable: srvBill.grandTotal,
          amountPaid: srvBill.receipts,
          dueAmount: srvBill.balance,
          gstInvoice: srvBill.isGstInvoice,
        };

        setBookings((prev) => prev.map((b) => (b.id === canonicalBkg.id ? canonicalBkg : b)));
        if (selectedBookingForDrawer?.id === canonicalBkg.id) {
          setSelectedBookingForDrawer(canonicalBkg);
        }
        setInvoices((prev) =>
          existingPrimaryInv
            ? prev.map((inv) => (inv.id === existingPrimaryInv.id || inv.id === srvInvRec.id ? srvInvRec : inv))
            : [srvInvRec, ...prev]
        );
        if (clearanceVouchers.length > 0) {
          setVouchers((prev) => [...clearanceVouchers, ...prev]);
        }

        const shouldAutoDirtySrv = hotelSettings?.autoMarkDirtyOnCheckout !== false;
        setRooms((prev) =>
          prev.map((rm) =>
            safeRoomNums.includes(rm.number)
              ? {
                  ...rm,
                  status: (shouldAutoDirtySrv ? 'Dirty' : 'Available') as RoomAsset['status'],
                  cleaningStatus: (shouldAutoDirtySrv ? 'Dirty' : 'Clean') as RoomAsset['cleaningStatus'],
                  currentBookingId: undefined,
                  currentGuestName: undefined,
                }
              : rm
          )
        );

        publishAuthoritativeStatePatch({
          hotelId: selectedHotelId,
          stateRevision: authRes.stateRevision,
          mergeMode: authRes.mergeMode,
          bookings: authRes.bookings,
          checkins: authRes.checkins,
          invoices: authRes.invoices,
          rooms: authRes.rooms,
          vouchers: authRes.vouchers,
          auditLogs: authRes.auditLogs,
        });

        if (shouldAutoDirtySrv) {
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
              notes: `Post-Checkout Turnaround Cleaning & Inspection for Booking ${canonicalBkg.bookingNo} (${canonicalBkg.customerName})`,
              description: `Post-Checkout Turnaround Cleaning & Inspection for Booking ${canonicalBkg.bookingNo} (${canonicalBkg.customerName})`,
              taskType: 'Cleaning',
              assignedTo: rmObj?.assignedStaff || 'Unassigned',
              timing: `${todayStr} ${nowTimeStr}`,
              status: 'Pending',
              checklist: ['Strip & replace bedsheets', 'Sanitize bathroom & floor', 'Inspect mini-bar & restock water bottles'],
              autoCreatedFromBookingId: canonicalBkg.id,
            };
          });
          setTasks((prev) => [...newAutoTasks, ...prev]);
        }

        setCheckoutClearanceBooking(null);
        setSelectedBookingForDrawer(null);
        setActiveTab('invoice');
        setInvoiceSubTab('all');
        setInvoiceModalState({
          booking: canonicalBkg,
          scope: 'Booking + Other Services',
          invoiceRecord: srvInvRec,
        });
        showToast(`Check-out complete! Invoice ${srvInvNo} finalized on server.`, 'success');
        return;
      } catch (err: any) {
        showToast(err?.message || 'Checkout failed on server. Please retry.', 'error');
        return;
      }
  return true;
}
