import { useState } from 'react';
import { BookingRecord, FinanceVoucherRecord, PaymentRecordItem, RoomAsset } from '@directstay/shared/types/hub';
import { addDaysStr, getLocalTodayDateStr, hasBookingDateOverlap } from '../../../shared/lib/formatters';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { extractExplicitRoomTax } from '@directstay/shared/billing/dashboardRoomTax';
import { buildStayBill } from '@directstay/shared/billing/stayBilling';
import { showToast } from '@directstay/shared/lib/toast';
import { type FinanceVoucher } from '@directstay/shared/types/pms';

export function useHubStayActions(ctx: any): any {
  const {
    selectedHotelId,
    loggedInUser,
    appRooms,
    appBookings,
    appCheckins,
    appWaterBottles,
    appPosOrders,
    appVouchers,
    appLaundryOrders,
    onUpdateCheckins,
    onUpdateVouchers,
    billSettings,
    bookings,
    rooms,
    setVouchers,
    selectedBookingForDrawer,
    setSelectedBookingForDrawer,
    syncRoomsToDb,
    syncBookingsToDb,
    logAudit,
  } = ctx;

  // Continue / Late Check-Out from the room drawer and the Front Office lists open the same Extend Stay /
  // Late Check-Out box as In-House Guests: new check-out date, a rate for each added night, the late fee, a
  // room-free check on the server and the audit log. Only a stay without a check-in record uses the old +1 night.
  const [stayTariffTarget, setStayTariffTarget] = useState<{ mode: 'extend' | 'late'; checkinId: string } | null>(null);
  const openStayTariff = (bookingId: string, mode: 'extend' | 'late' = 'extend'): boolean | void => {
    const linked = (appCheckins || []).filter(
      (c: any) => c && (String(c.id) === String(bookingId) || String(c.bookingId || '') === String(bookingId))
    );
    const active = linked.find((c: any) => !/checked.?out/i.test(String(c.status || '')) && !c.isCheckedOut);
    if (!active) {
      if (mode === 'extend') return handleExtendStay(bookingId, 1);
      showToast('This guest has no active check-in. Open In-House Guests to record a late check-out.', 'error', 6000);
      return false;
    }
    setStayTariffTarget({ mode, checkinId: String(active.id) });
  };

  // 4. 12:00 PM Daily Stay Continuation / Extend Stay (+1 Night — preserves extra bed / extra person charges via buildStayBill, fixes H10!)
  const handleExtendStay = (bookingId: string, extraDays: number): boolean => {
    const targetBkg = bookings.find((b) => b.id === bookingId);
    if (!targetBkg) return false;

    const todayStr = getLocalTodayDateStr();
    const baseCheckout =
      targetBkg.checkOutDate && targetBkg.checkOutDate >= targetBkg.checkInDate
        ? targetBkg.checkOutDate
        : todayStr;
    const targetNewCheckOutDate = addDaysStr(baseCheckout, extraDays);
    const targetRooms = (targetBkg.roomNumbers || []).map((rn) => String(rn).trim()).filter(Boolean);

    // Block stay extension if any of the rooms already has an upcoming or continuing reservation overlapping the new dates
    const conflictingBooking = bookings.find((other) => {
      if (other.id === targetBkg.id) return false;
      if (
        other.isCheckedOut ||
        other.status === 'Checked Out' ||
        other.status === 'Cancelled' ||
        other.status === 'No-Show'
      ) {
        return false;
      }
      const otherRooms = (other.roomNumbers || []).map((rn) => String(rn).trim());
      const sharedRoom = targetRooms.find((rn) => otherRooms.includes(rn));
      if (!sharedRoom) return false;
      return hasBookingDateOverlap(
        {
          checkInDate: targetBkg.checkInDate,
          checkOutDate: targetNewCheckOutDate,
          isOpenStay: false,
          isActiveInHouse: false,
        },
        {
          checkInDate: other.checkInDate,
          checkOutDate: other.checkOutDate,
          isOpenStay: other.isOpenStay,
          isActiveInHouse: Boolean(other.isCheckedIn && !other.isCheckedOut),
        },
        todayStr
      );
    });

    if (conflictingBooking) {
      const sharedRooms = targetRooms.filter((rn) =>
        (conflictingBooking.roomNumbers || []).map((x) => String(x).trim()).includes(rn)
      );
      const conflictMsg = `Cannot extend stay to ${targetNewCheckOutDate}: Room ${sharedRooms.join(
        ', '
      )} already has Booking ${conflictingBooking.bookingNo} (${conflictingBooking.customerName}) for ${
        conflictingBooking.checkInDate
      } → ${
        conflictingBooking.isOpenStay ? 'Continuing / Open Stay' : conflictingBooking.checkOutDate
      }. Shift room or edit that reservation first.`;
      showToast(conflictMsg, 'error', 7000, 'Same-Room Booking Conflict');
      logAudit('Front Desk', 'Stay Extension Blocked (Room Conflict)', conflictMsg, 'warning');
      return false;
    }

    const nextBookings = bookings.map((b) => {
      if (b.id !== bookingId) return b;
      const oldNights = Math.max(1, Number(b.nights) || 1);
      const newNights = oldNights + extraDays;
      const newCheckOutDate = targetNewCheckOutDate;

      const oldBaseRoomTariff = b.requirements.reduce(
        (sum, r) => sum + r.unitPrice * Math.max(r.qty, r.assignedRooms.length || 1) * oldNights,
        0
      );
      const oldExtraBedOrPaxTotal = Math.max(0, r2((b.roomSubtotal || 0) - oldBaseRoomTariff));
      const extraBedOrPaxPerNight = r2(oldExtraBedOrPaxTotal / oldNights);

      const newBaseRoomTariff = b.requirements.reduce(
        (sum, r) => sum + r.unitPrice * Math.max(r.qty, r.assignedRooms.length || 1) * newNights,
        0
      );
      const preservedRoomSubtotal = r2(newBaseRoomTariff + extraBedOrPaxPerNight * newNights);

      const rawAppBkg = appBookings.find((ab) => ab.id === b.id);
      const linkedCheckin = appCheckins.find(
        (c) => c.id === b.id || (c as any).bookingId === b.id
      );

      const candidateBooking = {
        ...(rawAppBkg || {}),
        ...b,
        nights: newNights,
        checkOutDate: newCheckOutDate,
        roomSubtotal: preservedRoomSubtotal,
      };
      const candidateCheckin = linkedCheckin
        ? { ...linkedCheckin, checkOutDate: newCheckOutDate }
        : null;

      const { bill } = buildStayBill({
        booking: candidateBooking,
        checkin: candidateCheckin,
        posOrders: appPosOrders,
        laundryOrders: appLaundryOrders,
        waterBottles: appWaterBottles,
        rooms: appRooms,
        settings: billSettings,
        gstEnabledOverride: b.gstInvoice,
      });

      const computedRoomSubtotal = r2(
        bill.legacy.roomCharges +
          bill.legacy.extraBedCharges +
          bill.legacy.extraPersonCharges +
          bill.legacy.earlyCheckInCharges +
          bill.legacy.lateCheckOutCharges
      );
      const computedServicesTotal = r2(bill.subtotal - computedRoomSubtotal);

      const updated: BookingRecord = {
        ...b,
        nights: newNights,
        checkOutDate: newCheckOutDate,
        roomSubtotal: computedRoomSubtotal,
        otherServicesTotal: computedServicesTotal,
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

    if (onUpdateCheckins && appCheckins.length > 0) {
      const updatedTarget = nextBookings.find((b) => b.id === bookingId);
      if (updatedTarget) {
        onUpdateCheckins(
          appCheckins.map((c) =>
            c.id === bookingId || (c as any).bookingId === bookingId
              ? {
                  ...c,
                  checkOutDate: updatedTarget.checkOutDate,
                  nights: updatedTarget.nights,
                  ...(c.hasExtraBed && (c as any).extraBedNights ? { extraBedNights: updatedTarget.nights } : {}),
                  ...(c.hasExtraPerson && (c as any).extraPersonNights ? { extraPersonNights: updatedTarget.nights } : {}),
                }
              : c
          )
        );
      }
    }

    logAudit(
      'Front Desk',
      '12:00 PM Stay Extended (+1 Day)',
      `Extended stay by +${extraDays} Night(s) via Single Bill Calculator.`,
      'info'
    );
    return true;
  };

  // 5. In-House Room Shift / Change
  const handleChangeRoom = (bookingId: string, oldRoomNumber: string, newRoomNumber: string) => {
    const newRmObj = rooms.find((r) => r.number === newRoomNumber);
    const nextBookings = bookings.map((b) => {
      if (b.id !== bookingId) return b;
      const updatedRooms = b.roomNumbers.map((rn) =>
        rn === oldRoomNumber ? newRoomNumber : rn
      );
      const updatedReqs = b.requirements.map((req) => ({
        ...req,
        assignedRooms: req.assignedRooms.map((rn) =>
          rn === oldRoomNumber ? newRoomNumber : rn
        ),
      }));
      const updated: BookingRecord = {
        ...b,
        roomNumbers: updatedRooms,
        requirements: updatedReqs,
        roomCategorySummary: `${newRmObj?.name || `Room ${newRoomNumber}`} (Shifted from Rm ${oldRoomNumber})`,
      };
      if (selectedBookingForDrawer?.id === b.id) {
        setSelectedBookingForDrawer(updated);
      }
      return updated;
    });
    syncBookingsToDb(nextBookings);

    const nextRooms = rooms.map((rm) => {
      if (rm.number === oldRoomNumber) {
        return {
          ...rm,
          status: 'Dirty' as RoomAsset['status'],
          cleaningStatus: 'Dirty' as RoomAsset['cleaningStatus'],
          currentBookingId: undefined,
          currentGuestName: undefined,
        };
      }
      if (rm.number === newRoomNumber) {
        const targetBkg = bookings.find((b) => b.id === bookingId);
        return {
          ...rm,
          status: 'Occupied' as RoomAsset['status'],
          currentBookingId: bookingId,
          currentGuestName: targetBkg?.customerName || 'In-House Guest',
        };
      }
      return rm;
    });
    syncRoomsToDb(nextRooms);

    logAudit(
      'Front Desk',
      'In-House Room Shifted',
      `Shifted Booking ${bookingId} from Room ${oldRoomNumber} to Room ${newRoomNumber}. Old room marked Dirty.`,
      'warning'
    );
  };

  // 6. Cancel Reservation or Mark No-Show
  const handleCancelOrNoShowBooking = (
    bookingId: string,
    mode: 'Cancelled' | 'No-Show',
    refundAmount: number,
    reason: string
  ) => {
    let releasedRooms: string[] = [];
    let cancelledTarget: BookingRecord | null = null;
    const todayStr = getLocalTodayDateStr();
    const nowTimeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

    const nextBookings = bookings.map((b) => {
      if (b.id !== bookingId) return b;
      releasedRooms = b.roomNumbers;
      const origMethod = (b.payments?.find((p) => Number(p.amount) > 0)?.paymentMethod || 'UPI') as PaymentRecordItem['paymentMethod'];
      const refundPaymentItem: PaymentRecordItem | null =
        refundAmount > 0
          ? {
              id: `pay-ref-${b.id}`,
              bookingId: b.id,
              amount: -refundAmount,
              paymentMethod: origMethod,
              transactionId: `REF-${b.id}`,
              date: todayStr,
              time: nowTimeStr,
              recordedBy: loggedInUser || 'Front Desk',
              notes: reason ? `Refund: ${reason}` : 'Cancellation Refund',
            }
          : null;
      const filteredPayments = b.payments.filter((p) => p.id !== `pay-ref-${b.id}`);
      const updatedBkg: BookingRecord = {
        ...b,
        status: mode,
        paymentStatus: (refundAmount > 0 ? 'Refunded' : b.paymentStatus) as BookingRecord['paymentStatus'],
        refundAmount,
        cancellationReason: reason,
        dueAmount: 0,
        payments: refundPaymentItem ? [...filteredPayments, refundPaymentItem] : filteredPayments,
      };
      cancelledTarget = updatedBkg;
      return updatedBkg;
    });
    syncBookingsToDb(nextBookings);

    if (cancelledTarget && selectedBookingForDrawer?.id === bookingId) {
      setSelectedBookingForDrawer(cancelledTarget);
    }

    // Automatically record Refund Payment Voucher in Finance Hub when refundAmount > 0
    // (Do NOT create a duplicate EXP-REF-* operating expense; the negative booking refund payment already reduces collections.)
    if (refundAmount > 0 && cancelledTarget) {
      const targetRef = cancelledTarget as BookingRecord;
      const refundMethod = (targetRef.payments?.find((p) => Number(p.amount) > 0)?.paymentMethod || 'UPI') as FinanceVoucherRecord['paymentMethod'];
      const newVchId = `VCH-REF-${Date.now()}`;
      const vchNo = `PV-REF-${targetRef.bookingNo}`;
      const newVch: FinanceVoucherRecord = {
        id: newVchId,
        voucherNo: vchNo,
        type: 'Payment Voucher',
        date: todayStr,
        partyName: `${targetRef.customerName} (Booking #${targetRef.bookingNo})`,
        category: 'Guest Refund',
        paymentMethod: refundMethod,
        referenceNo: `REF-${targetRef.bookingNo}`,
        amount: refundAmount,
        narration: `Booking Cancellation Refund for #${targetRef.bookingNo} (${reason})`,
        preparedBy: loggedInUser || 'Front Desk',
      };
      setVouchers((prev) => [newVch, ...prev]);
      if (onUpdateVouchers) {
        const dbVch: FinanceVoucher = {
          id: newVchId,
          hotelId: selectedHotelId,
          voucherNumber: vchNo,
          voucherType: 'Payment Voucher',
          date: todayStr,
          partyName: newVch.partyName,
          category: 'Guest Refund',
          referenceNo: newVch.referenceNo,
          // Same value as before; the voucher type lists fewer payment methods than PaymentMethod
          paymentMethod: refundMethod as FinanceVoucher['paymentMethod'],
          amount: refundAmount,
          narration: newVch.narration,
          preparedBy: newVch.preparedBy,
          status: 'Issued',
        };
        onUpdateVouchers([dbVch, ...appVouchers]);
      }
    }

    if (releasedRooms.length > 0) {
      const nextRooms = rooms.map((rm) =>
        releasedRooms.includes(rm.number)
          ? {
              ...rm,
              status: 'Available' as RoomAsset['status'],
              currentBookingId: undefined,
              currentGuestName: undefined,
            }
          : rm
      );
      syncRoomsToDb(nextRooms);
    }

    logAudit(
      'Front Desk',
      `Reservation Marked ${mode}`,
      `Marked booking ${bookingId} as ${mode}. Refund authorized: ₹${refundAmount}. Reason: ${reason}`,
      'warning'
    );
  };


  return {
    handleExtendStay,
    openStayTariff,
    stayTariffTarget,
    setStayTariffTarget,
    handleChangeRoom,
    handleCancelOrNoShowBooking,
  };
}
