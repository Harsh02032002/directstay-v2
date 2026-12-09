import React, { useMemo, useState } from 'react';
import {
  BillCharge,
  BillPayment,
  BillSettings,
  calculateBill,
  r2,
} from '@directstay/shared/billing/billCalculator';
import { isActiveInvoice } from '@directstay/shared/billing/stayBilling';
import {
  DetailedFoodItemLine,
  extractDetailedFoodLinesForStay,
  isGenericFoodSummaryLine,
} from '@directstay/shared/print/pdfDownload';
import {
  callAuthoritativeBillingApi,
  generateIdempotencyKey,
  getClientKnownStateRevision,
  hasAuthSessionToken,
  publishAuthoritativeStatePatch,
} from '../../../data/billingApi';

import EditInvoiceDialog from './modals/EditInvoiceDialog';
import {
  AnyRec, BillTab, FoodLine, PayRow,
  allocateRows, assembleReissue, isIsoDate, nightsBetween, num, rowsFromInvoice, scopeOf,
} from './utils/reissue';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
/**
 * Edit Invoice (Admin Hub → Invoices & Billing)
 *
 * - Works on ONE bill (Room Bill / Food Bill / Combined Bill) or on all three when the stay was split.
 * - If Room & Food were NOT split at Check-Out, the user can split them right here.
 * - Finalized invoices are immutable on the server (audit rule), so Save re-issues a corrected invoice and
 *   marks the old one "Superseded → Replaced by <new no.>" — the full history stays intact.
 */

interface EditInvoiceModalProps {
  invoiceId: string;
  invoices: AnyRec[];
  billSettings: BillSettings;
  appCheckins?: AnyRec[];
  appBookings?: AnyRec[];
  posOrders?: AnyRec[];
  onSave: (nextInvoices: AnyRec[], summary: string) => void;
  onClose: () => void;
}

