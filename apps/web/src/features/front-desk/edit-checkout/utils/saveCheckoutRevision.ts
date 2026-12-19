import React from 'react';
import { GuestCheckIn, Invoice, PaymentRecord } from '@directstay/shared/types/pms';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { allocateInvoiceNumber, buildInvoiceRecord } from '@directstay/shared/billing/stayBilling';
import { deduplicateInvoicesByBooking } from '@directstay/shared/billing/invoiceConditions';
import { showToast } from '@directstay/shared/lib/toast';
import { callAuthoritativeBillingApi, generateIdempotencyKey, hasAuthSessionToken, publishAuthoritativeStatePatch } from '../../../../data/billingApi';
import type { EditCheckoutModel } from '../hooks/useEditCheckout';
import { toLocalYmd, toTime12 } from './inputFormat';

export function createCheckoutRevisionHandler(model: EditCheckoutModel) {
  const {
    revisionSavingRef, isSaving, paymentRows, liveCalc, guest, editCheckOutDate, hotelSettings,
    setIsSaving, revisionIntentRef, matchedBooking, editGuestName, editGuestMobile, editGuestEmail,
    editGuestCompanyName, editGuestGstNumber, editGuestAddress, editGuestIdType, editGuestIdNumber,
    editGuestNumGuests, editCheckInDate, editCheckInTime, editCheckOutTime, editRoomRate, editGstMode, editDiscount, editNights, editExtraCharges,
    expectedCheckoutEntities, onClose, loggedInUser, checkins, onUpdateCheckins, onUpdateBookings,
    bookings, invoices, existingStayInv, onUpdateInvoices, onAddAuditLog,
  } = model;

  return async (e: React.FormEvent) => {
    e.preventDefault();
    if (revisionSavingRef.current || isSaving) return;
    const validRows = paymentRows.filter((r) => (Number(r.amount) || 0) > 0);
    const totalPaidNow = r2(validRows.reduce((s, r) => s + (Number(r.amount) || 0), 0));

    if (totalPaidNow > liveCalc.grandTotal + 0.5) {
      showToast(
        `Total paid amount (₹${totalPaidNow.toLocaleString('en-IN')}) cannot exceed Final Payable Bill (₹${liveCalc.grandTotal.toLocaleString('en-IN')}).`,
        'error'
      );
      return;
    }

    const nextPayments: PaymentRecord[] = validRows.map((r, idx) => ({
      id: r.id || `PAY-EDIT-${guest.id}-${idx + 1}`,
      amount: r2(Number(r.amount) || 0),
      paymentMethod: r.method as any,
      paymentType: r.paymentType,
      dateTime: r.date || editCheckOutDate,
      referenceId: r.notes || undefined,
      notes:
        r.notes?.trim() ||
        (r.paymentType === 'Advance Deposit'
          ? `Advance Payment (${r.method})`
          : `Checkout Settlement (${r.method})`),
    }));

    const targetHotelId = guest.hotelId || hotelSettings?.id || 'hotel-1';
    if (hasAuthSessionToken()) {
      revisionSavingRef.current = true;
      setIsSaving(true);
      const idempotencyKey = revisionIntentRef.current ??= generateIdempotencyKey(`rev-${guest.id}`);
      try {
        const authRes = await callAuthoritativeBillingApi(
          `/api/billing/checkout/${encodeURIComponent(guest.id)}/revise`,
          {
            hotelId: targetHotelId,
            stayId: guest.id,
            checkinId: guest.id,
            bookingId: matchedBooking?.id || (guest as any).bookingId || guest.id,
            guestName: editGuestName.trim() || guest.guestName,
            mobile: editGuestMobile.trim() || guest.mobile,
            emailAddress: editGuestEmail.trim(),
            companyName: editGuestCompanyName.trim(),
            gstNumber: editGuestGstNumber.trim(),
            address: editGuestAddress.trim(),
            idType: editGuestIdType,
            idNumber: editGuestIdNumber.trim(),
            numberOfGuests: editGuestNumGuests,
            checkInDate: editCheckInDate,
            checkOutDate: editCheckOutDate,
            checkInTime: editCheckInTime || undefined,
            checkOutTime: editCheckOutTime || undefined,
            roomRate: editRoomRate,
            gstMode: editGstMode,
            discount: r2(Math.max(0, Number(editDiscount) || 0)),
            billableNightsOverride: Number(editNights) > 0 ? Number(editNights) : 0,
            extraCharges: editExtraCharges,
            payments: nextPayments,
            expectedCheckoutEntities: expectedCheckoutEntities.current,
          },
          { idempotencyKey }
        );

        publishAuthoritativeStatePatch({
          hotelId: targetHotelId,
          stateRevision: authRes.stateRevision,
          mergeMode: authRes.mergeMode,
          invoices: authRes.invoices,
          checkins: authRes.checkins,
          bookings: authRes.bookings,
          auditLogs: authRes.auditLogs,
        });

        const srvInvNo = authRes?.invoice?.invoiceNumber ? ` (Invoice #${authRes.invoice.invoiceNumber})` : '';
        showToast(
          `Check-Out settlement saved & locked for ${editGuestName.trim() || guest.guestName} (Room ${guest.roomNumber})${srvInvNo}.`,
          'success'
        );
        onClose();
        return;
      } catch (err: any) {
        showToast(err?.message || 'Failed to save Check-Out revision on server.', 'error');
        setIsSaving(false);
        return;
      } finally {
        revisionSavingRef.current = false;
      }
    }

    const advSum = r2(
      nextPayments
        .filter((p) => p.paymentType === 'Advance Deposit')
        .reduce((s, p) => s + (Number(p.amount) || 0), 0)
    );
    const nonAdvCash = r2(
      nextPayments
        .filter((p) => p.paymentType !== 'Advance Deposit' && p.paymentMethod === 'Cash')
        .reduce((s, p) => s + (Number(p.amount) || 0), 0)
    );
    const nonAdvOnline = r2(
      nextPayments
        .filter((p) => p.paymentType !== 'Advance Deposit' && p.paymentMethod !== 'Cash')
        .reduce((s, p) => s + (Number(p.amount) || 0), 0)
    );

    // Build clean summary label (e.g. "Cash ₹9000 + UPI ₹345" or "Cash")
    const modeBuckets: Record<string, number> = {};
    nextPayments.forEach((p) => {
      modeBuckets[p.paymentMethod] = r2((modeBuckets[p.paymentMethod] || 0) + Number(p.amount || 0));
    });
    const modeKeys = Object.keys(modeBuckets);
    const summaryMethod =
      modeKeys.length > 1
        ? modeKeys.map((k) => `${k} ₹${modeBuckets[k]}`).join(' + ')
        : modeKeys[0] || String(guest.paymentMethod || 'Cash');

    // Keep the real checkout moment. Some stays carry it only on the bill, so fall back to the invoice.
    const prevCheckedOutIso = String(
      guest.checkedOutDateTime || (existingStayInv as any)?.checkedOutDateTime || '',
    );
    const prevOutYmd = toLocalYmd(prevCheckedOutIso);
    const resolvedCheckedOutIso = editCheckOutTime
      ? `${editCheckOutDate}T${editCheckOutTime}:00+05:30`
      : prevCheckedOutIso && prevOutYmd === editCheckOutDate
        ? prevCheckedOutIso
        : `${editCheckOutDate}T12:00:00`;

    const updatedGuest: GuestCheckIn = {
      ...guest,
      guestName: editGuestName.trim() || guest.guestName,
      mobile: editGuestMobile.trim() || guest.mobile,
      emailAddress: editGuestEmail.trim(),
      companyName: editGuestCompanyName.trim(),
      gstNumber: editGuestGstNumber.trim(),
      address: editGuestAddress.trim(),
      idType: editGuestIdType,
      idNumber: editGuestIdNumber.trim(),
      numberOfGuests: editGuestNumGuests,
      adults: editGuestNumGuests,
      checkInDate: editCheckInDate,
      checkOutDate: editCheckOutDate,
      roomRate: editRoomRate,
      roomRateIncludesGst: editGstMode === 'including_gst',
      isWithoutGst: editGstMode === 'non_gst',
      gstRate: editGstMode === 'non_gst' ? 0 : liveCalc.gstRate,
      discount: r2(Math.max(0, Number(editDiscount) || 0)),
      extraCharges: editExtraCharges,
      advanceAmount: advSum,
      cashAmountPaid: nonAdvCash,
      onlineAmountPaid: nonAdvOnline,
      payments: nextPayments,
      paymentMethod: (modeKeys[0] || guest.paymentMethod || 'Cash') as any,
      totalAmount: liveCalc.grandTotal,
      pendingAmount: liveCalc.balanceDue,
      checkedOutDateTime: resolvedCheckedOutIso,
      checkedOutBy: guest.checkedOutBy || loggedInUser || 'Front Desk',
      ...(editCheckInTime ? { arrivalTime: toTime12(editCheckInTime) } : {}),
      ...(editCheckOutTime ? { departureTime: toTime12(editCheckOutTime) } : {}),
    } as any;

    if (checkins.some((c) => c.id === guest.id)) {
      onUpdateCheckins(checkins.map((c) => (c.id === guest.id ? updatedGuest : c)));
    } else {
      onUpdateCheckins([updatedGuest, ...checkins]);
    }

    // Sync linked Booking
    onUpdateBookings(
      bookings.map((b) => {
        const isMatch =
          b.id === guest.id ||
          ((guest as any).bookingId && b.id === (guest as any).bookingId) ||
          (matchedBooking && b.id === matchedBooking.id);
        if (!isMatch) return b;
        return {
          ...b,
          guestName: editGuestName.trim() || b.guestName,
          mobile: editGuestMobile.trim() || b.mobile,
          email: editGuestEmail.trim() || b.email,
          companyName: editGuestCompanyName.trim(),
          gstNumber: editGuestGstNumber.trim(),
          address: editGuestAddress.trim() || b.address,
          aadhaarNumber: editGuestIdNumber.trim() || b.aadhaarNumber,
          adults: editGuestNumGuests,
          checkInDate: editCheckInDate,
          checkOutDate: editCheckOutDate,
          nights: liveCalc.nights,
          roomRateIncludesGst: editGstMode === 'including_gst',
          isWithoutGst: editGstMode === 'non_gst',
          gstRate: editGstMode === 'non_gst' ? 0 : liveCalc.gstRate,
          discount: r2(Math.max(0, Number(editDiscount) || 0)),
          advanceAmount: advSum > 0 ? advSum : b.advanceAmount,
          amountPaid: totalPaidNow,
          dueAmount: liveCalc.balanceDue,
          isCheckedIn: false,
          isCompleted: true,
          isCheckedOut: true,
          status: 'CheckedOut' as any,
          paymentStatus:
            liveCalc.balanceDue <= 0 ? 'Paid' : totalPaidNow > 0 ? 'Partially Paid' : 'Unpaid',
          payments: nextPayments.map((p) => ({
            id: p.id,
            amount: p.amount,
            method: p.paymentMethod,
            paymentMethod: p.paymentMethod,
            paymentType: p.paymentType,
            date: toLocalYmd(p.dateTime),
            notes: p.notes,
          })),
        } as any;
      })
    );

    // Sync Official Stay Invoice & structured paymentHistory
    const fallbackAllocated = allocateInvoiceNumber(invoices, liveCalc.baseSettings, new Date(), {
      series: liveCalc.bill.isGstInvoice ? 'GST' : 'NON_GST',
      gstEnabled: liveCalc.bill.isGstInvoice,
      isWithoutGst: !liveCalc.bill.isGstInvoice,
      hotelId: guest.hotelId || hotelSettings?.id,
    });
    const invNum = existingStayInv?.invoiceNumber || fallbackAllocated.invoiceNumber;

    const rebuiltInvoice = buildInvoiceRecord({
      id: existingStayInv?.id || `INV-STAY-${guest.id}`,
      invoiceNumber: invNum,
      hotelId: guest.hotelId || hotelSettings?.id,
      bookingId: matchedBooking?.id || guest.id,
      checkInId: guest.id,
      guestName: editGuestName.trim() || guest.guestName,
      guestMobile: editGuestMobile.trim() || guest.mobile,
      guestAddress: editGuestAddress.trim() || [guest.address, guest.city, guest.state].filter(Boolean).join(', '),
      companyName: editGuestCompanyName.trim(),
      guestGstNumber: editGuestGstNumber.trim(),
      roomNumbers: liveCalc.roomNumbers,
      checkInDate: editCheckInDate,
      checkOutDate: editCheckOutDate,
      nights: liveCalc.nights,
      bill: liveCalc.bill,
      paymentMethod: summaryMethod,
      dateCreated: existingStayInv?.dateCreated || editCheckOutDate,
      invoiceStatus: 'Finalized',
      extra: {
        extraBedCount: guest.hasExtraBed ? guest.extraBedCount || 1 : 0,
        extraBedRate: guest.extraBedRate || 500,
        isFinalInvoice: true,
        notes: existingStayInv?.notes,
      },
    });

    const syncedInvoice: Invoice = {
      ...(existingStayInv || {}),
      ...(rebuiltInvoice as Invoice),
      guestName: editGuestName.trim() || guest.guestName,
      guestPhone: editGuestMobile.trim() || guest.mobile,
      guestEmail: editGuestEmail.trim() || (guest as any).emailAddress,
      companyName: editGuestCompanyName.trim(),
      guestGstNumber: editGuestGstNumber.trim(),
      billingAddress: editGuestAddress.trim() || (existingStayInv as any)?.billingAddress,
      checkInDate: editCheckInDate,
      checkOutDate: editCheckOutDate,
      isWithoutGst: editGstMode === 'non_gst',
      gstRate: editGstMode === 'non_gst' ? 0 : liveCalc.gstRate,
      roomRateIncludesGst: editGstMode === 'including_gst',
      invoiceType: editGstMode === 'non_gst' ? 'Bill of Supply' : 'Tax Invoice',
      extraCharges: editExtraCharges,
      paymentMethod: summaryMethod as any,
      paymentHistory: nextPayments.map((p) => ({
        id: p.id,
        amount: Number(p.amount),
        paymentMethod: p.paymentMethod as any,
        date: toLocalYmd(p.dateTime),
        notes: p.notes,
      })),
    };

    const nextInvoices = deduplicateInvoicesByBooking(
      invoices.some(
        (inv) =>
          inv.id === syncedInvoice.id ||
          (existingStayInv && inv.id === existingStayInv.id) ||
          (!inv.isSeparateInvoice && inv.bookingId && inv.bookingId === syncedInvoice.bookingId)
      )
        ? invoices.map((inv) =>
            inv.id === syncedInvoice.id ||
            (existingStayInv && inv.id === existingStayInv.id) ||
            (!inv.isSeparateInvoice && inv.bookingId && inv.bookingId === syncedInvoice.bookingId)
              ? syncedInvoice
              : inv
          )
        : [syncedInvoice, ...invoices]
    );
    onUpdateInvoices(nextInvoices);

    if (onAddAuditLog) {
      onAddAuditLog(
        'Check-Out Edited',
        `Updated Check-Out settlement for ${guest.guestName} (Room ${guest.roomNumber}). Final Bill: ₹${liveCalc.grandTotal}, Paid: ₹${totalPaidNow} (${summaryMethod}), Balance: ₹${liveCalc.balanceDue}.`
      );
    }

    showToast(
      `Check-Out settlement updated for ${guest.guestName} (Room ${guest.roomNumber}) and synced to Reports & Invoices.`,
      'success'
    );
    onClose();
  };

}
