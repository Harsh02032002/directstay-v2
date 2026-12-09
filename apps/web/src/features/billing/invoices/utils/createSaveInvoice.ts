import React from 'react';
import { Invoice } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { BillCharge, BillPayment, calculateBill, r2 } from '@directstay/shared/billing/billCalculator';
import { buildInvoiceRecord } from '@directstay/shared/billing/stayBilling';
import type { useInvoiceEditing } from '../hooks/useInvoiceEditing';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export function createSaveInvoice(model: ReturnType<typeof useInvoiceEditing>) {
  const {
    editingInvoice, editInvGuestName, editInvRoomCharges, editInvExtraBedCharges,
    editInvExtraPersonCharges, editInvFoodCharges, editInvServiceCharges, editInvDiscount,
    configuredDefaultGst, calcNightsCount, editInvCheckInDate, editInvCheckOutDate, editInvRoomNumber,
    billSettings, editInvPaymentRows, editInvIsPaid, editInvPaymentMethod, editInvAdvancePaid,
    hotelSettings, editInvMobile, editInvNotes, invoices, onUpdateInvoices, setSelectedInvoice, checkins,
    onUpdateCheckins, bookings, onUpdateBookings, onAddAuditLog, triggerToast, setEditingInvoice,
  } = model;

  const handleSaveEditedInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvoice) return;
    if (!editInvGuestName.trim()) {
      showToast('Guest Name is required.', 'warning');
      return;
    }
    const rCharges = Math.max(0, Number(editInvRoomCharges) || 0);
    const ebCharges = Math.max(0, Number(editInvExtraBedCharges) || 0);
    const epCharges = Math.max(0, Number(editInvExtraPersonCharges) || 0);
    const fCharges = Math.max(0, Number(editInvFoodCharges) || 0);
    const sCharges = Math.max(0, Number(editInvServiceCharges) || 0);
    const disc = Math.max(0, Number(editInvDiscount) || 0);
    const lockedWithoutGst =
      editingInvoice.isWithoutGst === true ||
      (editingInvoice.gstRate !== undefined && Number(editingInvoice.gstRate) <= 0) ||
      (editingInvoice.gstRate === undefined && Number(editingInvoice.gst || 0) <= 0);
    // STRICT IMMUTABILITY: Preserve original GST / No-GST mode & rate on edited invoices
    const cleanGstRate = lockedWithoutGst
      ? 0
      : Math.max(0.01, Math.min(100, Number(editingInvoice.gstRate) || configuredDefaultGst || 5));

    const stayNightsEdit = calcNightsCount(editInvCheckInDate, editInvCheckOutDate) || 1;
    const editRoomNo = editInvRoomNumber.trim() || 'N/A';
    const editCharges: BillCharge[] = [];
    if (rCharges > 0) {
      editCharges.push({
        id: 'edit-room',
        kind: 'room',
        description: 'Room Charges',
        amount: rCharges,
        nights: stayNightsEdit,
        rate: r2(rCharges / stayNightsEdit),
        roomNumber: editRoomNo,
      });
    }
    if (ebCharges > 0) {
      editCharges.push({
        id: 'edit-xbed',
        kind: 'extra_bed',
        description: 'Extra Bed Charges',
        amount: ebCharges,
        roomNumber: editRoomNo,
      });
    }
    if (epCharges > 0) {
      editCharges.push({
        id: 'edit-xpax',
        kind: 'extra_person',
        description: 'Extra Person Charges',
        amount: epCharges,
        roomNumber: editRoomNo,
      });
    }
    if (fCharges > 0) {
      editCharges.push({
        id: 'edit-food',
        kind: 'food',
        description: 'Food & Restaurant Charges',
        amount: fCharges,
        roomNumber: editRoomNo,
      });
    }
    if (sCharges > 0) {
      editCharges.push({
        id: 'edit-svc',
        kind: 'other',
        description: 'Water / Services / Other Charges',
        amount: sCharges,
        roomNumber: editRoomNo,
      });
    }

    const preBill = calculateBill({
      charges: editCharges,
      payments: [],
      discount: disc,
      gstEnabled: !lockedWithoutGst && cleanGstRate > 0,
      settings: {
        ...billSettings,
        roomGstRate: lockedWithoutGst ? 0 : cleanGstRate,
        foodGstRate: lockedWithoutGst ? 0 : billSettings.foodGstRate || cleanGstRate,
        roomRateIncludesGst: false,
      },
    });

    const finalAmt = preBill.grandTotal;
    const validDatedRows = editInvPaymentRows
      .filter(r => Number(r.amount || 0) > 0)
      .map(r => ({
        id: r.id,
        amount: r2(Number(r.amount || 0)),
        method: r.paymentMethod || 'Cash',
        date: r.date || editingInvoice.dateCreated,
        reference: r.referenceNo || undefined,
        note: r.notes || undefined,
      }));
    const rowsSum = r2(validDatedRows.reduce((s, r) => s + r.amount, 0));
    let billPaymentsPayload: BillPayment[] = validDatedRows;
    if (editInvIsPaid && rowsSum < finalAmt) {
      const rem = r2(finalAmt - rowsSum);
      if (rem > 0) {
        billPaymentsPayload = [
          ...validDatedRows,
          {
            id: `pay-settle-${Date.now()}`,
            amount: rem,
            method: editInvPaymentMethod || 'Cash',
            date: getTodayIst(),
            note: 'Balance Settlement',
          },
        ];
      }
    } else if (billPaymentsPayload.length === 0 && Number(editInvAdvancePaid) > 0) {
      billPaymentsPayload = [
        {
          id: 'edit-paid',
          amount: Math.max(0, Number(editInvAdvancePaid) || 0),
          method: editInvPaymentMethod,
          date: editingInvoice.dateCreated,
        },
      ];
    }
    const advPaid = r2(billPaymentsPayload.reduce((s, r) => s + r.amount, 0));
    const resolvedMethodSummary =
      billPaymentsPayload.length > 0
        ? Array.from(new Set(billPaymentsPayload.map(p => p.method))).join(' + ')
        : editInvPaymentMethod;
    const editedBill = calculateBill({
      charges: editCharges,
      payments: billPaymentsPayload,
      discount: disc,
      gstEnabled: !lockedWithoutGst && cleanGstRate > 0,
      settings: {
        ...billSettings,
        roomGstRate: lockedWithoutGst ? 0 : cleanGstRate,
        foodGstRate: lockedWithoutGst ? 0 : billSettings.foodGstRate || cleanGstRate,
        roomRateIncludesGst: false,
      },
    });
    const pendingAmt = editedBill.balance;

    const updatedRecord = buildInvoiceRecord({
      id: editingInvoice.id,
      invoiceNumber: editingInvoice.invoiceNumber,
      hotelId: editingInvoice.hotelId || hotelSettings?.id,
      bookingId: editingInvoice.bookingId,
      checkInId: editingInvoice.checkInId,
      guestName: editInvGuestName.trim(),
      guestMobile: editInvMobile.trim(),
      guestAddress: editingInvoice.guestAddress,
      companyName: editingInvoice.companyName,
      guestGstNumber: editingInvoice.guestGstNumber || editingInvoice.gstNumber,
      roomNumbers: editRoomNo.split(',').map(s => s.trim()).filter(Boolean),
      checkInDate: editInvCheckInDate,
      checkOutDate: editInvCheckOutDate,
      nights: stayNightsEdit,
      bill: editedBill,
      paymentMethod: resolvedMethodSummary,
      isSeparateInvoice: editingInvoice.isSeparateInvoice,
      parentInvoiceId: editingInvoice.parentInvoiceId,
      dateCreated: editingInvoice.dateCreated,
      invoiceStatus: editingInvoice.invoiceStatus || 'Finalized',
      extra: {
        invoiceType: editingInvoice.invoiceType,
        notes: editInvNotes.trim(),
      },
    });

    const updatedInv: Invoice = {
      ...editingInvoice,
      ...(updatedRecord as Invoice),
    };

    const nextList = invoices.map(i => (i.id === editingInvoice.id ? updatedInv : i));
    onUpdateInvoices(nextList);
    setSelectedInvoice(updatedInv);

    if (editingInvoice.bookingId) {
      const stayNights = calcNightsCount(editInvCheckInDate, editInvCheckOutDate) || 1;
      const perNightRate = Math.round(rCharges / stayNights);
      if (checkins.some(c => c.id === editingInvoice.bookingId)) {
        onUpdateCheckins(
          checkins.map(c =>
            c.id === editingInvoice.bookingId
              ? {
                  ...c,
                  guestName: updatedInv.guestName,
                  mobile: updatedInv.guestMobile || c.mobile,
                  roomNumber: updatedInv.roomNumber,
                  checkInDate: updatedInv.checkInDate,
                  checkOutDate: updatedInv.checkOutDate,
                  roomRate: perNightRate > 0 ? perNightRate : c.roomRate,
                  discount: disc,
                  gstRate: cleanGstRate,
                  totalAmount: finalAmt,
                  finalAmount: finalAmt,
                  advanceAmount: advPaid,
                  pendingAmount: pendingAmt
                }
              : c
          )
        );
      }
      if (bookings.some(b => b.id === editingInvoice.bookingId)) {
        onUpdateBookings(
          bookings.map(b =>
            b.id === editingInvoice.bookingId
              ? {
                  ...b,
                  guestName: updatedInv.guestName,
                  mobile: updatedInv.guestMobile || b.mobile,
                  roomNumber: updatedInv.roomNumber,
                  checkInDate: updatedInv.checkInDate,
                  checkOutDate: updatedInv.checkOutDate,
                  nights: stayNights,
                  bookingAmount: rCharges,
                  advanceAmount: advPaid,
                  gstRate: cleanGstRate
                }
              : b
          )
        );
      }
    }

    onAddAuditLog(
      'Invoice Edited',
      `Edited Invoice ${updatedInv.invoiceNumber} (${updatedInv.guestName}, Room ${updatedInv.roomNumber}). Total: ₹${updatedInv.finalAmount}`
    );
    showToast(`Invoice ${updatedInv.invoiceNumber} updated! New Total: ₹${Number(updatedInv.finalAmount || 0).toLocaleString()}`, 'success');
    triggerToast(`Invoice ${updatedInv.invoiceNumber} updated! New Total: ₹${Number(updatedInv.finalAmount || 0).toLocaleString()}`);
    setEditingInvoice(null);
  };

  return {
    ...model,
    handleSaveEditedInvoice,
  };
}
