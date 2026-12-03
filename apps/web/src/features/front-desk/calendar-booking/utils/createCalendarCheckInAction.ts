import { Room, Booking, GuestCheckIn, PaymentRecord } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { callAuthoritativeBillingApi, generateIdempotencyKey, hasAuthSessionToken, publishAuthoritativeStatePatch } from '../../../../data/billingApi';
import { extractBookingRooms, isRoomDirtyState, isRoomOutOfOrderState } from '../utils/calendarDates';
import type { createCalendarEditActions } from '../utils/createCalendarEditActions';

export function createCalendarCheckInAction(model: ReturnType<typeof createCalendarEditActions>) {
  const {
    activeBookingModal, setBookingModalMode, rooms, canAuthoriseRoomOverride, checkInOverrideConfirmed,
    checkInOverrideReason, onAddAuditLog, loggedInUser, currentRole, hubBookings, onOpenCheckInHub,
    setActiveBookingModal, todayStr, checkins, onUpdateBookings, onUpdateCheckins, onUpdateRooms,
    bookings,
  } = model;

  const handleCheckInFromModal = async (useFullGrcDesk: boolean) => {
    if (!activeBookingModal) return;
    const assignedRooms = extractBookingRooms(activeBookingModal);
    if (assignedRooms.length === 0) {
      showToast('Please assign an available room first before checking in.', 'warning');
      setBookingModalMode('edit');
      return;
    }

    const unreadyRooms = assignedRooms
      .map((rn) => rooms.find((r) => r.number === rn))
      .filter((r): r is Room => Boolean(r && (isRoomDirtyState(r) || isRoomOutOfOrderState(r))));

    if (unreadyRooms.length > 0) {
      const roomLabels = unreadyRooms
        .map((r) => `Room ${r.number} (${r.cleaningStatus || r.status})`)
        .join(', ');
      if (!canAuthoriseRoomOverride) {
        showToast(
          `Check-In Blocked: ${roomLabels} is not Clean/Ready. Please mark it Clean in Housekeeping or request Manager/Admin override.`,
          'error'
        );
        return;
      }
      if (!checkInOverrideConfirmed || !checkInOverrideReason.trim()) {
        showToast(
          `${roomLabels} requires Authorised Override confirmation and reason before check-in.`,
          'warning'
        );
        return;
      }
      onAddAuditLog?.(
        'Authorised Room Check-In Override',
        `${loggedInUser} (${currentRole}) overrode housekeeping/maintenance block on ${roomLabels} for ${activeBookingModal.guestName}. Reason: ${checkInOverrideReason.trim()}`
      );
    }

    const matchedHub = hubBookings.find((hb) => hb.id === activeBookingModal.id);
    if (useFullGrcDesk && matchedHub && onOpenCheckInHub) {
      setActiveBookingModal(null);
      onOpenCheckInHub(matchedHub);
      return;
    }

    // Direct instant check-in
    const updatedBkg: Booking = {
      ...activeBookingModal,
      status: 'Checked In' as any,
      isCheckedIn: true,
    };

    const nightsCount = Math.max(1, Number(activeBookingModal.nights) || 1);
    const bkgSub = Number(activeBookingModal.roomSubtotal ?? activeBookingModal.bookingAmount ?? 0);
    const resolvedRate =
      bkgSub > 0
        ? r2(bkgSub / nightsCount)
        : rooms.find((r) => r.number === assignedRooms[0])?.rate || 0;
    const calBkgPays: PaymentRecord[] = Array.isArray((activeBookingModal as any).payments) && (activeBookingModal as any).payments.length > 0
      ? (activeBookingModal as any).payments
      : Array.isArray((activeBookingModal as any).paymentHistory) && (activeBookingModal as any).paymentHistory.length > 0
      ? (activeBookingModal as any).paymentHistory.map((p: any, idx: number) => ({
          id: p.id || `PAY-${activeBookingModal.id}-adv-${idx + 1}`,
          amount: r2(Number(p.amount) || 0),
          paymentMethod: p.paymentMethod || p.method || activeBookingModal.paymentMethod || 'Cash',
          paymentType: 'Advance Deposit',
          dateTime: p.dateTime || `${p.date || activeBookingModal.checkInDate || todayStr}T12:00:00`,
          notes: p.notes || 'Advance deposit',
        }))
      : Number(activeBookingModal.advanceAmount) > 0
      ? [
          {
            id: `PAY-${activeBookingModal.id}-adv`,
            amount: r2(Number(activeBookingModal.advanceAmount)),
            paymentMethod: (activeBookingModal.paymentMethod || 'Cash') as any,
            paymentType: 'Advance Deposit',
            dateTime: `${activeBookingModal.checkInDate || todayStr}T12:00:00`,
            notes: 'Advance deposit',
          },
        ]
      : [];
    const calAdvTotal = r2(
      calBkgPays.length > 0
        ? calBkgPays.reduce((s, p) => s + Number(p.amount || 0), 0)
        : Number(activeBookingModal.advanceAmount) || 0
    );
    const calCashPaid = r2(
      calBkgPays
        .filter((p) => String(p.paymentMethod || '').toLowerCase() === 'cash')
        .reduce((s, p) => s + Number(p.amount || 0), 0)
    );
    const calOnlinePaid = r2(Math.max(0, calAdvTotal - calCashPaid));
    const totalWithTax =
      Number((activeBookingModal as any).totalPayable) > 0
        ? r2(Number((activeBookingModal as any).totalPayable))
        : r2((Number(activeBookingModal.bookingAmount) || 0) + (Number(activeBookingModal.gstAmount) || 0));

    const existsChk = checkins.some(
      (c) => c.id === activeBookingModal.id || (c as any).bookingId === activeBookingModal.id
    );
    const newChk: GuestCheckIn = {
      id: activeBookingModal.id,
      hotelId: activeBookingModal.hotelId || rooms[0]?.hotelId,
      bookingId: activeBookingModal.id,
      guestName: activeBookingModal.guestName,
      mobile: activeBookingModal.mobile,
      emailAddress: activeBookingModal.email || '',
      aadhaarNumber: activeBookingModal.aadhaarNumber || '',
      nationality: 'Indian',
      address: activeBookingModal.address || '',
      city: '',
      state: '',
      roomNumber: assignedRooms.join(', '),
      roomRate: resolvedRate,
      bookedRooms: activeBookingModal.bookedRooms,
      hasExtraBed: Boolean((activeBookingModal as any).hasExtraBed),
      extraBedCount: (activeBookingModal as any).extraBedCount,
      extraBedRate: (activeBookingModal as any).extraBedRate,
      hasExtraPerson: Boolean((activeBookingModal as any).hasExtraPerson || Number((activeBookingModal as any).extraPersonChargeApplied || 0) > 0),
      extraPersonChargeApplied: (activeBookingModal as any).extraPersonChargeApplied,
      discount: Number((activeBookingModal as any).discountAmount ?? (activeBookingModal as any).discount ?? 0) || 0,
      discountAmount: Number((activeBookingModal as any).discountAmount ?? (activeBookingModal as any).discount ?? 0) || 0,
      checkInDate: activeBookingModal.checkInDate,
      checkOutDate: activeBookingModal.checkOutDate,
      nights: nightsCount,
      numGuests: (activeBookingModal.adults || 2) + (activeBookingModal.children || 0),
      baseAmount: Number(activeBookingModal.bookingAmount) || 0,
      advanceAmount: calAdvTotal,
      cashAmountPaid: calCashPaid,
      onlineAmountPaid: calOnlinePaid,
      payments: calBkgPays,
      paymentMethod: activeBookingModal.paymentMethod,
      totalAmount: totalWithTax,
      pendingAmount: Math.max(0, r2(totalWithTax - calAdvTotal)),
      gstRate: Number(activeBookingModal.gstRate) || 0,
      gstAmount: Number(activeBookingModal.gstAmount) || 0,
      isWithoutGst: Boolean((activeBookingModal as any).isWithoutGst),
      roomRateIncludesGst: Boolean((activeBookingModal as any).roomRateIncludesGst),
      ...((activeBookingModal as any).isNc ? { isNc: true } : {}),
      dateTime: new Date().toISOString(),
      status: 'Active',
    };

    if (hasAuthSessionToken()) {
      try {
        const authRes = await callAuthoritativeBillingApi(
          '/api/billing/stays/checkin',
          {
            hotelId: activeBookingModal.hotelId || rooms[0]?.hotelId,
            bookingId: activeBookingModal.id,
            booking: updatedBkg,
            checkin: newChk,
            checkInDate: newChk.checkInDate,
            checkOutDate: newChk.checkOutDate,
            roomRate: newChk.roomRate,
            discountType: 'flat',
            discountValue: newChk.discountAmount || 0,
            gstMode:
              (newChk as any).isNc || newChk.isWithoutGst
                ? 'non_gst'
                : newChk.roomRateIncludesGst
                ? 'including_gst'
                : 'gst_extra',
            gstRate: newChk.gstRate,
            generateCheckinInvoice: false,
          },
          { idempotencyKey: generateIdempotencyKey(`cal-modal-ci-${activeBookingModal.id}`) }
        );
        if (authRes?.bookings) onUpdateBookings(authRes.bookings);
        if (authRes?.checkins && onUpdateCheckins) onUpdateCheckins(authRes.checkins);
        if (authRes?.rooms) onUpdateRooms(authRes.rooms);
        publishAuthoritativeStatePatch({
          hotelId: activeBookingModal.hotelId || rooms[0]?.hotelId,
          stateRevision: authRes.stateRevision,
          mergeMode: authRes.mergeMode || 'upsert',
          bookings: authRes.bookings,
          checkins: authRes.checkins,
          rooms: authRes.rooms,
          invoices: authRes.invoices,
          auditLogs: authRes.auditLogs,
        });
        onAddAuditLog?.(
          'Guest Checked In via Stay Overview',
          `Checked in ${activeBookingModal.guestName} into Room ${assignedRooms.join(', ')}.`
        );
        showToast(`Checked in ${activeBookingModal.guestName} to Room ${assignedRooms.join(', ')}!`, 'success');
        setActiveBookingModal(null);
        return;
      } catch (err: any) {
        showToast(err?.message || 'Check-in failed on server. Please retry.', 'error');
        return;
      }
    }

    onUpdateBookings(bookings.map((b) => (b.id === activeBookingModal.id ? updatedBkg : b)));

    if (onUpdateCheckins && !existsChk) {
      onUpdateCheckins([newChk, ...checkins]);
    }

    onUpdateRooms(
      rooms.map((rm) =>
        assignedRooms.includes(rm.number)
          ? { ...rm, status: 'Occupied', cleaningStatus: 'Clean' }
          : rm
      )
    );
    onAddAuditLog?.(
      'Guest Checked In via Stay Overview',
      `Checked in ${activeBookingModal.guestName} into Room ${assignedRooms.join(', ')}.`
    );
    showToast(`Checked in ${activeBookingModal.guestName} to Room ${assignedRooms.join(', ')}!`, 'success');
    setActiveBookingModal(null);
  };

  // Check-Out Action from Stay Overview Modal

  return {
    ...model,
    handleCheckInFromModal,
  };
}
