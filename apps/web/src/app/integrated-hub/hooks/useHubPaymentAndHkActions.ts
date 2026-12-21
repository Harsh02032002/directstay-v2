import { BookingRecord, FinanceVoucherRecord, HousekeepingTask, PaymentMethod, RoomAsset } from '@directstay/shared/types/hub';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { showToast } from '@directstay/shared/lib/toast';
import { callAuthoritativeBillingApi, generateIdempotencyKey, hasAuthSessionToken, publishAuthoritativeStatePatch } from '../../../data/billingApi';
import { type HousekeepingCleaningLog } from '@directstay/shared/types/pms';
import { type RoomHousekeepingPatch } from '../../../features/housekeeping/HousekeepingModule';
import { findActiveFinalizedInvoiceForBooking } from '../mappers/roomAndDocMappers';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { resolveConsistentInvoiceTotals } from '@directstay/shared/billing/stayBilling';

export function useHubPaymentAndHkActions(ctx: any): any {
  const {
    setActiveTab,
    selectedHotelId,
    loggedInUser,
    appInvoices,
    appVouchers,
    appCleaningLogs,
    onUpdateVouchers,
    onUpdateCleaningLogs,
    setInvoiceSubTab,
    bookings,
    setBookings,
    rooms,
    invoices,
    tasks,
    setTasks,
    setVouchers,
    selectedBookingForDrawer,
    setSelectedBookingForDrawer,
    setPaymentBooking,
    paymentIntentRef,
    closePaymentDrawer,
    setInvoiceModalState,
    syncRoomsToDb,
    syncBookingsToDb,
    logAudit,
  } = ctx;

  const handleSavePayment = async (
    bookingId: string,
    amount: number,
    method: PaymentMethod,
    transactionId: string,
    dateStr: string,
    completeCheckout?: boolean,
    splitEntries?: Array<{ method: PaymentMethod; amount: number; reference?: string }>
  ) => {
    const finalizedInv =
      findActiveFinalizedInvoiceForBooking(bookingId, appInvoices as any) ||
      findActiveFinalizedInvoiceForBooking(bookingId, invoices as any);
    // A bill made before check-out takes the payment first. If the guest pays more than the bill's balance
    // (the stay grew after the bill: extra nights, late check-out, food), the rest is kept on the stay and
    // goes into the final bill at checkout.
    let settleInvoiceId = '';
    let overflowToStay = false;
    let splitNote = '';
    if (finalizedInv) {
      const invBalance = Math.max(0, r2(resolveConsistentInvoiceTotals(finalizedInv as any).balance));
      const askedNow =
        splitEntries && splitEntries.length > 0
          ? splitEntries.reduce((s, e) => s + Math.max(0, Number(e.amount) || 0), 0)
          : Math.max(0, Number(amount) || 0);
      const invLabel = finalizedInv.invoiceNumber || finalizedInv.id;
      const stayDue = Math.max(0, Number(bookings.find((b) => b.id === bookingId)?.dueAmount) || 0);
      if (invBalance <= 0.01 && stayDue <= 0.01) {
        showToast(`Invoice ${invLabel} is already fully paid and nothing more is due on this stay.`, 'info');
        closePaymentDrawer();
        return;
      }
      settleInvoiceId = String(finalizedInv.id || '');
      if (askedNow > invBalance + 0.01) {
        overflowToStay = true;
        const toStay = r2(askedNow - invBalance);
        splitNote =
          invBalance > 0.01
            ? ` ₹${invBalance.toLocaleString('en-IN')} went to bill ${invLabel}; ₹${toStay.toLocaleString('en-IN')} is kept on the stay for charges added after the bill and goes into the final bill at checkout.`
            : ` Bill ${invLabel} was already paid, so ₹${toStay.toLocaleString('en-IN')} is kept on the stay for charges added after the bill and goes into the final bill at checkout.`;
      }
    }

    const effectiveEntries =
      splitEntries && splitEntries.length > 0
        ? splitEntries.filter((e) => Number(e.amount) > 0)
        : [{ method, amount, reference: transactionId }];
    if (effectiveEntries.length === 0) return;

    const totalCollectedNow = Math.round(effectiveEntries.reduce((s, e) => s + Number(e.amount || 0), 0) * 100) / 100;
    let intent = paymentIntentRef.current;
    if (intent?.hotelId !== selectedHotelId || intent?.bookingId !== bookingId) {
      intent = { hotelId: selectedHotelId, bookingId, key: generateIdempotencyKey(`hub-pay-${bookingId}`), timestamp: Date.now() };
      paymentIntentRef.current = intent;
    }
    const baseTs = intent.timestamp;
    const payDatePart = dateStr.split(' ')[0] || getTodayIst();
    const payTimePart = dateStr.split(' ').slice(1).join(' ') || new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const targetBkg = bookings.find((b) => b.id === bookingId);

    const nextBookings = bookings.map((b) => {
      if (b.id !== bookingId) return b;
      const newPaid = Math.round((b.amountPaid + totalCollectedNow) * 100) / 100;
      const newDue = Math.max(0, Math.round((b.totalPayable - newPaid) * 100) / 100);
      const newPayments = effectiveEntries.map((entry, idx) => ({
        id: `PAY-${baseTs}-${idx}`,
        bookingId: b.id,
        amount: Number(entry.amount),
        paymentMethod: entry.method,
        transactionId: entry.reference || transactionId || `TXN-${baseTs}-${idx}`,
        date: payDatePart,
        time: payTimePart,
        recordedBy: loggedInUser || 'Reception Desk',
      }));
      return {
        ...b,
        amountPaid: newPaid,
        dueAmount: newDue,
        paymentStatus: newDue <= 0 ? 'Fully Paid' : 'Partially Paid',
        payments: [...newPayments, ...b.payments],
        status: completeCheckout ? 'Checked Out' : b.status,
        isCheckedOut: completeCheckout ? true : b.isCheckedOut,
      } as BookingRecord;
    });

    if (hasAuthSessionToken()) {
      try {
        const authRes = await callAuthoritativeBillingApi<any>(
          '/api/payments/record',
          {
            hotelId: selectedHotelId,
            bookingId,
            ...(settleInvoiceId ? { invoiceId: settleInvoiceId } : {}),
            ...(overflowToStay ? { overflowToStay: true } : {}),
            completeCheckout: Boolean(completeCheckout),
            allowFinalizedReceivableCollection: false,
            entries: effectiveEntries.map((entry, idx) => ({
              id: `PAY-${baseTs}-${idx}`,
              amount: r2(Number(entry.amount || 0)),
              method: entry.method,
              date: payDatePart,
              reference: entry.reference || transactionId || `TXN-${baseTs}-${idx}`,
              notes:
                effectiveEntries.length > 1
                  ? `Hybrid split bill payment (${entry.method} ₹${entry.amount}) of ₹${totalCollectedNow}`
                  : `Bill payment received via ${entry.method}`,
            })),
          },
          {
            idempotencyKey: intent.key,
          }
        );

        const srvBkg = authRes.booking;
        const reconciledBookings = nextBookings.map((b) =>
          b.id === bookingId && srvBkg
            ? {
                ...b,
                amountPaid: Number(srvBkg.amountPaid ?? b.amountPaid),
                dueAmount: Number(srvBkg.dueAmount ?? b.dueAmount),
                paymentStatus: (srvBkg.paymentStatus || b.paymentStatus) as BookingRecord['paymentStatus'],
                status: completeCheckout ? 'Checked Out' : b.status,
                isCheckedOut: completeCheckout ? true : b.isCheckedOut,
              }
            : b
        );
        setBookings(reconciledBookings);
        const updatedSel = reconciledBookings.find((b) => b.id === bookingId);
        if (selectedBookingForDrawer?.id === bookingId && updatedSel) {
          setSelectedBookingForDrawer(updatedSel);
        }

        if (targetBkg) {
          const todayIso = getTodayIst();
          const srvVchs: any[] = Array.isArray(authRes.vouchers) ? authRes.vouchers : [];
          const newVchs: FinanceVoucherRecord[] = effectiveEntries.map((entry, idx) => {
            const matchedSrvVch = srvVchs.find((sv) => sv && sv.id === `VCH-PAY-${baseTs}-${idx}`);
            return {
              id: matchedSrvVch?.id || `VCH-${baseTs}-${idx}`,
              voucherNo: matchedSrvVch?.voucherNumber || `RV-${String(baseTs + idx).slice(-5)}`,
              type: 'Receipt Voucher',
              date: todayIso,
              partyName: `${targetBkg.customerName} (Booking ${targetBkg.bookingNo})`,
              category: 'Room & Folio Settlement',
              amount: Number(entry.amount),
              paymentMethod: entry.method,
              referenceNo: entry.reference || transactionId,
              narration:
                effectiveEntries.length > 1
                  ? `Hybrid split bill payment (${entry.method} ₹${entry.amount}) of ₹${totalCollectedNow}`
                  : `Bill payment received via ${entry.method}`,
              preparedBy: loggedInUser || 'Reception Desk',
              sourceType: 'booking_payment',
              sourceId: targetBkg.id,
            };
          });
          setVouchers((prev) => [...newVchs, ...prev]);
        }

        publishAuthoritativeStatePatch({
          hotelId: selectedHotelId,
          stateRevision: authRes.stateRevision,
          mergeMode: authRes.mergeMode || 'upsert',
          bookings: authRes.bookings,
          checkins: authRes.checkins,
          invoices: authRes.invoices,
          vouchers: authRes.vouchers,
          auditLogs: authRes.auditLogs,
        });

        if (paymentIntentRef.current === intent) closePaymentDrawer();
        showToast(
          `Payment of ₹${totalCollectedNow.toLocaleString('en-IN')} recorded for ${targetBkg?.customerName || bookingId}.${splitNote}`,
          'success'
        );
        if (completeCheckout) {
          setSelectedBookingForDrawer(null);
          setActiveTab('invoice');
          setInvoiceSubTab('all');
          if (updatedSel) {
            setInvoiceModalState({
              booking: updatedSel,
              scope: 'Booking + Other Services',
            });
          }
        }
      } catch (err: any) {
        showToast(err?.message || 'Failed to record payment on server.', 'error');
      }
      return;
    }

    syncBookingsToDb(nextBookings);
    if (selectedBookingForDrawer?.id === bookingId) {
      const updatedSel = nextBookings.find((b) => b.id === bookingId);
      if (updatedSel) setSelectedBookingForDrawer(updatedSel);
    }

    if (targetBkg) {
      const todayIso = getTodayIst();
      const newVchs: FinanceVoucherRecord[] = effectiveEntries.map((entry, idx) => ({
        id: `VCH-${baseTs}-${idx}`,
        voucherNo: `RV-${String(baseTs + idx).slice(-5)}`,
        type: 'Receipt Voucher',
        date: todayIso,
        partyName: `${targetBkg.customerName} (Booking ${targetBkg.bookingNo})`,
        category: 'Room & Folio Settlement',
        amount: Number(entry.amount),
        paymentMethod: entry.method,
        referenceNo: entry.reference || transactionId,
        narration:
          effectiveEntries.length > 1
            ? `Hybrid split bill payment (${entry.method} ₹${entry.amount}) of ₹${totalCollectedNow}`
            : `Bill payment received via ${entry.method}`,
        preparedBy: loggedInUser || 'Reception Desk',
        sourceType: 'booking_payment',
        sourceId: targetBkg.id,
      }));
      setVouchers((prev) => [...newVchs, ...prev]);
      if (onUpdateVouchers) {
        onUpdateVouchers([
          ...newVchs.map((newVch) => ({
            id: newVch.id,
            hotelId: selectedHotelId,
            voucherNumber: newVch.voucherNo,
            voucherType: 'Receipt' as const,
            date: newVch.date,
            amount: newVch.amount,
            paymentMode: (newVch.paymentMethod as any) || 'Cash',
            partyName: newVch.partyName,
            category: newVch.category,
            referenceNumber: newVch.referenceNo,
            description: newVch.narration,
            createdBy: newVch.preparedBy,
            ...({ sourceType: 'booking_payment', sourceId: targetBkg.id } as any),
          })),
          ...appVouchers,
        ]);
      }
      const modeSummary = effectiveEntries.map((e) => `${e.method} ₹${e.amount}`).join(' + ');
      logAudit(
        'Payments',
        'Bill Payment Recorded',
        `Collected ₹${totalCollectedNow.toLocaleString('en-IN')} via ${modeSummary} (${transactionId}) for ${targetBkg.customerName}.`,
        'success'
      );
    }

    setPaymentBooking(null);
    if (completeCheckout) {
      const updatedTarget = nextBookings.find((b) => b.id === bookingId);
      setSelectedBookingForDrawer(null);
      setActiveTab('invoice');
      setInvoiceSubTab('all');
      if (updatedTarget) {
        setInvoiceModalState({
          booking: updatedTarget,
          scope: 'Booking + Other Services',
        });
      }
    }
  };

  // 8. Complete Housekeeping Task & Full Room Housekeeping Sync
  const handleCompleteTask = (taskId: string) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    const nowStr = new Date().toLocaleString('en-IN');
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: 'Completed', completedAt: nowStr } : t))
    );
    if (onUpdateCleaningLogs) {
      onUpdateCleaningLogs(
        appCleaningLogs.map((cl) =>
          cl.id === taskId
            ? {
                ...cl,
                status: 'Cleaned',
                cleanedAt: nowStr,
                completedAt: nowStr,
                inspectedAt: nowStr,
                inspectedBy: loggedInUser || 'Supervisor',
              }
            : cl
        )
      );
    }
    if (targetTask) {
      const nextRooms = rooms.map((rm) =>
        rm.number === targetTask.roomNumber
          ? {
              ...rm,
              status: (rm.currentBookingId ? rm.status : 'Available') as RoomAsset['status'],
              cleaningStatus: 'Clean' as RoomAsset['cleaningStatus'],
              cleaningCompletedAt: nowStr,
              verifiedBy: loggedInUser || 'Supervisor',
              verificationTime: nowStr,
              housekeepingNotes: '',
            }
          : rm
      );
      syncRoomsToDb(nextRooms);
      logAudit(
        'Housekeeping',
        'Room Cleaning & Inspection Completed',
        `Completed cleaning task for ${targetTask.roomName}. Status synced to Clean & Available.`,
        'success'
      );
    }
  };

  // 8b. Unified Room Housekeeping Update (Board / Table / By Attendant / Bulk Staff Assignment)
  const handleUpdateRoomHousekeeping = (roomNumbers: string[], patch: RoomHousekeepingPatch) => {
    if (!Array.isArray(roomNumbers) || roomNumbers.length === 0) return;
    const roomSet = new Set(roomNumbers);
    const nowStr = new Date().toLocaleString('en-IN');

    const nextRooms = rooms.map((rm) => {
      if (!roomSet.has(rm.number)) return rm;
      const nextClean: RoomAsset['cleaningStatus'] = patch.cleaningStatus ?? rm.cleaningStatus;
      const nextStaff =
        patch.assignedStaff !== undefined
          ? patch.assignedStaff === 'Unassigned'
            ? ''
            : patch.assignedStaff
          : rm.assignedStaff;
      const nextPrio = patch.priority ?? rm.housekeepingPriority ?? 'Normal';
      const nextNotes =
        patch.notes !== undefined
          ? patch.notes
          : nextClean === 'Clean'
          ? ''
          : rm.housekeepingNotes;

      let nextStatus: RoomAsset['status'] = rm.status;
      if (patch.markOutOfOrder === true) {
        nextStatus = 'Out of Service';
      } else if (patch.markOutOfOrder === false && rm.status === 'Out of Service') {
        nextStatus = nextClean === 'Clean' ? 'Available' : 'Dirty';
      } else if (rm.status !== 'Occupied' && rm.status !== 'Confirmed' && rm.status !== 'Out of Service') {
        nextStatus = nextClean === 'Clean' ? 'Available' : 'Dirty';
      }

      return {
        ...rm,
        status: nextStatus,
        cleaningStatus: nextClean,
        assignedStaff: nextStaff,
        housekeepingPriority: nextPrio,
        housekeepingNotes: nextNotes,
        blockedReason:
          patch.markOutOfOrder === true
            ? patch.outOfOrderReason || rm.blockedReason || 'Maintenance / Out of Order'
            : patch.markOutOfOrder === false
            ? undefined
            : rm.blockedReason,
        cleaningCompletedAt: nextClean === 'Clean' ? nowStr : rm.cleaningCompletedAt,
        verifiedBy: nextClean === 'Clean' ? loggedInUser || 'Supervisor' : rm.verifiedBy,
        verificationTime: nextClean === 'Clean' ? nowStr : rm.verificationTime,
      };
    });
    syncRoomsToDb(nextRooms);

    // Sync Housekeeping Task Queue & MongoDB `appCleaningLogs`
    const nextTasksList = [...tasks];
    const nextDbLogs = [...appCleaningLogs];

    roomNumbers.forEach((rn, idx) => {
      const rmMeta = nextRooms.find((r) => r.number === rn);
      const targetStage = patch.cleaningStatus ?? rmMeta?.cleaningStatus ?? 'Dirty';
      const taskStatus: HousekeepingTask['status'] =
        targetStage === 'Clean'
          ? 'Completed'
          : targetStage === 'Inspection'
          ? 'Inspection'
          : targetStage === 'In Progress'
          ? 'In Progress'
          : 'Pending';
      const dbStatus: HousekeepingCleaningLog['status'] =
        targetStage === 'Clean'
          ? 'Cleaned'
          : targetStage === 'Inspection'
          ? 'Inspection'
          : targetStage === 'In Progress'
          ? 'In Progress'
          : 'Pending';

      const openTaskIdx = nextTasksList.findIndex(
        (t) => t.roomNumber === rn && t.status !== 'Completed'
      );
      if (openTaskIdx >= 0) {
        const existingT = nextTasksList[openTaskIdx];
        nextTasksList[openTaskIdx] = {
          ...existingT,
          assignedTo:
            patch.assignedStaff !== undefined ? patch.assignedStaff : existingT.assignedTo,
          priority: patch.priority ?? existingT.priority,
          notes: patch.notes !== undefined ? patch.notes : existingT.notes,
          description:
            patch.notes !== undefined && patch.notes.trim()
              ? patch.notes.trim()
              : existingT.description,
          status: taskStatus,
          completedAt: taskStatus === 'Completed' ? nowStr : existingT.completedAt,
          inspectedAt:
            taskStatus === 'Completed' || taskStatus === 'Inspection'
              ? nowStr
              : existingT.inspectedAt,
          inspectedBy:
            taskStatus === 'Completed' ? loggedInUser || 'Supervisor' : existingT.inspectedBy,
          checklist: patch.checklist || existingT.checklist,
        };
      } else if (taskStatus !== 'Completed') {
        const newId = `HK-${Date.now()}-${idx}-${rn}`;
        nextTasksList.unshift({
          id: newId,
          roomId: rmMeta?.id || `rm-${rn}`,
          roomName: rmMeta?.name || `Room ${rn}`,
          roomNumber: rn,
          category: rmMeta?.category || 'Standard',
          floor: rmMeta?.floor || '1st Floor',
          description: patch.notes?.trim() || `Housekeeping (${targetStage})`,
          notes: patch.notes,
          priority: patch.priority || 'Normal',
          taskType: targetStage === 'Inspection' ? 'Inspection' : 'Cleaning',
          assignedTo: patch.assignedStaff || rmMeta?.assignedStaff || 'Unassigned',
          timing: nowStr,
          status: taskStatus,
          checklist: patch.checklist || ['Strip & replace bedsheets', 'Sanitize bathroom', 'Restock amenities'],
        });
        nextDbLogs.unshift({
          id: newId,
          hotelId: selectedHotelId,
          roomNumber: rn,
          category: rmMeta?.category,
          floor: rmMeta?.floor,
          priority: patch.priority || 'Normal',
          assignedStaff: patch.assignedStaff || rmMeta?.assignedStaff || 'Unassigned',
          assignedAt: nowStr,
          status: dbStatus,
          checklistCompleted: patch.checklist || [],
          notes: patch.notes?.trim() || `Housekeeping (${targetStage})`,
        });
      }

      const openDbIdx = nextDbLogs.findIndex(
        (cl) => cl.roomNumber === rn && cl.status !== 'Cleaned' && cl.status !== 'Inspected'
      );
      if (openDbIdx >= 0) {
        const existingCl = nextDbLogs[openDbIdx];
        nextDbLogs[openDbIdx] = {
          ...existingCl,
          assignedStaff:
            patch.assignedStaff !== undefined ? patch.assignedStaff : existingCl.assignedStaff,
          priority: patch.priority ?? existingCl.priority,
          notes: patch.notes !== undefined && patch.notes.trim() ? patch.notes : existingCl.notes,
          status: dbStatus,
          cleanedAt: dbStatus === 'Cleaned' ? nowStr : existingCl.cleanedAt,
          completedAt: dbStatus === 'Cleaned' ? nowStr : existingCl.completedAt,
          inspectedAt:
            dbStatus === 'Cleaned' || dbStatus === 'Inspection' ? nowStr : existingCl.inspectedAt,
          inspectedBy:
            dbStatus === 'Cleaned' ? loggedInUser || 'Supervisor' : existingCl.inspectedBy,
          checklistCompleted: patch.checklist || existingCl.checklistCompleted,
        };
      }
    });

    setTasks(nextTasksList);
    if (onUpdateCleaningLogs) {
      onUpdateCleaningLogs(nextDbLogs);
    }

    logAudit(
      'Housekeeping',
      'Room Housekeeping Updated',
      `Updated Room(s) ${roomNumbers.join(', ')} -> Status: ${
        patch.markOutOfOrder ? 'Out of Order' : patch.cleaningStatus || 'Updated'
      }${patch.assignedStaff ? `, Staff: ${patch.assignedStaff}` : ''}${
        patch.priority ? `, Priority: ${patch.priority}` : ''
      }.`,
      'info'
    );
  };


  return {
    handleSavePayment,
    handleCompleteTask,
    handleUpdateRoomHousekeeping,
  };
}
