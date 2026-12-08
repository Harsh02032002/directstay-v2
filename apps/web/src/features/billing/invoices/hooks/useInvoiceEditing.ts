import { useState } from 'react';
import { Invoice, PaymentRecord } from '@directstay/shared/types/pms';
import { formatDateLabel, r2 } from '@directstay/shared/billing/billCalculator';
import type { useInvoiceCheckout } from '../hooks/useInvoiceCheckout';

export function useInvoiceEditing(model: ReturnType<typeof useInvoiceCheckout>) {
  const {
    configuredDefaultGst, checkins, onUpdateInvoices, invoices, selectedInvoice, setSelectedInvoice,
    onUpdateCheckins,
  } = model;

  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [editInvGuestName, setEditInvGuestName] = useState('');
  const [editInvMobile, setEditInvMobile] = useState('');
  const [editInvRoomNumber, setEditInvRoomNumber] = useState('');
  const [editInvCheckInDate, setEditInvCheckInDate] = useState('');
  const [editInvCheckOutDate, setEditInvCheckOutDate] = useState('');
  const [editInvRoomCharges, setEditInvRoomCharges] = useState<number>(0);
  const [editInvExtraBedCharges, setEditInvExtraBedCharges] = useState<number>(0);
  const [editInvExtraPersonCharges, setEditInvExtraPersonCharges] = useState<number>(0);
  const [editInvFoodCharges, setEditInvFoodCharges] = useState<number>(0);
  const [editInvServiceCharges, setEditInvServiceCharges] = useState<number>(0);
  const [editInvDiscount, setEditInvDiscount] = useState<number>(0);
  const [editInvGstRate, setEditInvGstRate] = useState<number>(configuredDefaultGst);
  const [editInvAdvancePaid, setEditInvAdvancePaid] = useState<number>(0);
  const [editInvPaymentMethod, setEditInvPaymentMethod] = useState<'Cash' | 'UPI' | 'Card' | 'Online'>('UPI');
  const [editInvIsPaid, setEditInvIsPaid] = useState<boolean>(false);
  const [editInvNotes, setEditInvNotes] = useState('');
  const [editInvPaymentRows, setEditInvPaymentRows] = useState<
    Array<{ id: string; date: string; paymentMethod: string; amount: number | ''; referenceNo?: string; notes?: string }>
  >([]);

  // Quick Date-wise & Mode-wise Payment Entry state on Selected Invoice panel (Point 4)
  const [quickPayDate, setQuickPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [quickPayMode, setQuickPayMode] = useState<string>('Cash');
  const [quickPayCustomMode, setQuickPayCustomMode] = useState<string>('');
  const [quickPayAmount, setQuickPayAmount] = useState<number | ''>('');
  const [quickPayRef, setQuickPayRef] = useState<string>('');

  const deriveInitialPaymentRows = (inv: Invoice) => {
    if (Array.isArray(inv.paymentHistory) && inv.paymentHistory.length > 0) {
      return inv.paymentHistory.map((ph, idx) => ({
        id: String(ph.id || `ph-${idx}-${Date.now()}`),
        date: String(ph.date || inv.dateCreated || new Date().toISOString().slice(0, 10)).slice(0, 10),
        paymentMethod: String(ph.paymentMethod || 'Cash'),
        amount: Number(ph.amount || 0),
        referenceNo: ph.referenceNo || '',
        notes: ph.notes || '',
      }));
    }
    const matchedC = checkins.find(c => c.id === inv.bookingId || c.id === inv.checkInId);
    if (matchedC && Array.isArray(matchedC.payments) && matchedC.payments.length > 0) {
      return matchedC.payments
        .filter(cp => Number(cp.amount || 0) > 0)
        .map((cp, idx) => ({
          id: String(cp.id || `cp-${idx}-${Date.now()}`),
          date: String(cp.date || cp.dateTime || inv.dateCreated || new Date().toISOString().slice(0, 10)).slice(0, 10),
          paymentMethod: String(cp.paymentMethod || 'Cash'),
          amount: Number(cp.amount || 0),
          referenceNo: cp.referenceNo || '',
          notes: cp.notes || cp.paymentType || '',
        }));
    }
    const fallbackPaid = Number(inv.paidAmount ?? inv.advancePaid ?? (inv.isPaid ? inv.finalAmount : 0));
    if (fallbackPaid > 0) {
      return [
        {
          id: `pay-${inv.id}-0`,
          date: String(inv.dateCreated || inv.checkInDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
          paymentMethod: String(inv.paymentMethod || 'Cash'),
          amount: fallbackPaid,
          referenceNo: '',
          notes: 'Payment Received',
        },
      ];
    }
    return [];
  };

  // Persist updated Date-wise & Mode-wise payment rows onto an existing Invoice + linked GuestCheckIn
  const applyUpdatedPaymentsToInvoice = (
    targetInv: Invoice,
    rows: Array<{ id: string; date: string; paymentMethod: string; amount: number; referenceNo?: string; notes?: string }>
  ) => {
    const validRows = rows
      .filter(r => Number(r.amount || 0) !== 0)
      .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    const totalPaid = r2(validRows.reduce((s, r) => s + Number(r.amount || 0), 0));
    const grand = r2(Number(targetInv.finalAmount ?? targetInv.totalAmount ?? 0));
    const pending = Math.max(0, r2(grand - totalPaid));
    const refund = Math.max(0, r2(totalPaid - grand));
    const isPaidNow = grand <= 0 || pending <= 0;
    const payStatus: Invoice['paymentStatus'] = isPaidNow ? 'Paid' : totalPaid > 0 ? 'Partially Paid' : 'Unpaid';
    const modeSummary =
      validRows.length > 0
        ? Array.from(new Set(validRows.map(r => r.paymentMethod))).join(' + ')
        : targetInv.paymentMethod || 'Cash';

    const roomDefault = String(targetInv.roomNumber || '');
    const nonReceiptLines = Array.isArray(targetInv.ledgerLines)
      ? targetInv.ledgerLines.filter(l => l.type !== 'receipt')
      : [];
    const receiptLines = validRows.map(r => {
      const meta = [r.referenceNo ? `Ref: ${r.referenceNo}` : '', r.notes || ''].filter(Boolean).join(' • ');
      return {
        type: 'receipt',
        dateLabel: formatDateLabel(r.date),
        roomNumber: roomDefault,
        description: `Receipt — ${r.paymentMethod}${meta ? `\n${meta}` : ''}`,
        sac: '',
        charges: 0,
        receipts: r2(r.amount),
        sourceId: r.id,
      };
    });

    const nextInv: Invoice = {
      ...targetInv,
      paymentHistory: validRows.map(r => ({
        id: r.id,
        amount: r2(r.amount),
        paymentMethod: r.paymentMethod,
        date: r.date,
        referenceNo: r.referenceNo || undefined,
        notes: r.notes || undefined,
      })),
      ledgerLines: nonReceiptLines.length > 0 ? [...nonReceiptLines, ...receiptLines] : targetInv.ledgerLines,
      advancePaid: totalPaid,
      paidAmount: totalPaid,
      amountPaid: totalPaid,
      pendingAmount: pending,
      refundDue: refund,
      isPaid: isPaidNow,
      paymentStatus: payStatus,
      paymentMethod: modeSummary,
    };

    onUpdateInvoices(invoices.map(i => (i.id === nextInv.id ? nextInv : i)));
    if (selectedInvoice?.id === nextInv.id) setSelectedInvoice(nextInv);

    if (targetInv.bookingId && checkins.some(c => c.id === targetInv.bookingId)) {
      const mappedCheckinPayments: PaymentRecord[] = validRows.map(r => ({
        id: r.id,
        amount: r2(r.amount),
        paymentMethod: r.paymentMethod,
        paymentType: 'Partial Payment',
        dateTime: `${r.date}T12:00:00.000Z`,
        date: r.date,
        referenceNo: r.referenceNo || undefined,
        notes: r.notes || `Bill Receipt (${r.paymentMethod})`,
      }));
      const cashSum = r2(
        validRows.filter(r => r.paymentMethod.toLowerCase() === 'cash').reduce((s, r) => s + r.amount, 0)
      );
      const onlineSum = r2(Math.max(0, totalPaid - cashSum));
      onUpdateCheckins(
        checkins.map(c =>
          c.id === targetInv.bookingId
            ? {
                ...c,
                payments: mappedCheckinPayments,
                advanceAmount: 0,
                cashAmountPaid: cashSum,
                onlineAmountPaid: onlineSum,
                pendingAmount: pending,
                paymentMethod: modeSummary,
              }
            : c
        )
      );
    }
  };

  const handleOpenEditInvoice = (inv: Invoice) => {
    setEditingInvoice(inv);
    setEditInvGuestName(inv.guestName || '');
    setEditInvMobile(inv.guestMobile || '');
    setEditInvRoomNumber(inv.roomNumber || '');
    setEditInvCheckInDate(inv.checkInDate || '');
    setEditInvCheckOutDate(inv.checkOutDate || '');
    setEditInvRoomCharges(Number(inv.roomCharges || 0));
    setEditInvExtraBedCharges(Number(inv.extraBedCharges || 0));
    setEditInvExtraPersonCharges(Number(inv.extraPersonCharges || 0));
    setEditInvFoodCharges(Number(inv.foodCharges || 0));
    setEditInvServiceCharges(
      Number(inv.waterCharges || 0) +
        Number(inv.otherCharges || 0) +
        Number((inv as any).laundryCharges || 0) +
        Number((inv as any).serviceCharges || 0) +
        Number((inv as any).earlyCheckInCharges || 0) +
        Number((inv as any).lateCheckOutCharges || 0)
    );
    setEditInvDiscount(Number(inv.discount || 0));
    setEditInvGstRate(inv.gstRate ?? (inv.gst > 0 ? configuredDefaultGst : 0));
    setEditInvAdvancePaid(Number(inv.advancePaid ?? (inv.isPaid ? inv.finalAmount : 0)));
    setEditInvPaymentMethod((inv.paymentMethod as any) || 'UPI');
    setEditInvIsPaid(Boolean(inv.isPaid));
    setEditInvNotes(inv.notes || '');
    setEditInvPaymentRows(deriveInitialPaymentRows(inv));
  };

  return {
    ...model,
    editingInvoice, editInvGuestName, editInvRoomCharges, editInvExtraBedCharges,
    editInvExtraPersonCharges, editInvFoodCharges, editInvServiceCharges, editInvDiscount,
    editInvCheckInDate, editInvCheckOutDate, editInvRoomNumber, editInvPaymentRows, editInvIsPaid,
    editInvPaymentMethod, editInvAdvancePaid, editInvMobile, editInvNotes, setEditingInvoice,
    handleOpenEditInvoice, deriveInitialPaymentRows, applyUpdatedPaymentsToInvoice, quickPayDate,
    setQuickPayDate, quickPayMode, setQuickPayMode, quickPayCustomMode, setQuickPayCustomMode,
    quickPayAmount, setQuickPayAmount, quickPayRef, setQuickPayRef, setEditInvGuestName, setEditInvMobile,
    setEditInvRoomNumber, setEditInvCheckInDate, setEditInvCheckOutDate, setEditInvRoomCharges,
    setEditInvExtraBedCharges, setEditInvExtraPersonCharges, setEditInvFoodCharges,
    setEditInvServiceCharges, setEditInvDiscount, editInvGstRate, setEditInvAdvancePaid,
    setEditInvPaymentRows, setEditInvIsPaid,
  };
}
