import React from 'react';
import { Booking, Room } from '@directstay/shared/types/pms';
import { getCurrentTimeStr } from '@directstay/shared/dates/stayTimeUtils';
import { showToast } from '@directstay/shared/lib/toast';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { requestAtomicGrcNumber, toGrcPrintData } from '@directstay/shared/billing/stayBilling';
import { renderGrcHtml } from '@directstay/shared/print/printTemplates';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import { buildReservationsCsv, canPerformReservationAction, EnrichedReservationItem, formatDisplayTime12h, formatShortHumanDate } from '../../reservationHelpers';
import { getTodayDateStr } from '../utils/reservationDates';
import type { useReservationList } from '../hooks/useReservationList';

export function createReservationPrintActions(model: ReturnType<typeof useReservationList>) {
  const {
    filteredReservations, hotelSettings, billSettings, statusFilter, segmentFilter, currentRole,
    onCheckIn, rooms, setDirtyOverrideTarget, onAddAuditLog, loggedInUser, onCheckOut,
    setCheckoutModalTarget, setCheckoutSettleAmount, setCheckoutSettleMethod, setCheckoutSettleRef,
    checkoutModalTarget, checkoutSettleAmount, checkoutSettleMethod, checkoutSettleRef, bookings,
    onUpdateBookings, onUpdateCheckins, checkins, onUpdateRooms, setRoomChangeTarget,
    setRoomChangeSelection, setRoomChangeReason, setRoomChangeError,
  } = model;

  const handleExportExcel = () => {
    if (filteredReservations.length === 0) {
      showToast('No reservations match the current filters to export.', 'warning');
      return;
    }
    const csv = buildReservationsCsv(filteredReservations);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `DirectStay_Reservations_${getTodayDateStr()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Exported ${filteredReservations.length} reservation(s) to Excel CSV.`, 'success');
  };

  const handlePrintBlankGrc = () => {
    const d = new Date();
    const formattedToday = `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
    const html = renderGrcHtml({
      hotel: {
        name: hotelSettings?.name || 'DirectStay Hotel',
        address: hotelSettings?.address || '',
        phone: hotelSettings?.phone || hotelSettings?.contactPhone || '',
        email: hotelSettings?.email || '',
        gstNumber: hotelSettings?.gstNumber || '',
        logoUrl: hotelSettings?.logoUrl || hotelSettings?.logo || '',
      },
      regNo: '____________________',
      date: formattedToday,
      guestName: '',
      address: '',
      city: '',
      state: '',
      nationality: '',
      mobile: '',
      adults: '____',
      children: '____',
      arrival: '____________________',
      departure: '____________________',
      roomNo: '________',
      roomType: '________________',
      roomCharge: '________',
      planName: '________',
      taxMode: '________',
      bookingNo: '________________',
      company: '',
      voucherNo: '',
      guestIdType: '',
      guestIdNumber: '',
      checkInTime: hotelSettings?.checkInTime || '12:00 PM',
      checkOutTime: hotelSettings?.checkOutTime || '11:00 AM',
    });
    openPrintWindow(html);
  };

  const handlePrintFilledGrc = async (item: EnrichedReservationItem) => {
    const persistedRegNo = String(
      (item.linkedCheckin as any)?.grcNumber || (item.booking as any)?.grcNumber || ''
    ).trim();
    const regNo =
      persistedRegNo ||
      (await requestAtomicGrcNumber({
        existingGrc: persistedRegNo,
        checkinId: item.linkedCheckin?.id || item.booking.id,
        bookingId: item.booking.id,
        settings: billSettings,
      })) ||
      'PENDING (Assigned at Check-In)';
    const grcData = toGrcPrintData({
      hotel: hotelSettings || {},
      regNo,
      booking: item.booking,
      checkin: item.linkedCheckin || undefined,
      settings: billSettings,
    });
    const html = renderGrcHtml(grcData);
    openPrintWindow(html);
  };

  const handlePrintReservationsList = () => {
    const rowsHtml = filteredReservations
      .map(
        (item, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td><strong>${item.booking.id}</strong><br/><span style="color:#666;font-size:10px">${item.primarySegment}</span></td>
          <td><strong>${item.booking.guestName}</strong><br/>${item.booking.mobile || '-'} (${item.paxLabel})</td>
          <td><strong>${item.displayRoomsLabel}</strong><br/><span style="color:#555;font-size:10px">${item.categoryLabel}</span></td>
          <td>${formatShortHumanDate(item.booking.checkInDate)} ${formatDisplayTime12h(item.booking.checkInTime, '12:00 PM')}<br/>→ ${formatShortHumanDate(item.booking.checkOutDate)} (${item.nightsCount}N)</td>
          <td>${item.booking.bookingSource}</td>
          <td>${item.bookedOnDate}</td>
          <td style="text-align:right">₹${item.financials.totalPayable.toLocaleString('en-IN')}</td>
          <td style="text-align:right;color:#047857">₹${item.financials.receivedAmount.toLocaleString('en-IN')}</td>
          <td style="text-align:right;color:#b91c1c">₹${item.financials.pendingAmount.toLocaleString('en-IN')}</td>
          <td><strong>${item.canonicalStatus}</strong></td>
        </tr>`
      )
      .join('');

    const sumTotal = filteredReservations.reduce((s, i) => s + i.financials.totalPayable, 0);
    const sumReceived = filteredReservations.reduce((s, i) => s + i.financials.receivedAmount, 0);
    const sumPending = filteredReservations.reduce((s, i) => s + i.financials.pendingAmount, 0);

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Reservations Register</title>
      <style>
        @page { size: A4 landscape; margin: 10mm; }
        body { font-family: Arial, sans-serif; color: #1e293b; font-size: 11px; margin: 0; }
        .hdr { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #1E1610; padding-bottom: 8px; margin-bottom: 12px; }
        .kpi { display: flex; gap: 18px; background: #FBF4E0; border: 1px solid #C49A3A; padding: 8px 14px; border-radius: 8px; margin-bottom: 12px; font-weight: bold; }
        table { width: 100%; border-collapse: collapse; }
        th { background: #1E1610; color: #FBF4E0; text-align: left; padding: 7px 6px; font-size: 10px; text-transform: uppercase; }
        td { border-bottom: 1px solid #e2e8f0; padding: 6px; vertical-align: top; }
      </style></head><body>
      <div class="hdr">
        <div>
          <h2 style="margin:0;font-size:18px;color:#1E1610">${hotelSettings?.name || 'DirectStay PMS'} — Reservations List</h2>
          <div style="color:#64748b;margin-top:2px">Printed on ${new Date().toLocaleString('en-IN')} • Showing ${filteredReservations.length} reservation(s)</div>
        </div>
        <div style="text-align:right;font-size:11px">Status Filter: <strong>${statusFilter}</strong> | Segment: <strong>${segmentFilter}</strong></div>
      </div>
      <div class="kpi">
        <span>Total Reservations: ${filteredReservations.length}</span>
        <span>Total Folio Value: ₹${sumTotal.toLocaleString('en-IN')}</span>
        <span style="color:#047857">Total Received: ₹${sumReceived.toLocaleString('en-IN')}</span>
        <span style="color:#b91c1c">Total Pending: ₹${sumPending.toLocaleString('en-IN')}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>#</th><th>Booking ID</th><th>Guest & Contact</th><th>Rooms</th><th>Check-In → Check-Out</th><th>Source</th><th>Booked On</th><th style="text-align:right">Total</th><th style="text-align:right">Received</th><th style="text-align:right">Pending</th><th>Status</th>
          </tr>
        </thead>
        <tbody>${rowsHtml || '<tr><td colspan="11" style="text-align:center;padding:20px">No reservations found.</td></tr>'}</tbody>
      </table>
    </body></html>`;
    openPrintWindow(html);
  };

  // ==================== OPERATIONAL ACTION HANDLERS ====================
  const executeCheckInWithHousekeepingGuard = (item: EnrichedReservationItem, bypassDirty = false, overrideNote = '') => {
    if (!canPerformReservationAction('checkIn', item.canonicalStatus, currentRole)) {
      showToast(`Cannot check in a ${item.canonicalStatus} reservation.`, 'error');
      return;
    }
    if (!onCheckIn) {
      showToast('Check-in flow is unavailable on this screen.', 'warning');
      return;
    }

    const assignedRooms = item.roomNumbers
      .map(rn => rooms.find(r => String(r.number).trim() === rn))
      .filter(Boolean) as Room[];

    const outOfOrderRoom = assignedRooms.find(
      r => r.status === 'Out of Order' || r.status === 'Maintenance' || r.status === 'Blocked' || r.status === 'Out of Service'
    );
    if (outOfOrderRoom) {
      showToast(
        `Room ${outOfOrderRoom.number} is ${outOfOrderRoom.status}. Please reassign the room before Check-In.`,
        'error'
      );
      return;
    }

    const dirtyRooms = assignedRooms.filter(
      r =>
        r.status === 'Dirty' ||
        r.cleaningStatus === 'Dirty' ||
        r.cleaningStatus === 'In Progress' ||
        r.cleaningStatus === 'Inspection'
    );

    if (dirtyRooms.length > 0 && !bypassDirty) {
      setDirtyOverrideTarget({ item, dirtyRooms });
      return;
    }

    if (dirtyRooms.length > 0 && bypassDirty) {
      onAddAuditLog?.(
        'Dirty Room Check-In Override',
        `Authorised check-in override for ${item.booking.guestName} (#${item.booking.id}) on room(s) ${dirtyRooms.map(d => d.number).join(', ')} by ${loggedInUser || currentRole}. Reason: ${overrideNote}`
      );
    }

    setDirtyOverrideTarget(null);
    onCheckIn(item.booking);
  };

  const handleOpenCheckOutAction = (item: EnrichedReservationItem) => {
    if (!canPerformReservationAction('checkOut', item.canonicalStatus, currentRole)) {
      showToast('Only Checked-In reservations can be checked out.', 'warning');
      return;
    }
    if (onCheckOut) {
      onCheckOut(item.booking);
      return;
    }
    setCheckoutModalTarget(item);
    setCheckoutSettleAmount(item.financials.pendingAmount);
    setCheckoutSettleMethod(item.booking.paymentMethod || 'Cash');
    setCheckoutSettleRef('');
  };

  const handleConfirmDirectCheckOut = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutModalTarget) return;
    const item = checkoutModalTarget;
    const bk = item.booking;
    const nowIso = new Date().toISOString();
    const todayStr = getTodayDateStr();
    const addPay = r2(Math.max(0, Number(checkoutSettleAmount) || 0));
    const newTotalReceived = r2(item.financials.receivedAmount + addPay);
    const shouldMarkDirty = hotelSettings?.autoMarkDirtyOnCheckout !== false;

    const existingPays = Array.isArray(bk.payments) ? [...bk.payments] : [];
    if (addPay > 0) {
      existingPays.push({
        id: `pay-co-${bk.id}-${Date.now()}`,
        bookingId: bk.id,
        amount: addPay,
        paymentMethod: checkoutSettleMethod,
        paymentType: 'Checkout Settlement',
        transactionId: checkoutSettleRef.trim() || `SET-${bk.id}`,
        date: todayStr,
        time: getCurrentTimeStr(),
        recordedBy: loggedInUser || currentRole,
        notes: 'Final checkout settlement',
      });
    }

    const updatedBk: Booking = {
      ...bk,
      status: 'Checked-Out',
      isCheckedIn: false,
      isCompleted: true,
      checkOutDate: bk.checkOutDate || todayStr,
      advanceAmount: newTotalReceived,
      payments: existingPays,
      paymentStatus: newTotalReceived >= item.financials.totalPayable - 0.5 ? 'Fully Paid' : 'Partially Paid',
    };
    delete (updatedBk as any).isStandaloneWalkin;

    const existsInBk = bookings.some(b => b.id === bk.id);
    onUpdateBookings(
      existsInBk ? bookings.map(b => (b.id === bk.id ? updatedBk : b)) : [...bookings, updatedBk]
    );

    if (onUpdateCheckins && checkins.length > 0) {
      onUpdateCheckins(
        checkins.map(ci =>
          ci.id === bk.id || (item.linkedCheckin && ci.id === item.linkedCheckin.id)
            ? {
                ...ci,
                checkedOutDateTime: nowIso,
                advanceAmount: newTotalReceived,
              }
            : ci
        )
      );
    }

    const rmNums = item.roomNumbers;
    if (rmNums.length > 0) {
      onUpdateRooms(
        rooms.map(r =>
          rmNums.includes(String(r.number).trim())
            ? {
                ...r,
                status: shouldMarkDirty ? ('Dirty' as const) : ('Available' as const),
                cleaningStatus: shouldMarkDirty ? ('Dirty' as const) : ('Clean' as const),
                currentGuestName: undefined,
              }
            : r
        )
      );
    }

    onAddAuditLog?.(
      'Guest Checked Out',
      `Checked out ${bk.guestName} (#${bk.id}) from Room ${rmNums.join(', ')}. Settlement collected: ₹${addPay.toLocaleString('en-IN')}.`
    );
    showToast(`Checked out ${bk.guestName} successfully!`, 'success');
    setCheckoutModalTarget(null);
  };

  const handleOpenRoomChangeModal = (item: EnrichedReservationItem) => {
    if (!canPerformReservationAction('roomChange', item.canonicalStatus, currentRole)) {
      showToast(`Room change is not allowed for ${item.canonicalStatus} bookings.`, 'warning');
      return;
    }
    setRoomChangeTarget(item);
    setRoomChangeSelection(item.roomNumbers);
    setRoomChangeReason('Guest room reassignment');
    setRoomChangeError('');
  };

  return {
    ...model,
    executeCheckInWithHousekeepingGuard, handleOpenCheckOutAction, handleOpenRoomChangeModal,
    handlePrintFilledGrc, handleExportExcel, handlePrintReservationsList, handlePrintBlankGrc,
    handleConfirmDirectCheckOut,
  };
}
