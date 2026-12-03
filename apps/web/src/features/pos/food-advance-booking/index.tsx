import React, { useState, useMemo, useEffect, useRef } from 'react';
import { FoodAdvanceBooking, FoodAdvancePaymentEntry } from '@directstay/shared/types/pms';
import { showToast } from '@directstay/shared/lib/toast';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import {
  type FoodAdvanceBookingPanelProps,
  type SplitRowDraft,
  getIstTodayStr,
  PAYMENT_MODES,
  resolveDominantPaymentMethod,
  buildFoodAdvanceReceiptHtml,
} from './utils/helpers';
import { BookingsTable } from './components/BookingsTable';
import { BookingFormModal } from './modals/BookingFormModal';
import { SettleBalanceModal } from './modals/SettleBalanceModal';

export default function FoodAdvanceBookingPanel({
  bookings = [],
  hotelName = 'Hotel Restaurant & Banquet',
  loggedInUser = 'Admin',
  foodGstRate = 5,
  availableTables = [],
  onUpdateBookings,
  onCreatePosOrderFromAdvance,
  initialEditBookingId,
  onClearInitialEdit,
}: FoodAdvanceBookingPanelProps) {
  const todayStr = getIstTodayStr();
  const saveLockRef = useRef(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<FoodAdvanceBooking | null>(null);
  const [settlingItem, setSettlingItem] = useState<FoodAdvanceBooking | null>(null);
  const [settleSplitRows, setSettleSplitRows] = useState<SplitRowDraft[]>([]);

  // Form fields
  const [bookingNumber, setBookingNumber] = useState('');
  const [bookingDate, setBookingDate] = useState(todayStr);
  const [guestOrGroupName, setGuestOrGroupName] = useState('');
  const [mobile, setMobile] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [tableNumber, setTableNumber] = useState(() => availableTables[0] || '');
  const [bookingType, setBookingType] = useState('Table Reservation');
  const [meals, setMeals] = useState<Array<'Breakfast' | 'Lunch' | 'Dinner'>>(['Lunch']);
  const [eventDate, setEventDate] = useState(todayStr);
  const [eventTime, setEventTime] = useState('01:00 PM');
  const [pax, setPax] = useState<string>('4');
  const [menuCuisine, setMenuCuisine] = useState('');
  const [mealTypes, setMealTypes] = useState<Array<'Veg' | 'Non-Veg'>>(['Veg']);
  const [ratePerPax, setRatePerPax] = useState<string>('350');
  const [focPax, setFocPax] = useState<string>('0');
  const [manualSubtotalOverride, setManualSubtotalOverride] = useState<string>('');
  const [gstEnabled, setGstEnabled] = useState<boolean>(true);
  const [gstRateInput, setGstRateInput] = useState<string>(String(foodGstRate || 5));
  const [splitRows, setSplitRows] = useState<SplitRowDraft[]>([
    { id: `sp-init`, method: 'Cash', amount: '0', reference: '', date: todayStr },
  ]);
  const [status, setStatus] = useState<FoodAdvanceBooking['status']>('Confirmed');
  const [specialRequest, setSpecialRequest] = useState('');
  const [confirmedBy, setConfirmedBy] = useState(loggedInUser || 'Manager');

  // Tax & totals calculation
  const computedSubtotal = useMemo(() => {
    if (manualSubtotalOverride.trim() !== '') {
      return r2(Math.max(0, Number(manualSubtotalOverride) || 0));
    }
    const chargeablePax = Math.max(0, (Number(pax) || 0) - (Number(focPax) || 0));
    return r2(chargeablePax * (Number(ratePerPax) || 0));
  }, [pax, focPax, ratePerPax, manualSubtotalOverride]);

  const effectiveGstRate = gstEnabled ? Math.max(0, Number(gstRateInput) || 0) : 0;
  const computedGst = useMemo(() => r2((computedSubtotal * effectiveGstRate) / 100), [computedSubtotal, effectiveGstRate]);
  const computedCgst = useMemo(() => r2(computedGst / 2), [computedGst]);
  const computedSgst = useMemo(() => r2(computedGst - computedCgst), [computedGst, computedCgst]);
  const computedTotal = useMemo(() => r2(computedSubtotal + computedGst), [computedSubtotal, computedGst]);

  const totalSplitPaid = useMemo(
    () => r2(splitRows.reduce((s, r) => s + Math.max(0, Number(r.amount) || 0), 0)),
    [splitRows]
  );

  const computedBalance = useMemo(() => r2(Math.max(0, computedTotal - totalSplitPaid)), [computedTotal, totalSplitPaid]);
  const isOverpaid = totalSplitPaid > computedTotal + 0.01;

  const generateNextBookingNo = () => {
    const nums = bookings.map((b) => {
      const m = String(b.bookingNumber || '').match(/(\d+)$/);
      return m ? parseInt(m[1], 10) : 1000;
    });
    const maxN = nums.length > 0 ? Math.max(1000, ...nums) : 1000;
    return `FAB-${maxN + 1}`;
  };

  const openAddModal = () => {
    setEditingItem(null);
    setBookingNumber(generateNextBookingNo());
    setBookingDate(todayStr);
    setGuestOrGroupName('');
    setMobile('');
    setCompanyName('');
    setTableNumber(availableTables[0] || '');
    setBookingType('Table Reservation');
    setMeals(['Lunch']);
    setEventDate(todayStr);
    setEventTime('01:00 PM');
    setPax('4');
    setMenuCuisine('');
    setMealTypes(['Veg']);
    setRatePerPax('350');
    setFocPax('0');
    setManualSubtotalOverride('');
    setGstEnabled(true);
    setGstRateInput(String(foodGstRate || 5));
    setSplitRows([
      { id: `sp-${Date.now()}-1`, method: 'Cash', amount: '0', reference: '', date: todayStr },
    ]);
    setStatus('Confirmed');
    setSpecialRequest('');
    setConfirmedBy(loggedInUser || 'Manager');
    setShowModal(true);
  };

  const openEditModal = (item: FoodAdvanceBooking) => {
    setEditingItem(item);
    setBookingNumber(item.bookingNumber);
    setBookingDate(item.bookingDate || todayStr);
    setGuestOrGroupName(item.guestOrGroupName);
    setMobile(item.mobile || '');
    setCompanyName(item.companyName || '');
    setTableNumber(item.tableNumber || availableTables[0] || '');
    setBookingType(item.bookingType || 'Table Reservation');
    setMeals(item.meals?.length ? item.meals : ['Lunch']);
    setEventDate(item.eventDate || todayStr);
    setEventTime(item.eventTime || '');
    setPax(String(item.pax || 1));
    setMenuCuisine(item.menuCuisine || '');
    setMealTypes(item.mealTypes?.length ? item.mealTypes : ['Veg']);
    setRatePerPax(String(item.ratePerPax || 0));
    setFocPax(String(item.focPax || 0));

    const itemSub = item.subtotal !== undefined ? Number(item.subtotal) : Number(item.totalAmount || 0);
    const expectedAuto = r2(Math.max(0, (item.pax || 0) - (item.focPax || 0)) * (item.ratePerPax || 0));
    setManualSubtotalOverride(Math.abs(itemSub - expectedAuto) > 0.5 ? String(itemSub) : '');
    setGstEnabled(item.gstEnabled ?? Boolean(Number(item.gstAmount || 0) > 0));
    setGstRateInput(String(item.gstRate ?? foodGstRate ?? 5));

    if (Array.isArray(item.payments) && item.payments.length > 0) {
      setSplitRows(
        item.payments.map((p) => ({
          id: p.id || `sp-${Math.random().toString(36).slice(2, 6)}`,
          method: (PAYMENT_MODES.includes(p.method as any) ? p.method : 'Cash') as SplitRowDraft['method'],
          amount: String(p.amount || 0),
          reference: p.reference || '',
          date: p.date || item.bookingDate || todayStr,
        }))
      );
    } else {
      setSplitRows([
        {
          id: `sp-${Date.now()}-1`,
          method: (PAYMENT_MODES.includes(item.paymentMethod as any) ? item.paymentMethod : 'Cash') as SplitRowDraft['method'],
          amount: String(item.advanceAmount || 0),
          reference: '',
          date: item.bookingDate || todayStr,
        },
      ]);
    }

    setStatus(item.status || 'Confirmed');
    setSpecialRequest(item.specialRequest || '');
    setConfirmedBy(item.confirmedBy || loggedInUser || 'Manager');
    setShowModal(true);
  };

  useEffect(() => {
    if (!initialEditBookingId) return;
    const found = bookings.find((b) => b.id === initialEditBookingId);
    if (found) {
      openEditModal(found);
    }
    if (onClearInitialEdit) onClearInitialEdit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialEditBookingId, bookings]);

  const toggleMeal = (m: 'Breakfast' | 'Lunch' | 'Dinner') => {
    setMeals((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const addSplitRow = (setter: React.Dispatch<React.SetStateAction<SplitRowDraft[]>>, defaultMethod: SplitRowDraft['method'] = 'UPI', defaultAmt = '') => {
    setter((prev) => [
      ...prev,
      {
        id: `sp-${Date.now()}-${prev.length + 1}`,
        method: defaultMethod,
        amount: defaultAmt,
        reference: '',
        date: todayStr,
      },
    ]);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (saveLockRef.current) return;
    if (!guestOrGroupName.trim()) {
      showToast('Please enter Guest / Group Name.', 'warning');
      return;
    }
    if (meals.length === 0) {
      showToast('Please select at least one Meal (Breakfast / Lunch / Dinner).', 'warning');
      return;
    }
    if (!editingItem && eventDate < todayStr) {
      showToast(`Cannot book a past date (${eventDate}). Please select today (${todayStr}) or a future date.`, 'error');
      return;
    }
    if (isOverpaid) {
      showToast(`Total split payment (₹${totalSplitPaid}) cannot exceed Total Payable (₹${computedTotal}).`, 'error');
      return;
    }

    const cleanTbl = tableNumber.trim().toUpperCase();
    if (cleanTbl && cleanTbl !== 'BANQUET') {
      const conflict = bookings.find(
        (b) =>
          b.id !== editingItem?.id &&
          b.status !== 'Cancelled' &&
          b.status !== 'Completed' &&
          b.status !== 'No-Show' &&
          String(b.tableNumber || '').toUpperCase() === cleanTbl &&
          b.eventDate === eventDate &&
          ((eventTime.trim() && String(b.eventTime || '').trim().toUpperCase() === eventTime.trim().toUpperCase()) ||
            b.meals.some((m) => meals.includes(m)))
      );
      if (conflict) {
        showToast(
          `Double-booking prevented: Table ${cleanTbl} is already reserved on ${eventDate} (${conflict.eventTime || conflict.meals.join('/')}) for ${conflict.guestOrGroupName}.`,
          'error'
        );
        return;
      }
    }

    saveLockRef.current = true;
    try {
      const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
      const validPayments: FoodAdvancePaymentEntry[] = splitRows
        .filter((r) => Number(r.amount) > 0)
        .map((r) => ({
          id: r.id || `FAP-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          method: r.method,
          amount: r2(Number(r.amount)),
          reference: r.reference.trim() || undefined,
          date: r.date || bookingDate || todayStr,
          time: nowTime,
          recordedBy: loggedInUser || confirmedBy || 'Front Desk',
          paymentType: 'Advance',
        }));

      const totalPaid = r2(validPayments.reduce((s, p) => s + p.amount, 0));
      const balance = r2(Math.max(0, computedTotal - totalPaid));
      const payStatus: FoodAdvanceBooking['paymentStatus'] =
        totalPaid <= 0 ? 'Unpaid' : balance <= 0.01 ? 'Paid' : 'Partially Paid';

      const bNo = bookingNumber.trim() || generateNextBookingNo();
      const record: FoodAdvanceBooking = {
        id: editingItem?.id || `FAB-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        bookingNumber: bNo,
        receiptNumber: editingItem?.receiptNumber || `RCP-${bNo.replace(/[^0-9A-Za-z]/g, '')}`,
        bookingDate,
        guestOrGroupName: guestOrGroupName.trim(),
        mobile: mobile.trim() || undefined,
        companyName: companyName.trim() || undefined,
        tableNumber: cleanTbl || 'BANQUET',
        bookingType,
        meals,
        eventDate,
        eventTime: eventTime.trim() || undefined,
        pax: Math.max(1, Number(pax) || 1),
        menuCuisine: menuCuisine.trim() || 'Standard Buffet / Ala Carte',
        mealTypes: mealTypes.length > 0 ? mealTypes : ['Veg'],
        ratePerPax: Math.max(0, Number(ratePerPax) || 0),
        focPax: Math.max(0, Number(focPax) || 0),
        subtotal: computedSubtotal,
        gstEnabled,
        gstRate: effectiveGstRate,
        gstAmount: computedGst,
        cgst: computedCgst,
        sgst: computedSgst,
        totalAmount: computedTotal,
        advanceAmount: totalPaid,
        balanceAmount: balance,
        paymentMethod: resolveDominantPaymentMethod(validPayments),
        paymentStatus: payStatus,
        payments: validPayments,
        status,
        specialRequest: specialRequest.trim() || undefined,
        confirmedBy: confirmedBy.trim() || loggedInUser || 'Manager',
        convertedPosOrderId: editingItem?.convertedPosOrderId,
        createdAt: editingItem?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      if (editingItem) {
        onUpdateBookings(bookings.map((b) => (b.id === editingItem.id ? record : b)));
        showToast(`Food Advance Booking ${record.bookingNumber} updated!`, 'success');
      } else {
        onUpdateBookings([record, ...bookings]);
        showToast(
          `Food Advance Booking ${record.bookingNumber} created (${record.paymentMethod}, Paid ₹${totalPaid}, Balance ₹${balance})!`,
          'success'
        );
      }
      setShowModal(false);
    } finally {
      setTimeout(() => {
        saveLockRef.current = false;
      }, 250);
    }
  };

  const openSettleModal = (item: FoodAdvanceBooking) => {
    setSettlingItem(item);
    setSettleSplitRows([
      {
        id: `settle-${Date.now()}-1`,
        method: 'Cash',
        amount: String(r2(item.balanceAmount || 0)),
        reference: '',
        date: todayStr,
      },
    ]);
  };

  const handleConfirmSettleBalance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlingItem) return;
    const balanceRemaining = r2(settlingItem.balanceAmount || 0);
    const validRows = settleSplitRows.filter((r) => Number(r.amount) > 0);
    const settleSum = r2(validRows.reduce((s, r) => s + Number(r.amount), 0));

    if (settleSum <= 0) {
      showToast('Enter a positive settlement amount.', 'warning');
      return;
    }
    if (settleSum > balanceRemaining + 0.01) {
      showToast(`Settlement amount (₹${settleSum}) exceeds balance due (₹${balanceRemaining}).`, 'error');
      return;
    }

    const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    const existingPayments: FoodAdvancePaymentEntry[] =
      Array.isArray(settlingItem.payments) && settlingItem.payments.length > 0
        ? settlingItem.payments
        : Number(settlingItem.advanceAmount || 0) > 0
        ? [
            {
              id: `FAP-LEG-${settlingItem.id}`,
              method: settlingItem.paymentMethod || 'Cash',
              amount: r2(settlingItem.advanceAmount),
              date: settlingItem.bookingDate || todayStr,
              paymentType: 'Advance',
            },
          ]
        : [];

    const newPayments: FoodAdvancePaymentEntry[] = validRows.map((r) => ({
      id: `FAP-SET-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      method: r.method,
      amount: r2(Number(r.amount)),
      reference: r.reference.trim() || undefined,
      date: r.date || todayStr,
      time: nowTime,
      recordedBy: loggedInUser || 'Front Desk',
      paymentType: 'Balance Settlement',
    }));

    const mergedPayments = [...existingPayments, ...newPayments];
    const nextAdvance = r2(mergedPayments.reduce((s, p) => s + Number(p.amount || 0), 0));
    const nextBalance = r2(Math.max(0, Number(settlingItem.totalAmount || 0) - nextAdvance));
    const nextPayStatus: FoodAdvanceBooking['paymentStatus'] = nextBalance <= 0.01 ? 'Paid' : 'Partially Paid';

    const updated: FoodAdvanceBooking = {
      ...settlingItem,
      payments: mergedPayments,
      advanceAmount: nextAdvance,
      balanceAmount: nextBalance,
      paymentMethod: resolveDominantPaymentMethod(mergedPayments),
      paymentStatus: nextPayStatus,
      status: nextBalance <= 0.01 ? 'Completed' : settlingItem.status,
      updatedAt: new Date().toISOString(),
    };

    onUpdateBookings(bookings.map((b) => (b.id === settlingItem.id ? updated : b)));
    showToast(
      `Recorded ₹${settleSum} balance settlement (${validRows.map((r) => `${r.method}: ₹${r.amount}`).join(' + ')}) for ${settlingItem.bookingNumber}!`,
      'success'
    );
    setSettlingItem(null);
  };

  const handlePrintReceipt = (item: FoodAdvanceBooking) => {
    const html = buildFoodAdvanceReceiptHtml(item, hotelName, loggedInUser);
    openPrintWindow(html, true);
  };

  const handleDelete = (item: FoodAdvanceBooking) => {
    if (!confirm(`Delete Food Advance Booking ${item.bookingNumber} for ${item.guestOrGroupName}?`)) return;
    onUpdateBookings(bookings.filter((b) => b.id !== item.id));
    showToast(`Food advance booking ${item.bookingNumber} deleted.`, 'info');
  };

  const filteredList = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        b.bookingNumber.toLowerCase().includes(q) ||
        b.guestOrGroupName.toLowerCase().includes(q) ||
        (b.companyName || '').toLowerCase().includes(q) ||
        (b.mobile || '').includes(q)
      );
    });
  }, [bookings, statusFilter, searchQuery]);

  const kpis = useMemo(() => {
    const active = bookings.filter((b) => b.status !== 'Cancelled');
    return {
      count: active.length,
      totalPax: active.reduce((s, b) => s + Number(b.pax || 0), 0),
      totalVal: r2(active.reduce((s, b) => s + Number(b.totalAmount || 0), 0)),
      advCollected: r2(active.reduce((s, b) => s + Number(b.advanceAmount || 0), 0)),
      pendingBal: r2(active.reduce((s, b) => s + Number(b.balanceAmount || 0), 0)),
    };
  }, [bookings]);

  return (
    <div className="space-y-6">
      <BookingsTable
        kpis={kpis}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        filteredList={filteredList}
        openAddModal={openAddModal}
        openSettleModal={openSettleModal}
        onCreatePosOrderFromAdvance={onCreatePosOrderFromAdvance}
        handlePrintReceipt={handlePrintReceipt}
        openEditModal={openEditModal}
        handleDelete={handleDelete}
      />
      <BookingFormModal
        showModal={showModal}
        setShowModal={setShowModal}
        editingItem={editingItem}
        bookingNumber={bookingNumber}
        handleSave={handleSave}
        guestOrGroupName={guestOrGroupName}
        setGuestOrGroupName={setGuestOrGroupName}
        mobile={mobile}
        setMobile={setMobile}
        tableNumber={tableNumber}
        setTableNumber={setTableNumber}
        availableTables={availableTables}
        todayStr={todayStr}
        eventDate={eventDate}
        setEventDate={setEventDate}
        eventTime={eventTime}
        setEventTime={setEventTime}
        pax={pax}
        setPax={setPax}
        ratePerPax={ratePerPax}
        setRatePerPax={setRatePerPax}
        meals={meals}
        toggleMeal={toggleMeal}
        menuCuisine={menuCuisine}
        setMenuCuisine={setMenuCuisine}
        focPax={focPax}
        setFocPax={setFocPax}
        manualSubtotalOverride={manualSubtotalOverride}
        setManualSubtotalOverride={setManualSubtotalOverride}
        gstEnabled={gstEnabled}
        setGstEnabled={setGstEnabled}
        gstRateInput={gstRateInput}
        setGstRateInput={setGstRateInput}
        computedSubtotal={computedSubtotal}
        effectiveGstRate={effectiveGstRate}
        computedGst={computedGst}
        computedCgst={computedCgst}
        computedSgst={computedSgst}
        computedTotal={computedTotal}
        splitRows={splitRows}
        setSplitRows={setSplitRows}
        addSplitRow={addSplitRow}
        totalSplitPaid={totalSplitPaid}
        isOverpaid={isOverpaid}
        computedBalance={computedBalance}
        specialRequest={specialRequest}
        setSpecialRequest={setSpecialRequest}
      />
      <SettleBalanceModal
        settlingItem={settlingItem}
        setSettlingItem={setSettlingItem}
        handleConfirmSettleBalance={handleConfirmSettleBalance}
        settleSplitRows={settleSplitRows}
        setSettleSplitRows={setSettleSplitRows}
        addSplitRow={addSplitRow}
      />
    </div>
  );
}
