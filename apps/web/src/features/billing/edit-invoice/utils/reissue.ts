import { BillPayment, BillSettings, r2 } from '@directstay/shared/billing/billCalculator';
import { allocateInvoiceNumber, buildInvoiceRecord } from '@directstay/shared/billing/stayBilling';

export type AnyRec = Record<string, any>;
export type BillTab = 'room' | 'food' | 'combined';
export type PayRow = { id: string; amount: string; method: string; date: string; reference: string };
export type FoodLine = { id: string; description: string; amount: string; date?: string };

export const num = (v: any): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
export const scopeOf = (i: AnyRec | null | undefined): string => {
  const raw = String(i?.invoiceScope || '').toLowerCase().trim();
  if (raw === 'room_only' || raw === 'food_only') return raw;
  if (raw === 'only other services' && num(i?.foodCharges) > 0 && num(i?.roomCharges) <= 0) return 'food_only';
  if (raw === 'only booking' && i?.isFoodRoomSplitSettled === true) return 'room_only';
  return raw;
};
export const isIsoDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
export const nightsBetween = (a: string, b: string): number => {
  if (!isIsoDate(a) || !isIsoDate(b)) return 1;
  const d = Math.round((new Date(`${b}T00:00:00`).getTime() - new Date(`${a}T00:00:00`).getTime()) / 86400000);
  return Math.max(1, d || 1);
};
export const money = (n: number) =>
  `₹${r2(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function rowsFromInvoice(inv: AnyRec | null | undefined, today: string): PayRow[] {
  if (!inv) return [];
  const hist: AnyRec[] = Array.isArray(inv.paymentHistory) ? inv.paymentHistory : [];
  const valid = hist
    .filter((p) => p && num(p.amount) > 0)
    .map((p, i) => ({
      id: String(p.id || `pay-${i}-${Date.now()}`),
      amount: String(r2(num(p.amount))),
      method: String(p.paymentMethod || p.method || 'Cash'),
      date: String(p.date || inv.dateCreated || today).slice(0, 10),
      reference: String(p.referenceNo || p.reference || ''),
    }));
  if (valid.length > 0) return valid;
  const paid = num(inv.amountPaid ?? inv.paidAmount ?? inv.advancePaid);
  return paid > 0
    ? [
        {
          id: `pay-existing-${Date.now()}`,
          amount: String(r2(paid)),
          method: String(inv.paymentMethod || 'Cash'),
          date: String(inv.dateCreated || today).slice(0, 10),
          reference: '',
        },
      ]
    : [];
}

/** Room-first allocation of existing payment rows between the Room Bill and the Food Bill. */
export function allocateRows(rows: PayRow[], roomCap: number): { room: PayRow[]; food: PayRow[] } {
  let remaining = Math.max(0, r2(roomCap));
  const room: PayRow[] = [];
  const food: PayRow[] = [];
  rows.forEach((r, idx) => {
    const amt = r2(num(r.amount));
    if (amt <= 0) return;
    if (remaining >= amt) {
      room.push(r);
      remaining = r2(remaining - amt);
    } else if (remaining > 0) {
      room.push({ ...r, id: `${r.id}-r`, amount: String(r2(remaining)) });
      food.push({ ...r, id: `${r.id}-f${idx}`, amount: String(r2(amt - remaining)) });
      remaining = 0;
    } else {
      food.push(r);
    }
  });
  return { room, food };
}

const methodSummaryOf = (rows: BillPayment[], fallback: string) =>
  rows.length > 0 ? Array.from(new Set(rows.map((p) => p.method))).join(' + ') : fallback;

export interface AssembleReissueArgs {
  clicked: AnyRec;
  invoices: AnyRec[];
  billSettings: BillSettings;
  group: { isSplit: boolean; roomInv: AnyRec | null; foodInv: AnyRec | null };
  form: {
    guestName: string;
    guestMobile: string;
    roomNoList: string[];
    primaryRoom: string;
    checkInDate: string;
    checkOutDate: string;
    nights: number;
    notes: string;
  };
  bills: { roomBill: AnyRec; foodBill: AnyRec; combinedUnsplitBill: AnyRec };
  chargeCounts: { room: number; food: number };
  pays: { roomPays: BillPayment[]; foodPays: BillPayment[] };
  splitActive: boolean;
  wantSplit: boolean;
  tab: BillTab;
  totals: { grand: number; paid: number; due: number };
  today: string;
}

/**
 * Pure re-issue logic (no React): validates, builds the corrected invoice record(s) and marks the replaced
 * invoice(s) as Superseded. Exported so it can be unit-tested.
 */
export function assembleReissue(
  a: AssembleReissueArgs
): { error: string } | { next: AnyRec[]; summary: string; created: AnyRec[] } {
  const { clicked, invoices, billSettings, group, form, bills, chargeCounts, pays, splitActive, wantSplit, tab, totals } = a;
  if (!form.guestName.trim()) return { error: 'Guest name is required.' };
  if (!isIsoDate(form.checkInDate) || !isIsoDate(form.checkOutDate)) {
    return { error: 'Valid Check-In and Check-Out dates are required.' };
  }
  if (form.checkOutDate < form.checkInDate) return { error: 'Check-Out date cannot be before Check-In date.' };

  const converting = !group.isSplit && wantSplit;
  const issueRoom = splitActive ? tab !== 'food' || converting : true;
  const issueFood = splitActive ? tab !== 'room' || converting : false;
  if (issueRoom && chargeCounts.room === 0 && !(splitActive === false && chargeCounts.food > 0)) {
    return { error: 'Room Bill needs at least one charge greater than ₹0.' };
  }
  if (issueFood && chargeCounts.food === 0) {
    return { error: 'Add at least one food line (amount above ₹0) to issue a Food Bill.' };
  }

  const nowIso = new Date().toISOString();
  const keepDate = String(clicked.dateCreated || a.today).slice(0, 10);
  const supersedeIds = new Set<string>();
  if (!splitActive || converting) supersedeIds.add(clicked.id);
  else {
    if (issueRoom && group.roomInv) supersedeIds.add(group.roomInv.id);
    if (issueFood && group.foodInv) supersedeIds.add(group.foodInv.id);
  }
  const oldNumbers = invoices.filter((i) => supersedeIds.has(i.id)).map((i) => i.invoiceNumber);

  const baseMeta = {
    hotelId: clicked.hotelId,
    bookingId: clicked.bookingId,
    checkInId: clicked.checkInId,
    guestName: form.guestName.trim(),
    guestMobile: form.guestMobile.trim(),
    guestAddress: clicked.guestAddress,
    companyName: clicked.companyName,
    guestGstNumber: clicked.guestGstNumber || clicked.gstNumber,
    roomNumbers: form.roomNoList.length > 0 ? form.roomNoList : [form.primaryRoom],
    checkInDate: form.checkInDate,
    checkOutDate: form.checkOutDate,
    nights: form.nights,
    dateCreated: keepDate,
    invoiceStatus: 'Finalized',
  };
  const origCheckInDate = String(clicked.checkInDate || '').slice(0, 10);
  const origCheckOutDate = String(clicked.checkOutDate || '').slice(0, 10);
  const preserveCheckInSnap = form.checkInDate === origCheckInDate;
  const preserveCheckOutSnap = form.checkOutDate === origCheckOutDate;
  const commonExtra = {
    isFinalInvoice: true,
    bookingNo: clicked.bookingNo,
    notes: form.notes.trim(),
    revisedFromInvoiceNumber: oldNumbers.join(', ') || undefined,
    revisedAt: nowIso,
    ...(preserveCheckInSnap && clicked.arrivalTime ? { arrivalTime: clicked.arrivalTime } : {}),
    ...(preserveCheckOutSnap && (clicked.departureTime || clicked.checkOutTime)
      ? {
          departureTime: clicked.departureTime || clicked.checkOutTime,
          checkOutTime: clicked.checkOutTime || clicked.departureTime,
        }
      : {}),
    ...(preserveCheckOutSnap && clicked.checkedOutDateTime
      ? { checkedOutDateTime: clicked.checkedOutDateTime }
      : {}),
    ...(preserveCheckOutSnap && clicked.plannedCheckOutDate
      ? { plannedCheckOutDate: clicked.plannedCheckOutDate, isEarlyCheckOut: Boolean(clicked.isEarlyCheckOut ?? true) }
      : {}),
  };

  const stamp = Date.now();
  const created: AnyRec[] = [];
  let roomNo = '';
  let roomId = '';

  if (issueRoom) {
    roomId = `INV-${stamp}-${Math.floor(100 + Math.random() * 900)}`;
    const roomBillRef = (splitActive ? bills.roomBill : bills.combinedUnsplitBill) as any;
    roomNo = allocateInvoiceNumber(invoices, billSettings, new Date(), {
      series: roomBillRef?.isGstInvoice ? 'GST' : 'NON_GST',
      gstEnabled: Boolean(roomBillRef?.isGstInvoice),
      isWithoutGst: !roomBillRef?.isGstInvoice,
      hotelId: clicked.hotelId,
    }).invoiceNumber;
    const rec = buildInvoiceRecord({
      ...baseMeta,
      id: roomId,
      invoiceNumber: roomNo,
      bill: roomBillRef,
      paymentMethod: methodSummaryOf(pays.roomPays, String(clicked.paymentMethod || 'Cash')),
      isSeparateInvoice: splitActive ? false : Boolean(clicked.isSeparateInvoice),
      parentInvoiceId: splitActive ? undefined : clicked.parentInvoiceId,
      invoiceScope: (['Only Booking', 'Only Other Services', 'Booking + Other Services'].includes(String(clicked.invoiceScope))
        ? clicked.invoiceScope
        : 'Booking + Other Services') as any,
      extra: {
        ...commonExtra,
        ...(splitActive ? { isFoodRoomSplitSettled: true, invoiceScope: 'room_only' } : {}),
      },
    }) as AnyRec;
    if (splitActive) rec.foodCharges = 0;
    created.push(rec);
  }

  if (issueFood) {
    const foodBillRef = bills.foodBill as any;
    const foodAlloc = allocateInvoiceNumber(
      roomNo ? [{ invoiceNumber: roomNo, isWithoutGst: !((splitActive ? bills.roomBill : bills.combinedUnsplitBill) as any)?.isGstInvoice }, ...invoices] : invoices,
      billSettings,
      new Date(),
      {
        series: foodBillRef?.isGstInvoice ? 'GST' : 'NON_GST',
        gstEnabled: Boolean(foodBillRef?.isGstInvoice),
        isWithoutGst: !foodBillRef?.isGstInvoice,
        hotelId: clicked.hotelId,
        suffix: '-F',
      }
    );
    const rec = buildInvoiceRecord({
      ...baseMeta,
      id: `INV-FOOD-${stamp}-${Math.floor(100 + Math.random() * 900)}`,
      invoiceNumber: foodAlloc.invoiceNumber,
      bill: bills.foodBill as any,
      paymentMethod: methodSummaryOf(pays.foodPays, String(clicked.paymentMethod || 'Cash')),
      isSeparateInvoice: true,
      parentInvoiceId: roomId || group.roomInv?.id,
      invoiceScope: 'Only Other Services',
      extra: {
        ...commonExtra,
        isFoodRoomSplitSettled: true,
        isSeparateInvoice: true,
        invoiceScope: 'food_only',
      },
    }) as AnyRec;
    rec.roomCharges = 0;
    created.push(rec);
  }

  const newRef = created[0];
  const next = [
    ...created,
    ...invoices.map((inv) =>
      supersedeIds.has(inv.id)
        ? {
            ...inv,
            isSuperseded: true,
            invoiceStatus: 'Superseded',
            supersededByInvoiceId: newRef.id,
            supersededByInvoiceNumber: newRef.invoiceNumber,
            supersededAt: nowIso,
          }
        : inv
    ),
  ];

  const label = !splitActive
    ? 'Combined Bill'
    : converting
    ? 'Split into Room Bill + Food Bill'
    : tab === 'room'
    ? 'Room Bill'
    : tab === 'food'
    ? 'Food Bill'
    : 'Room + Food Bills';
  return {
    next,
    created,
    summary: `${label} edited for ${form.guestName.trim()} — ${oldNumbers.join(', ')} → ${created
      .map((c) => c.invoiceNumber)
      .join(' & ')} (Total ${money(totals.grand)}, Paid ${money(totals.paid)}, Due ${money(totals.due)}).`,
  };
}
