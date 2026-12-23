import React from 'react';
import { savePmsData } from '../../../data/dummyData';
import { showToast } from '@directstay/shared/lib/toast';
import { deduplicateInvoicesByBooking } from '@directstay/shared/billing/invoiceConditions';
import { Room, Booking, GuestCheckIn, Invoice, Expense, CashHandover, HotelPolicy, WaterBottleRecord, Staff, HousekeepingCleaningLog } from '@directstay/shared/types/pms';
import { computeGuestCascadeDelete, CascadeDeleteTarget, removeGuestFromCustomProfiles } from '../../../features/guests/guestCascadeDelete';
import { fetchCustomGuests, deleteCustomGuestApi } from '../../../features/guests/customGuestsApi';

export function useAppCoreDataHandlers(ctx: any): any {
  const {
    hotels,
    setHotels,
    selectedHotelId,
    rawRooms,
    setRawRooms,
    rawBookings,
    setRawBookings,
    rawCheckins,
    setRawCheckins,
    rawInvoices,
    setRawInvoices,
    rawExpenses,
    setRawExpenses,
    rawHandovers,
    setRawHandovers,
    rawPolicies,
    setRawPolicies,
    rawWaterBottles,
    setRawWaterBottles,
    rawStaff,
    setRawStaff,
    rawPosOrders,
    setRawPosOrders,
    rawFinanceVouchers,
    setRawFinanceVouchers,
    rawLaundryOrders,
    setRawLaundryOrders,
    rawCleaningLogs,
    setRawCleaningLogs,
    emitNotification,
    effectiveTenantHotelId,
    bookings,
    checkins,
    rooms,
    invoices,
    expenses,
    waterBottles,
    staff,
    vouchers,
    laundryOrders,
    cleaningLogs,
    hotelSettings,
  } = ctx;
  // Values produced by later hooks: read them at call time from the live context (see index.tsx).
  const live = ctx.__live;
  const handleAddAuditLogDirectly = (...args: any[]) => live.handleAddAuditLogDirectly(...args);

  // Sync state helpers
  const handleUpdateRooms = (updated: Room[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId;
    const isTargetHotelRoom = (r: Room) =>
      r.hotelId === targetHotel || (!r.hotelId && targetHotel === hotels[0]?.id);
    const prevTargetRooms = rawRooms.filter(isTargetHotelRoom);
    const nextIds = new Set(updated.map((r) => String(r.id || '').trim()).filter(Boolean));
    const nextNums = new Set(updated.map((r) => String(r.number || '').trim()).filter(Boolean));
    const removedRoomIds = prevTargetRooms
      .filter((r) => {
        const rid = String(r.id || '').trim();
        const rnum = String(r.number || '').trim();
        return (rid && !nextIds.has(rid)) || (!rid && rnum && !nextNums.has(rnum));
      })
      .map((r) => String(r.id || r.number || '').trim())
      .filter(Boolean);
    const merged = [
      ...rawRooms.filter((r) => !isTargetHotelRoom(r)),
      ...updated.map((r) => ({ ...r, hotelId: targetHotel })),
    ];
    setRawRooms(merged);
    savePmsData({
      rooms: merged,
      ...(removedRoomIds.length > 0 ? { explicitDeletedRoomIds: removedRoomIds } : {}),
    });
  };

  const handleUpdateBookings = (updated: Booking[]) => {
    const prevIds = new Set(bookings.map(b => b.id));
    const newlyCreated = updated.filter(b => !prevIds.has(b.id));
    if (newlyCreated.length > 0) {
      const firstNew = newlyCreated[0];
      if (firstNew.bookingSource === 'Website' || (firstNew as any).source === 'Website') {
        handleAddAuditLogDirectly(
          'Website Booking Created',
          `Online website booking #${firstNew.id} created for ${firstNew.guestName} (Room ${firstNew.roomNumber}, ${firstNew.checkInDate} to ${firstNew.checkOutDate}).`
        );
      }
      emitNotification({
        hotelId: selectedHotelId,
        recipientRole: 'All',
        title: `New Reservation: ${firstNew.guestName}`,
        message: `Booking #${firstNew.id} created for Room ${firstNew.roomNumber} (${firstNew.checkInDate} → ${firstNew.checkOutDate}).`,
        type: 'booking',
        severity: 'success',
        linkPath: '/admin/frontDesk/reservations',
        entityId: firstNew.id,
        dedupeKey: `${selectedHotelId}:booking:create:${firstNew.id}`,
      });
      showToast('Booking saved successfully', 'success');
    } else {
      updated.forEach(ub => {
        const oldB = bookings.find(b => b.id === ub.id);
        if (!oldB) return;
        if (oldB.status !== 'Cancelled' && ub.status === 'Cancelled') {
          emitNotification({
            hotelId: selectedHotelId,
            recipientRole: 'All',
            title: `Booking Cancelled: #${ub.id}`,
            message: `Reservation for ${ub.guestName} (Room ${ub.roomNumber}) was marked as Cancelled.`,
            type: 'booking',
            severity: 'warning',
            linkPath: '/admin/frontDesk/reservations',
            entityId: ub.id,
            dedupeKey: `${selectedHotelId}:booking:cancel:${ub.id}`,
          });
          showToast('Booking cancelled', 'warning');
        } else if (
          oldB.roomNumber !== ub.roomNumber ||
          oldB.checkInDate !== ub.checkInDate ||
          oldB.checkOutDate !== ub.checkOutDate ||
          oldB.paymentStatus !== ub.paymentStatus
        ) {
          emitNotification({
            hotelId: selectedHotelId,
            recipientRole: 'All',
            title: `Booking Modified: #${ub.id}`,
            message: `Reservation for ${ub.guestName} updated (Room ${ub.roomNumber}, ${ub.checkInDate} → ${ub.checkOutDate}).`,
            type: 'booking',
            severity: 'info',
            linkPath: '/admin/frontDesk/reservations',
            entityId: ub.id,
            dedupeKey: `${selectedHotelId}:booking:mod:${ub.id}:${ub.roomNumber}:${ub.checkOutDate}:${ub.paymentStatus}`,
          });
          showToast('Booking saved successfully', 'success');
        }
      });
    }

    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || '';
    const merged = [
      ...rawBookings.filter(b => b.hotelId && b.hotelId !== targetHotel),
      ...updated.map(b => ({ ...b, hotelId: targetHotel }))
    ];
    setRawBookings(merged);
    savePmsData({ bookings: merged });
  };

  const handleUpdateCheckins = (updated: GuestCheckIn[]) => {
    const prevIds = new Set(checkins.map(c => c.id));
    const newlyCheckedIn = updated.filter(c => !prevIds.has(c.id));
    if (newlyCheckedIn.length > 0) {
      const firstNew = newlyCheckedIn[0];
      emitNotification({
        hotelId: selectedHotelId,
        recipientRole: 'All',
        title: `Guest Checked In: Room ${firstNew.roomNumber}`,
        message: `${firstNew.guestName} checked into Room ${firstNew.roomNumber}. Advance collected: ₹${(firstNew.advanceAmount || 0).toLocaleString('en-IN')}.`,
        type: 'checkin',
        severity: 'success',
        linkPath: '/admin/frontDesk/inhouse',
        entityId: firstNew.id,
        dedupeKey: `${selectedHotelId}:checkin:${firstNew.id}`,
      });
      showToast('Guest checked in successfully', 'success');
    } else {
      const checkedOutRoomNums = new Set<string>();
      updated.forEach(uc => {
        const oldC = checkins.find(c => c.id === uc.id);
        const justCheckedOut =
          oldC &&
          ((!oldC.checkedOutBy && uc.checkedOutBy) ||
            (oldC.status !== 'Checked Out' && uc.status === 'Checked Out'));
        if (justCheckedOut) {
          String(uc.roomNumber || '')
            .split(',')
            .map(s => s.trim())
            .filter(Boolean)
            .forEach(rn => checkedOutRoomNums.add(rn));
          if (Array.isArray(uc.bookedRooms)) {
            uc.bookedRooms.forEach(br => {
              if (br?.roomNumber) checkedOutRoomNums.add(String(br.roomNumber).trim());
            });
          }
          if (hotelSettings?.autoMarkDirtyOnCheckout !== false) {
            emitNotification({
              hotelId: selectedHotelId,
              recipientRole: 'All',
              title: `🧹 Room ${uc.roomNumber} Checked Out — Marked Dirty`,
              message: `${uc.guestName} checked out from Room ${uc.roomNumber}. Housekeeping alert: please clean Room ${uc.roomNumber} immediately.`,
              type: 'housekeeping',
              severity: 'warning',
              linkPath: '/admin/housekeeping/dashboard',
              entityId: uc.id,
              dedupeKey: `${selectedHotelId}:checkout:${uc.id}`,
            });
            showToast(`Room ${uc.roomNumber} checked out & marked Dirty for Housekeeping`, 'info');
          }
        }
      });

      if (checkedOutRoomNums.size > 0 && hotelSettings?.autoMarkDirtyOnCheckout !== false) {
        const targetHotelForHk = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || '';
        const nextHotelRooms = rooms.map(r =>
          checkedOutRoomNums.has(r.number)
            ? {
                ...r,
                status: 'Dirty' as const,
                cleaningStatus: 'Dirty' as const,
                housekeepingPriority: r.housekeepingPriority || ('High' as const),
                housekeepingNotes: r.housekeepingNotes || 'Post-checkout room turnaround required',
              }
            : r
        );
        const mergedRooms = [
          ...rawRooms.filter(r => r.hotelId && r.hotelId !== targetHotelForHk),
          ...nextHotelRooms.map(r => ({ ...r, hotelId: targetHotelForHk })),
        ];
        setRawRooms(mergedRooms);

        const nowLabel = new Date().toLocaleString('en-IN');
        const newHkLogs: HousekeepingCleaningLog[] = [];
        checkedOutRoomNums.forEach(rn => {
          const alreadyOpen = cleaningLogs.some(
            cl =>
              cl.roomNumber === rn &&
              cl.status !== 'Cleaned' &&
              cl.status !== 'Inspected'
          );
          if (!alreadyOpen) {
            const rmMeta = rooms.find(rm => rm.number === rn);
            newHkLogs.push({
              id: `HK-CO-${Date.now()}-${rn}`,
              hotelId: targetHotelForHk,
              roomNumber: rn,
              category: rmMeta?.category,
              floor: rmMeta?.floor,
              assignedStaff: rmMeta?.assignedStaff || 'Unassigned',
              assignedAt: nowLabel,
              priority: 'High',
              status: 'Pending',
              checklistCompleted: [],
              notes: 'Auto-queued post-checkout room cleaning & sanitization',
            });
          }
        });
        if (newHkLogs.length > 0) {
          const mergedLogs = [
            ...newHkLogs,
            ...rawCleaningLogs,
          ];
          setRawCleaningLogs(mergedLogs);
          savePmsData({ checkins: [
            ...rawCheckins.filter(c => c.hotelId && c.hotelId !== targetHotelForHk),
            ...updated.map(c => ({ ...c, hotelId: targetHotelForHk }))
          ], rooms: mergedRooms, cleaningLogs: mergedLogs });
          setRawCheckins([
            ...rawCheckins.filter(c => c.hotelId && c.hotelId !== targetHotelForHk),
            ...updated.map(c => ({ ...c, hotelId: targetHotelForHk }))
          ]);
          return;
        }
        savePmsData({ rooms: mergedRooms });
      }
    }

    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || '';
    const merged = [
      ...rawCheckins.filter(c => c.hotelId && c.hotelId !== targetHotel),
      ...updated.map(c => ({ ...c, hotelId: targetHotel }))
    ];
    setRawCheckins(merged);
    savePmsData({ checkins: merged });
  };

  const handleUpdateInvoices = (updated: Invoice[]) => {
    const prevIds = new Set(invoices.map(i => i.id));
    const newlyGenerated = updated.filter(i => !prevIds.has(i.id));
    if (newlyGenerated.length > 0) {
      const inv = newlyGenerated[0];
      emitNotification({
        hotelId: selectedHotelId,
        recipientRole: 'All',
        title: `Invoice Generated: #${inv.id}`,
        message: `Tax invoice generated for ${inv.guestName} (Room ${inv.roomNumber}) totaling ₹${(inv.finalAmount || 0).toLocaleString('en-IN')}.`,
        type: 'invoice',
        severity: 'info',
        linkPath: '/admin/frontDesk/billing',
        entityId: inv.id,
        dedupeKey: `${selectedHotelId}:invoice:create:${inv.id}`,
      });
      showToast('Invoice generated successfully', 'success');
    } else {
      updated.forEach(ui => {
        const oldI = invoices.find(i => i.id === ui.id);
        if (oldI && !oldI.isPaid && ui.isPaid) {
          emitNotification({
            hotelId: selectedHotelId,
            recipientRole: 'All',
            title: `Payment Settled: Invoice #${ui.id}`,
            message: `Full settlement of ₹${(ui.finalAmount || 0).toLocaleString('en-IN')} verified for ${ui.guestName} (${ui.paymentMethod || 'Settled'}).`,
            type: 'payment',
            severity: 'success',
            linkPath: '/admin/finance/transactions',
            entityId: ui.id,
            dedupeKey: `${selectedHotelId}:payment:settled:${ui.id}`,
          });
          showToast('Payment settled successfully', 'success');
        }
      });
    }

    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || '';
    const merged = deduplicateInvoicesByBooking([
      ...rawInvoices.filter(i => i.hotelId && i.hotelId !== targetHotel),
      ...updated.map(i => ({ ...i, hotelId: i.hotelId || targetHotel }))
    ]);
    setRawInvoices(merged);
    savePmsData({ invoices: merged });
  };

  const handleUpdateExpenses = (updated: Expense[]) => {
    const prevIds = new Set(expenses.map(e => e.id));
    const newExpensesList = updated.filter(e => !prevIds.has(e.id));
    if (newExpensesList.length > 0) {
      const exp = newExpensesList[0];
      emitNotification({
        hotelId: selectedHotelId,
        recipientRole: 'All',
        title: `New Expense Logged: ${exp.category}`,
        message: `Expense of ₹${(exp.amount || 0).toLocaleString('en-IN')} recorded (${exp.description || exp.category}).`,
        type: 'expense',
        severity: 'info',
        linkPath: '/hotelowner/financials',
        entityId: exp.id,
        dedupeKey: `${selectedHotelId}:expense:new:${exp.id}`,
      });
      showToast('Expense recorded successfully', 'success');
    } else {
      updated.forEach(ue => {
        const oldE = expenses.find(e => e.id === ue.id);
        const prevStatus = oldE?.approvalStatus || oldE?.status;
        const nextStatus = ue.approvalStatus || ue.status;
        if (oldE && prevStatus !== nextStatus && nextStatus) {
          emitNotification({
            hotelId: selectedHotelId,
            recipientRole: 'All',
            title: `Expense ${nextStatus}: ${ue.category}`,
            message: `Expense "${ue.description || ue.category}" (₹${(ue.amount || 0).toLocaleString('en-IN')}) was marked as ${nextStatus}.`,
            type: 'expense',
            severity: nextStatus === 'Approved' ? 'success' : 'warning',
            linkPath: '/admin/expenses',
            entityId: ue.id,
            dedupeKey: `${selectedHotelId}:expense:status:${ue.id}:${nextStatus}`,
          });
          showToast(`Expense marked as ${nextStatus}`, nextStatus === 'Approved' ? 'success' : 'warning');
        }
      });
    }

    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawExpenses.filter(e => (e.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(e => ({ ...e, hotelId: e.hotelId || targetHotel }))
    ];
    setRawExpenses(merged);
    savePmsData({ expenses: merged });
  };

  const handleUpdateHandovers = (updated: CashHandover[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawHandovers.filter(h => (h.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(h => ({ ...h, hotelId: h.hotelId || targetHotel }))
    ];
    setRawHandovers(merged);
    savePmsData({ handovers: merged });
  };

  const handleUpdatePolicies = (updated: HotelPolicy[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawPolicies.filter(p => (p.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(p => ({ ...p, hotelId: p.hotelId || targetHotel }))
    ];
    setRawPolicies(merged);
    savePmsData({ policies: merged });
  };

  const handleUpdateWaterBottles = (updated: WaterBottleRecord[]) => {
    const targetHotelId = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const merged = [
      ...rawWaterBottles.filter(w => (w.hotelId || 'hotel-1') !== targetHotelId),
      ...updated.map(w => ({ ...w, hotelId: targetHotelId }))
    ];
    setRawWaterBottles(merged);
    savePmsData({ waterBottles: merged });
  };

  // Permanent Cascade Delete for a Guest / Reservation across ALL linked PMS modules & MongoDB
  const handleCascadeDeleteGuest = (target: CascadeDeleteTarget) => {
    const targetHotelId = target.hotelId || effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    const result = computeGuestCascadeDelete(
      { ...target, hotelId: targetHotelId },
      {
        bookings,
        checkins,
        rooms,
        invoices,
        posOrders: rawPosOrders.filter(p => (p.hotelId || 'hotel-1') === targetHotelId),
        waterBottles,
        laundryOrders,
        allocatedServices: [],
        vouchers,
      }
    );

    // Update every linked tenant-scoped collection atomically (triggers MongoDB sync via savePmsData)
    const mergedBookings = [
      ...rawBookings.filter(b => (b.hotelId || 'hotel-1') !== targetHotelId),
      ...result.bookings.map(b => ({ ...b, hotelId: targetHotelId })),
    ];
    const mergedCheckins = [
      ...rawCheckins.filter(c => (c.hotelId || 'hotel-1') !== targetHotelId),
      ...result.checkins.map(c => ({ ...c, hotelId: targetHotelId })),
    ];
    const mergedRooms = [
      ...rawRooms.filter(r => (r.hotelId || 'hotel-1') !== targetHotelId),
      ...result.rooms.map(r => ({ ...r, hotelId: targetHotelId })),
    ];
    const mergedInvoices = [
      ...rawInvoices.filter(i => (i.hotelId || 'hotel-1') !== targetHotelId),
      ...result.invoices.map(i => ({ ...i, hotelId: targetHotelId })),
    ];
    const mergedPosOrders = [
      ...rawPosOrders.filter(p => (p.hotelId || 'hotel-1') !== targetHotelId),
      ...result.posOrders.map(p => ({ ...p, hotelId: targetHotelId })),
    ];
    const mergedWaterBottles = [
      ...rawWaterBottles.filter(w => (w.hotelId || 'hotel-1') !== targetHotelId),
      ...result.waterBottles.map(w => ({ ...w, hotelId: targetHotelId })),
    ];
    const mergedLaundryOrders = [
      ...rawLaundryOrders.filter(l => (l.hotelId || 'hotel-1') !== targetHotelId),
      ...result.laundryOrders.map(l => ({ ...l, hotelId: targetHotelId })),
    ];
    const mergedVouchers = [
      ...rawFinanceVouchers.filter(v => (v.hotelId || 'hotel-1') !== targetHotelId),
      ...result.vouchers.map(v => ({ ...v, hotelId: targetHotelId })),
    ];

    setRawBookings(mergedBookings);
    setRawCheckins(mergedCheckins);
    setRawRooms(mergedRooms);
    setRawInvoices(mergedInvoices);
    setRawPosOrders(mergedPosOrders);
    setRawWaterBottles(mergedWaterBottles);
    setRawLaundryOrders(mergedLaundryOrders);
    setRawFinanceVouchers(mergedVouchers);

    let nextHotels = hotels;
    if (target.alsoRemoveGuestProfile) {
      nextHotels = hotels.map((h) => {
        if (h.id !== targetHotelId) return h;
        const prevCustom = Array.isArray((h as any).customGuests) ? (h as any).customGuests : [];
        return {
          ...h,
          customGuests: removeGuestFromCustomProfiles(prevCustom, target.guestName, target.mobile),
        } as any;
      });
      setHotels(nextHotels);
      // Guest profiles live in the custom_guests collection: delete the matching ones there too
      void fetchCustomGuests(targetHotelId).then((serverGuests) => {
        const list = Array.isArray(serverGuests) ? serverGuests : [];
        const kept = new Set(removeGuestFromCustomProfiles(list, target.guestName, target.mobile));
        list
          .filter((g: any) => !kept.has(g) && g?.id)
          .forEach((g: any) => void deleteCustomGuestApi(targetHotelId, String(g.id)));
      });
      try {
        const lsKey = `pms_custom_guests_${targetHotelId}`;
        const rawLs = localStorage.getItem(lsKey);
        if (rawLs) {
          const parsed = JSON.parse(rawLs);
          if (Array.isArray(parsed)) {
            localStorage.setItem(lsKey, JSON.stringify(removeGuestFromCustomProfiles(parsed, target.guestName, target.mobile)));
          }
        }
      } catch {
        // ignore storage errors
      }
    }

    savePmsData({
      bookings: mergedBookings,
      checkins: mergedCheckins,
      rooms: mergedRooms,
      invoices: mergedInvoices,
      posOrders: mergedPosOrders,
      waterBottles: mergedWaterBottles,
      laundryOrders: mergedLaundryOrders,
      vouchers: mergedVouchers,
      explicitDeletedInvoiceIds: result.removedInvoiceIds,
      explicitDeletedBookingIds: Array.from(
        new Set([
          ...result.removedBookingIds,
          ...result.removedCheckinIds,
          ...(target.bookingId ? [String(target.bookingId)] : []),
          ...(target.checkinId ? [String(target.checkinId)] : []),
        ])
      ),
      ...(target.alsoRemoveGuestProfile ? { hotels: nextHotels } : {}),
    });

    const s = result.summary;
    handleAddAuditLogDirectly(
      'Guest / Booking Deleted',
      `Permanently deleted "${target.guestName || target.bookingRef || target.bookingId || target.checkinId}" — removed ${s.bookingsRemoved} booking(s), ${s.checkinsRemoved} stay(s), ${s.invoicesRemoved} draft invoice(s), ${s.vouchersRemoved} voucher(s),${s.invoicesCancelled ? ` cancelled ${s.invoicesCancelled} issued invoice(s) (numbers kept),` : ''} ${s.posOrdersRemoved} POS order(s), ${s.waterBottlesRemoved} water record(s), ${s.laundryOrdersRemoved} laundry order(s)${s.roomsReleased.length ? `; released Room(s) ${s.roomsReleased.join(', ')}` : ''}.`
    );
    showToast(
      `Deleted ${target.guestName || 'guest'} & all linked records${s.roomsReleased.length ? ` (Room ${s.roomsReleased.join(', ')} now Available)` : ''}.${
        s.invoicesCancelled ? ` ${s.invoicesCancelled} issued bill(s) marked Cancelled; their numbers stay on record.` : ''
      }`,
      'success'
    );
  };

  const handleUpdateStaff = (updated: Staff[]) => {
    const targetHotel = effectiveTenantHotelId || selectedHotelId || hotels[0]?.id || 'hotel-1';
    if (updated.length > staff.length) {
      const prevIds = new Set(staff.map(s => s.id));
      const newMember = updated.find(s => !prevIds.has(s.id));
      if (newMember) {
        emitNotification({
          hotelId: targetHotel,
          recipientRole: 'All',
          title: `Staff Member Added: ${newMember.name}`,
          message: `${newMember.name} joined ${newMember.department} as ${newMember.designation}.`,
          type: 'staff',
          severity: 'info',
          linkPath: '/admin/staff',
          entityId: newMember.id,
          dedupeKey: `${targetHotel}:staff:add:${newMember.id}`,
        });
        showToast('Staff account created successfully', 'success');
      }
    } else {
      updated.forEach(us => {
        const oldS = staff.find(s => s.id === us.id);
        if (
          oldS &&
          (oldS.status !== us.status || oldS.designation !== us.designation || oldS.department !== us.department)
        ) {
          emitNotification({
            hotelId: targetHotel,
            recipientRole: 'All',
            title: `Staff Account Updated: ${us.name}`,
            message: `${us.name}'s profile updated (${us.designation}, Status: ${us.status}).`,
            type: 'staff',
            severity: 'info',
            linkPath: '/admin/staff',
            entityId: us.id,
            dedupeKey: `${targetHotel}:staff:mod:${us.id}:${us.status}:${us.designation}`,
          });
          showToast('Staff account updated successfully', 'success');
        }
      });
    }
    const merged = [
      ...rawStaff.filter(s => (s.hotelId || 'hotel-1') !== targetHotel),
      ...updated.map(s => ({ ...s, hotelId: s.hotelId || targetHotel }))
    ];
    setRawStaff(merged);
    savePmsData({ staff: merged });
  };

  const auditSeqRef = React.useRef(0);


  return {
    handleUpdateRooms,
    handleUpdateBookings,
    handleUpdateCheckins,
    handleUpdateInvoices,
    handleUpdateExpenses,
    handleUpdateHandovers,
    handleUpdatePolicies,
    handleUpdateWaterBottles,
    handleCascadeDeleteGuest,
    handleUpdateStaff,
    auditSeqRef,
  };
}