export default function EditInvoiceModal({
  invoiceId,
  invoices,
  billSettings,
  appCheckins = [],
  appBookings = [],
  posOrders = [],
  onSave,
  onClose,
}: EditInvoiceModalProps) {
  const today = getTodayIst();
  const clicked = invoices.find((i) => i.id === invoiceId) || null;

  const group = useMemo(() => {
    if (!clicked) return null;
    const sameStay = invoices.filter(
      (i) =>
        isActiveInvoice(i) &&
        !String(i.id).startsWith('FOLIO-') &&
        String(i.bookingId || '') === String(clicked.bookingId || '')
    );
    const clickedScope = scopeOf(clicked);
    const isSplit = clickedScope === 'room_only' || clickedScope === 'food_only';
    const roomInv = isSplit ? (clickedScope === 'room_only' ? clicked : sameStay.find((i) => scopeOf(i) === 'room_only') || null) : null;
    const foodInv = isSplit ? (clickedScope === 'food_only' ? clicked : sameStay.find((i) => scopeOf(i) === 'food_only') || null) : null;
    const checkin =
      appCheckins.find(
        (c) =>
          String(c?.id || '') === String(clicked.checkInId || '') ||
          String(c?.id || '') === String(clicked.bookingId || '') ||
          String(c?.bookingId || '') === String(clicked.bookingId || '')
      ) || null;
    const booking = appBookings.find((b) => String(b?.id || '') === String(clicked.bookingId || '')) || null;
    return { isSplit, roomInv, foodInv, checkin, booking, clickedScope };
  }, [clicked, invoices, appCheckins, appBookings]);

  const roomSource: AnyRec | null = group ? (group.isSplit ? group.roomInv : clicked) : null;

  // Older invoices sometimes keep restaurant / room-service lines inside "other services" (foodCharges = 0).
  // Pull those out so they show as Food lines and can be split into a separate Food Bill.
  const hiddenFoodLines: AnyRec[] =
    clicked && group && !group.isSplit && num(clicked.foodCharges) <= 0 && Array.isArray(clicked.ledgerLines)
      ? clicked.ledgerLines.filter(
          (l: AnyRec) =>
            l &&
            l.type === 'charge' &&
            !['food', 'room', 'extra_bed', 'extra_person', 'early_checkin', 'late_checkout', 'fine', 'water', 'laundry'].includes(
              String(l.kind || '')
            ) &&
            /food|restaurant|room service|f&b|kot|pos/i.test(String(l.description || '')) &&
            num(l.charges) > 0
        )
      : [];
  const hiddenFoodSum = r2(hiddenFoodLines.reduce((s, l) => s + num(l.charges), 0));

  const initialFoodLines = (): FoodLine[] => {
    if (!clicked || !group) return [];
    const mk = (d: string, a: number, i: number, date?: string): FoodLine => ({
      id: `fl-${i}-${Date.now()}`,
      description: d,
      amount: String(r2(a)),
      date: date || undefined,
    });
    const detailedToFoodLines = (items: DetailedFoodItemLine[], targetTotal: number): FoodLine[] => {
      const dSum = r2(items.reduce((s, it) => s + num(it.amount), 0));
      const shouldScale =
        targetTotal > 0 && dSum > 0 && Math.abs(dSum - targetTotal) > 0.05 && Math.abs(dSum - targetTotal) <= Math.max(2, targetTotal * 0.2);
      let running = 0;
      return items.map((it, i) => {
        let amt = r2(num(it.amount));
        if (shouldScale) {
          amt = i === items.length - 1 ? Math.max(0, r2(targetTotal - running)) : r2((amt / dSum) * targetTotal);
        }
        running = r2(running + amt);
        return mk(it.description, amt, i, it.dateIso || undefined);
      });
    };

    const detailed = extractDetailedFoodLinesForStay({
      invoice: (group.foodInv || clicked) as any,
      checkinRecord: group.checkin as any,
      bookingRecord: group.booking as any,
      posOrders,
    });

    if (group.isSplit) {
      const fi = group.foodInv;
      if (!fi) return detailed.length > 0 ? detailedToFoodLines(detailed, 0) : [];
      const lines: AnyRec[] = Array.isArray(fi.ledgerLines)
        ? fi.ledgerLines.filter(
            (l: AnyRec) =>
              l &&
              l.type === 'charge' &&
              (l.kind === 'food' || /food|restaurant|room service|kot|pos/i.test(String(l.description || '')))
          )
        : [];
      const hasNonGenericSaved = lines.length > 0 && lines.some((l) => !isGenericFoodSummaryLine(l.description));
      if (hasNonGenericSaved) {
        return lines.map((l, i) => mk(String(l.description || 'Food'), num(l.charges), i, l.date || undefined));
      }
      if (detailed.length > 0) {
        return detailedToFoodLines(detailed, num(fi.foodCharges));
      }
      if (lines.length > 0) {
        return lines.map((l, i) => mk(String(l.description || 'Food'), num(l.charges), i, l.date || undefined));
      }
      return num(fi.foodCharges) > 0 ? [mk('Restaurant & Food Charges', num(fi.foodCharges), 0)] : [];
    }

    const foodTotal = num(clicked.foodCharges);
    const ledger: AnyRec[] = Array.isArray(clicked.ledgerLines)
      ? clicked.ledgerLines.filter((l: AnyRec) => l && l.type === 'charge' && l.kind === 'food')
      : [];
    const hasNonGenericLedger = ledger.length > 0 && ledger.some((l) => !isGenericFoodSummaryLine(l.description));
    if (hasNonGenericLedger) {
      return ledger.map((l, i) => mk(String(l.description || 'Food'), num(l.charges), i, l.date || undefined));
    }
    if (detailed.length > 0) {
      return detailedToFoodLines(detailed, foodTotal > 0 ? foodTotal : hiddenFoodSum);
    }
    if (ledger.length > 0) {
      return ledger.map((l, i) => mk(String(l.description || 'Food'), num(l.charges), i, l.date || undefined));
    }
    if (foodTotal <= 0) {
      return hiddenFoodLines.map((l, i) => mk(String(l.description || 'Food'), num(l.charges), i, l.date || undefined));
    }
    return [mk('Restaurant & Food Charges', foodTotal, 0)];
  };

  const rs = roomSource || {};
  const rsIsV2 = rs.billEngine === 'v2';
  const rsFine = num(rs.fineCharges);

  const [guestName, setGuestName] = useState<string>(String(clicked?.guestName || ''));
  const [guestMobile, setGuestMobile] = useState<string>(String(clicked?.guestMobile || clicked?.mobile || ''));
  const [roomNumbers, setRoomNumbers] = useState<string>(
    Array.isArray(clicked?.roomNumbers) && clicked!.roomNumbers.length > 0
      ? clicked!.roomNumbers.join(', ')
      : String(clicked?.roomNumber || '')
  );
  const [checkInDate, setCheckInDate] = useState<string>(String(clicked?.checkInDate || '').slice(0, 10));
  const [checkOutDate, setCheckOutDate] = useState<string>(String(clicked?.checkOutDate || '').slice(0, 10));
  const [notes, setNotes] = useState<string>(String(clicked?.notes || ''));

  const [roomCharges, setRoomCharges] = useState<string>(String(num(rs.roomCharges)));
  const [extraBed, setExtraBed] = useState<string>(String(num(rs.extraBedCharges)));
  const [extraPerson, setExtraPerson] = useState<string>(String(num(rs.extraPersonCharges)));
  const [earlyLate, setEarlyLate] = useState<string>(String(num(rs.earlyCheckInCharges) + num(rs.lateCheckOutCharges)));
  const [services, setServices] = useState<string>(
    String(
      Math.max(
        0,
        r2(
          num(rs.waterCharges) +
            num(rs.laundryCharges) +
            num(rs.serviceCharges) +
            Math.max(0, num(rs.otherCharges) - (rsIsV2 ? rsFine : 0)) -
            hiddenFoodSum
        )
      )
    )
  );
  const [fine, setFine] = useState<string>(String(rsFine));
  const [discount, setDiscount] = useState<string>(String(num(rs.discount)));

  const [foodLines, setFoodLines] = useState<FoodLine[]>(initialFoodLines);

  const invHasNoGst = (rec: any): boolean =>
    Boolean(
      rec &&
        (rec.isWithoutGst === true ||
          (rec.gstRate !== undefined && num(rec.gstRate) <= 0 && num(rec.gst ?? rec.taxAmount) <= 0) ||
          (rec.gstRate === undefined && num(rec.gst ?? rec.taxAmount) <= 0))
    );
  const clickedIsMixed = Boolean(
    clicked &&
      Array.isArray((clicked as any).taxRows) &&
      (clicked as any).taxRows.length > 0 &&
      num((clicked as any).taxableAmount) > 0 &&
      num((clicked as any).taxableAmount) < Math.max(0, num(clicked.subtotal) - num(clicked.discount)) - 0.01 &&
      num(clicked.foodCharges) > 0
  );
  const roomRefForGst = group?.isSplit ? group.roomInv || clicked : clicked;
  const foodRefForGst = group?.isSplit ? group.foodInv || (group.clickedScope === 'food_only' ? clicked : null) : clicked;
  const initialRoomGstOn = clickedIsMixed ? false : !invHasNoGst(roomRefForGst);
  const initialFoodGstOn = clickedIsMixed
    ? true
    : foodRefForGst
    ? !invHasNoGst(foodRefForGst)
    : initialRoomGstOn;
  const [gstOn, setGstOn] = useState<boolean>(initialRoomGstOn);
  const [foodGstOn, setFoodGstOn] = useState<boolean>(initialFoodGstOn);

  const [wantSplit, setWantSplit] = useState<boolean>(false);
  const splitActive = Boolean(group?.isSplit) || wantSplit;
  const [tab, setTab] = useState<BillTab>(group?.isSplit ? (group.clickedScope === 'food_only' ? 'food' : 'room') : 'combined');
  const effTab: BillTab = splitActive ? tab : 'combined';

  const [roomPay, setRoomPay] = useState<PayRow[]>(() =>
    rowsFromInvoice(group?.isSplit ? group.roomInv : clicked, today)
  );
  const [foodPay, setFoodPay] = useState<PayRow[]>(() => (group?.isSplit ? rowsFromInvoice(group.foodInv, today) : []));
  const [error, setError] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  if (!clicked || !group) return null;

  const origCheckInDate = String(clicked.checkInDate || '').slice(0, 10);
  const origCheckOutDate = String(clicked.checkOutDate || '').slice(0, 10);
  const nights =
    checkInDate === origCheckInDate && checkOutDate === origCheckOutDate && Number(clicked.nights) > 0
      ? Number(clicked.nights)
      : nightsBetween(checkInDate, checkOutDate);
  const roomNoList = roomNumbers
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const primaryRoom = roomNoList[0] || 'N/A';

  const settingsForBill: BillSettings = { ...billSettings, roomRateIncludesGst: false };

  const buildRoomCharges = (): BillCharge[] => {
    const c: BillCharge[] = [];
    const push = (id: string, kind: BillCharge['kind'], description: string, amt: number, extra: Partial<BillCharge> = {}) => {
      if (amt > 0) c.push({ id, kind, description, amount: r2(amt), roomNumber: primaryRoom, ...extra });
    };
    const rc = Math.max(0, num(roomCharges));
    push('edit-room', 'room', 'Room Charges', rc, { nights, rate: r2(rc / nights) });
    push('edit-xbed', 'extra_bed', 'Extra Bed Charges', Math.max(0, num(extraBed)));
    push('edit-xpax', 'extra_person', 'Extra Person Charges', Math.max(0, num(extraPerson)));
    push('edit-early', 'early_checkin', 'Early Check-In / Late Check-Out Charges', Math.max(0, num(earlyLate)));
    push('edit-svc', 'service', 'Water / Laundry / Other Services', Math.max(0, num(services)));
    push('edit-fine', 'fine', 'Room Damage / Fine', Math.max(0, num(fine)));
    return c;
  };
  const buildFoodCharges = (): BillCharge[] =>
    foodLines
      .filter((l) => num(l.amount) > 0)
      .map((l, i) => ({
        id: `edit-food-${i}`,
        kind: 'food' as const,
        description: l.description.trim() || 'Restaurant & Food Charges',
        amount: r2(num(l.amount)),
        date: l.date || checkOutDate || today,
        roomNumber: primaryRoom,
        gstExempt: !foodGstOn,
        explicitGstRate: foodGstOn ? billSettings.foodGstRate || 5 : 0,
      }));
  const toPayments = (rows: PayRow[], tag: string): BillPayment[] =>
    rows
      .filter((r) => num(r.amount) > 0)
      .map((r, i) => ({
        id: r.id || `${tag}-${i}`,
        amount: r2(num(r.amount)),
        method: r.method || 'Cash',
        date: r.date || today,
        reference: r.reference || undefined,
        note: tag === 'food' ? 'Food Bill Settlement' : tag === 'room' ? 'Room Bill Settlement' : undefined,
      }));

  const disc = Math.max(0, num(discount));
  const roomCh = buildRoomCharges();
  const foodCh = buildFoodCharges();
  const roomPays = toPayments(roomPay, splitActive ? 'room' : 'pay');
  const foodPays = toPayments(foodPay, 'food');

  const calcWith = (charges: BillCharge[], payments: BillPayment[], discountAmt: number, enabled: boolean) =>
    calculateBill({ charges, payments, discount: discountAmt, gstEnabled: enabled, settings: settingsForBill });

  const roomBill = calcWith(roomCh, roomPays, disc, gstOn);
  const foodBill = calcWith(foodCh, foodPays, 0, foodGstOn);
  const taggedRoomForCombined = roomCh.map((c) => ({
    ...c,
    gstExempt: c.kind === 'fine' ? true : !gstOn,
    explicitGstRate: c.kind === 'fine' ? 0 : gstOn ? billSettings.roomGstRate || 5 : 0,
  }));
  const combinedUnsplitBill = calcWith([...taggedRoomForCombined, ...foodCh], roomPays, disc, gstOn || foodGstOn);

  const grandAll = splitActive ? r2(roomBill.grandTotal + foodBill.grandTotal) : combinedUnsplitBill.grandTotal;
  const paidAll = splitActive ? r2(roomBill.receipts + foodBill.receipts) : combinedUnsplitBill.receipts;
  const dueAll = splitActive ? r2(roomBill.balance + foodBill.balance) : combinedUnsplitBill.balance;

  const enableSplit = () => {
    const a = allocateRows(roomPay, roomBill.grandTotal);
    setRoomPay(a.room);
    setFoodPay(a.food);
    setWantSplit(true);
    // If no food lines are loaded yet, pull itemized POS food dishes first; otherwise give an empty row to fill.
    if (foodLines.length === 0) {
      const detailed = extractDetailedFoodLinesForStay({
        invoice: clicked as any,
        checkinRecord: group.checkin as any,
        bookingRecord: group.booking as any,
        posOrders,
      });
      if (detailed.length > 0) {
        setFoodLines(
          detailed.map((it, idx) => ({
            id: `fl-split-${idx}-${Date.now()}`,
            description: it.description,
            amount: String(r2(num(it.amount))),
            date: it.dateIso || undefined,
          }))
        );
      } else {
        setFoodLines([{ id: `fl-split-${Date.now()}`, description: '', amount: '' }]);
      }
    }
    // Show Combined view (Room + Item-Wise Food side by side) so all dishes are visible immediately before saving.
    setTab('combined');
  };
  const disableSplit = () => {
    setRoomPay([...roomPay, ...foodPay]);
    setFoodPay([]);
    setWantSplit(false);
    setTab('combined');
  };

  const updateRow = (which: 'room' | 'food', id: string, patch: Partial<PayRow>) => {
    const setter = which === 'room' ? setRoomPay : setFoodPay;
    setter((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };
  const addRow = (which: 'room' | 'food', amount = '') => {
    const setter = which === 'room' ? setRoomPay : setFoodPay;
    setter((prev) => [
      ...prev,
      { id: `pay-new-${Date.now()}-${prev.length}`, amount, method: 'Cash', date: today, reference: '' },
    ]);
  };
  const removeRow = (which: 'room' | 'food', id: string) => {
    const setter = which === 'room' ? setRoomPay : setFoodPay;
    setter((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSave = async () => {
    if (isSaving) return;
    setError('');
    if (!guestName.trim()) {
      setError('Guest name is required.');
      return;
    }
    if (!isIsoDate(checkInDate) || !isIsoDate(checkOutDate)) {
      setError('Valid Check-In and Check-Out dates are required.');
      return;
    }
    if (checkOutDate < checkInDate) {
      setError('Check-Out date cannot be before Check-In date.');
      return;
    }
    const converting = !group.isSplit && wantSplit;
    const issueRoom = splitActive ? effTab !== 'food' || converting : true;
    const issueFood = splitActive ? effTab !== 'room' || converting : false;
    if (issueRoom && roomCh.length === 0 && !(splitActive === false && foodCh.length > 0)) {
      setError('Room Bill needs at least one charge greater than ₹0.');
      return;
    }
    if (issueFood && foodCh.length === 0) {
      setError('Add at least one food line (amount above ₹0) to issue a Food Bill.');
      return;
    }

    if (hasAuthSessionToken()) {
      setIsSaving(true);
      try {
        const targetHotelId = String(clicked.hotelId || appBookings[0]?.hotelId || 'hotel-1');
        const authRes = await callAuthoritativeBillingApi(
          `/api/billing/invoices/${encodeURIComponent(clicked.id)}/reissue`,
          {
            action: 'edit_reissue',
            hotelId: targetHotelId,
            invoiceId: clicked.id,
            guestName: guestName.trim(),
            guestMobile: guestMobile.trim(),
            roomNumbers: roomNoList,
            checkInDate,
            checkOutDate,
            notes,
            roomCharges: Math.max(0, num(roomCharges)),
            extraBedCharges: Math.max(0, num(extraBed)),
            extraPersonCharges: Math.max(0, num(extraPerson)),
            earlyCheckInCharges: Math.max(0, num(earlyLate)),
            serviceCharges: Math.max(0, num(services)),
            fineCharges: Math.max(0, num(fine)),
            discount: disc,
            foodLines: foodLines
              .filter((l) => num(l.amount) > 0)
              .map((l) => ({
                id: l.id,
                description: l.description,
                amount: num(l.amount),
                date: l.date,
              })),
            gstOn,
            foodGstOn,
            splitActive,
            wantSplit,
            tab: effTab,
            roomPayments: roomPay,
            foodPayments: foodPay,
          },
          {
            idempotencyKey: generateIdempotencyKey(`reissue-${clicked.id}`),
            expectedRevision: getClientKnownStateRevision(),
          }
        );

        publishAuthoritativeStatePatch({
          hotelId: targetHotelId,
          stateRevision: authRes.stateRevision,
          mergeMode: authRes.mergeMode,
          invoices: authRes.invoices,
          bookings: authRes.bookings,
          checkins: authRes.checkins,
          auditLogs: authRes.auditLogs,
        });
        onSave(authRes.invoices, authRes.summary);
        return;
      } catch (err: any) {
        setError(err?.message || 'Failed to reissue invoice on server.');
        setIsSaving(false);
        return;
      }
    }

    const res = assembleReissue({
      clicked,
      invoices,
      billSettings,
      group: { isSplit: group.isSplit, roomInv: group.roomInv, foodInv: group.foodInv },
      form: { guestName, guestMobile, roomNoList, primaryRoom, checkInDate, checkOutDate, nights, notes },
      bills: { roomBill, foodBill, combinedUnsplitBill },
      chargeCounts: { room: roomCh.length, food: foodCh.length },
      pays: { roomPays, foodPays },
      splitActive,
      wantSplit,
      tab: effTab,
      totals: { grand: grandAll, paid: paidAll, due: dueAll },
      today,
    });
    if ('error' in res) {
      setError(res.error);
      return;
    }
    onSave(res.next, res.summary);
  };

  return (
    <EditInvoiceDialog {...{
      clicked,
      group,
      billSettings,
      splitActive, wantSplit, gstOn, foodGstOn, isSaving,
      effTab,
      setTab,
      onClose, disableSplit, enableSplit,
      handleSave,
      guestName,
      guestMobile,
      roomNumbers,
      checkInDate,
      checkOutDate,
      roomCharges,
      extraBed,
      extraPerson,
      earlyLate,
      services,
      fine,
      discount,
      notes,
      error,
      setGuestName,
      setGuestMobile,
      setRoomNumbers,
      setCheckInDate,
      setCheckOutDate,
      setRoomCharges,
      setExtraBed,
      setExtraPerson,
      setEarlyLate,
      setServices,
      setFine,
      setDiscount,
      setNotes,
      setGstOn, setFoodGstOn,
      foodLines,
      setFoodLines,
      roomBill, foodBill, combinedUnsplitBill,
      roomPay, foodPay,
      addRow,
      updateRow,
      removeRow,
      grandAll, paidAll, dueAll,
    }} />
  );
}
