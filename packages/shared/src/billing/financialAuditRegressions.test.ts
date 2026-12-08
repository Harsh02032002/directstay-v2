import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDdmmyyyy, isDateWithinRange } from '../dates/reportingDates';
import { computeHotelFinancialSummary } from './financeEngine';
import {
  computeAuthoritativeOpeningCash,
  computeDailyCollectionSheet,
} from './dailyCollectionEngine';
import { buildStayBill } from './stayBilling';

test('IST date helpers convert UTC midnight-crossing ISO timestamps to IST calendar dates', () => {
  // 2026-12-08T19:00:00.000Z is 2026-12-09 00:30:00 IST
  assert.equal(formatDdmmyyyy('2026-12-08T19:00:00.000Z'), '09-12-2026');
  assert.equal(isDateWithinRange('2026-12-08T19:00:00.000Z', '2026-12-09', '2026-12-09'), true);
  assert.equal(isDateWithinRange('2026-12-08T19:00:00.000Z', '2026-12-08', '2026-12-08'), false);
});

test('financeEngine separates operatingByMethod from Owner Capital and preserves post-checkout invoice settlement', () => {
  const summary = computeHotelFinancialSummary({
    hotelId: 'hotel-1',
    fromDate: '2026-12-09',
    toDate: '2026-12-09',
    invoices: [
      {
        id: 'INV-1',
        hotelId: 'hotel-1',
        invoiceNumber: 'INV/26-27/001',
        bookingId: 'BKG-1',
        guestName: 'Test Guest',
        roomNumber: '101',
        dateCreated: '2026-12-09',
        roomCharges: 2000,
        finalAmount: 2100,
        gst: 100,
        gstRate: 5,
        amountPaid: 2100,
        pendingAmount: 0,
        isPaid: true,
        paymentStatus: 'Paid',
        paymentMethod: 'UPI',
      } as any,
    ],
    checkins: [
      {
        id: 'CI-1',
        bookingId: 'BKG-1',
        hotelId: 'hotel-1',
        guestName: 'Test Guest',
        roomNumber: '101',
        checkInDate: '2026-12-08',
        checkOutDate: '2026-12-09',
        // Only initial advance recorded on checkin; remaining 1100 settled later via PAY-INV
        payments: [
          { id: 'P-ADV', amount: 1000, paymentMethod: 'Cash', paymentType: 'Advance Deposit', dateTime: '2026-12-08' },
        ],
      } as any,
    ],
    ownerPayments: [
      {
        id: 'OWN-CAP-1',
        hotelId: 'hotel-1',
        date: '2026-12-09',
        directorName: 'Owner',
        type: 'Capital Contribution',
        category: 'Capital Contribution',
        amount: 50000,
        paymentMethod: 'Bank Transfer',
        status: 'Completed',
      } as any,
    ],
    pettyCash: [
      // Auto-mirrored expense outflow must NOT be double-counted in pettyCashDirectOutflows
      {
        id: 'PC-EXP-1',
        hotelId: 'hotel-1',
        date: '2026-12-09',
        type: 'Outflow',
        amount: 500,
        category: 'Utilities',
        notes: 'Expense #EXP-1: Electricity',
      } as any,
    ],
  });

  // Post-checkout invoice settlement must stay Paid (0 outstanding), not overwritten to 1100 unpaid
  assert.equal(summary.receivables.totalOutstanding, 0);
  // Owner Capital should appear in cashAndBank.byMethod, NOT in cashAndBank.operatingByMethod
  assert.equal(summary.cashAndBank.operatingByMethod?.['Bank Transfer']?.inflow || 0, 0);
  assert.equal(summary.cashAndBank.byMethod['Bank Transfer'].inflow, 50000);
  // Mirrored PC-EXP-* must NOT inflate operating expenses
  assert.equal(summary.expenses.totalOperatingExpensesPaidCash, 0);
});

test('folioCollector deduplicates split hybrid Advance Deposits mirrored between booking.payments and checkin.payments', () => {
  const { folio } = buildStayBill({
    booking: {
      id: 'BKG-HYB',
      guestName: 'Hybrid Guest',
      roomNumber: '102',
      checkInDate: '2026-12-08',
      checkOutDate: '2026-12-09',
      roomRate: 2000,
      payments: [
        { id: 'bp-adv-1', amount: 1000, paymentMethod: 'Cash', paymentType: 'Advance Deposit', date: '2026-12-08' },
      ],
    } as any,
    checkin: {
      id: 'CI-HYB',
      bookingId: 'BKG-HYB',
      guestName: 'Hybrid Guest',
      roomNumber: '102',
      checkInDate: '2026-12-08',
      checkOutDate: '2026-12-09',
      roomRate: 2000,
      payments: [
        { id: 'cp-adv-cash', amount: 400, paymentMethod: 'Cash', paymentType: 'Advance Deposit', date: '2026-12-08' },
        { id: 'cp-adv-upi', amount: 600, paymentMethod: 'UPI', paymentType: 'Advance Deposit', date: '2026-12-08' },
      ],
    } as any,
    rooms: [{ number: '102', rate: 2000 } as any],
  });

  const totalPayments = folio.payments.reduce((s, p) => s + p.amount, 0);
  assert.equal(totalPayments, 1000);
});

test('dailyCollectionEngine skips converted Food Advance Bookings, unpaid cash expenses, and mismatched-stay POS orders', () => {
  const sheet = computeDailyCollectionSheet({
    selectedDate: '2026-12-09',
    rooms: [{ number: '101', rate: 2000 } as any],
    bookings: [],
    checkins: [
      {
        id: 'CI-NEW',
        bookingId: 'BKG-NEW',
        guestName: 'New Guest',
        roomNumber: '101',
        checkInDate: '2026-12-09',
        checkOutDate: '2026-12-10',
        roomRate: 2000,
        status: 'Active',
        payments: [],
      } as any,
    ],
    invoices: [],
    posOrders: [
      // Belongs to previous guest (BKG-OLD) who checked out of Room 101 earlier today
      {
        id: 'POS-OLD',
        orderNumber: 'ORD-OLD',
        bookingId: 'BKG-OLD',
        checkinId: 'CI-OLD',
        roomNumber: '101',
        guestName: 'Old Guest',
        date: '2026-12-09',
        grandTotal: 525,
        taxAmount: 25,
        subtotal: 500,
        paymentMethod: 'Cash',
        paymentStatus: 'Paid',
        isPaid: true,
        postToRoomBill: false,
        status: 'Served',
      } as any,
    ],
    posAdvanceBookings: [
      // Converted advance must be skipped so it is NOT double-counted with POS order
      {
        id: 'ADV-1',
        bookingNumber: 'FAB-001',
        guestOrGroupName: 'Converted Party',
        bookingDate: '2026-12-09',
        eventDate: '2026-12-09',
        status: 'Converted',
        convertedPosOrderId: 'POS-999',
        totalAmount: 1000,
        advanceAmount: 500,
        paymentMethod: 'Cash',
      } as any,
    ],
    expenses: [
      {
        id: 'EXP-UNPAID',
        date: '2026-12-09',
        amount: 700,
        paymentMethod: 'Cash',
        paymentStatus: 'Pending / Payable',
        description: 'Unpaid milk bill',
      } as any,
      {
        id: 'EXP-PAID',
        date: '2026-12-09',
        amount: 300,
        paymentMethod: 'Cash',
        paymentStatus: 'Paid',
        description: 'Paid tea bill',
      } as any,
    ],
  });

  // Unpaid cash expense must NOT reduce cash drawer
  assert.equal(sheet.totalExpenseAmt, 300);
  // Converted Food Advance must NOT appear
  assert.equal(sheet.reportRows.some((r) => r.guestName.includes('CONVERTED PARTY')), false);
  // New Guest in Room 101 must NOT absorb Old Guest's POS order (BKG-OLD)
  const newGuestRow = sheet.reportRows.find((r) => r.guestName.includes('NEW GUEST'));
  assert.ok(newGuestRow);
  assert.equal(newGuestRow.food, 0);

  // Opening cash carry-forward includes non-converted Cash Food Advance from previous day
  const opening = computeAuthoritativeOpeningCash({
    selectedDate: '2026-12-10',
    posAdvanceBookings: [
      {
        id: 'ADV-OPEN',
        bookingNumber: 'FAB-002',
        guestOrGroupName: 'Banquet Advance',
        bookingDate: '2026-12-09',
        eventDate: '2026-12-12',
        status: 'Confirmed',
        totalAmount: 5000,
        advanceAmount: 1500,
        paymentMethod: 'Cash',
      } as any,
    ],
    expenses: [
      {
        id: 'EXP-UNPAID-2',
        date: '2026-12-09',
        amount: 400,
        paymentMethod: 'Cash',
        paymentStatus: 'Unpaid',
      } as any,
    ],
  });
  assert.equal(opening.openingCash, 1500);
});

test('Running Carry-Forward Daily Collection Sheet matches client 3-day draft format to the exact rupee', () => {
  const rooms: any[] = [
    { number: '101', rate: 2000 },
    { number: '105', rate: 1500 },
    { number: '107', rate: 2000 },
    { number: '201', rate: 1500 },
    { number: '203', rate: 1680 },
  ];
  const checkins: any[] = [
    {
      id: 'CI-SASI',
      guestName: 'SASI N',
      roomNumber: '101',
      checkInDate: '2026-12-03',
      checkOutDate: '2026-12-04',
      roomRate: 2000,
      gstRate: 5,
      isWithoutGst: false,
      extraCharges: [
        { id: 'ec-s1', category: 'Food', description: 'Tea', amount: 50, isWithoutGst: true, dateTime: '2026-12-03' },
        { id: 'ec-s2', category: 'Water Bottle', description: 'Water', amount: 20, isWithoutGst: true, dateTime: '2026-12-03' },
        { id: 'ec-s3', category: 'Laundry', description: 'Press', amount: 50, isWithoutGst: true, dateTime: '2026-12-03' },
        { id: 'ec-s4', category: 'Other', description: 'Misc', amount: 20, isWithoutGst: true, dateTime: '2026-12-03' },
      ],
      payments: [
        { id: 'p-s1', amount: 500, paymentMethod: 'Cash', date: '2026-12-03' },
        { id: 'p-s2', amount: 300, paymentMethod: 'UPI', date: '2026-12-03' },
        { id: 'p-s3', amount: 200, paymentMethod: 'ICICI', date: '2026-12-03' },
        { id: 'p-s4', amount: 1240, paymentMethod: 'Cash', date: '2026-12-04' },
      ],
      checkedOutDateTime: '2026-12-04T06:00:00.000Z',
    },
    {
      id: 'CI-TARK-1',
      guestName: 'TARKESHWAR',
      roomNumber: '203',
      checkInDate: '2026-12-03',
      checkOutDate: '2026-12-04',
      roomRate: 1680,
      isWithoutGst: true,
      gstRate: 0,
      extraCharges: [
        { id: 'ec-t1', category: 'Water Bottle', description: 'Water', amount: 20, dateTime: '2026-12-03' },
        { id: 'ec-t2', category: 'Other', description: 'Misc', amount: 100, dateTime: '2026-12-03' },
      ],
      payments: [
        { id: 'p-t1', amount: 800, paymentMethod: 'UPI', date: '2026-12-03' },
        { id: 'p-t2', amount: 1000, paymentMethod: 'ICICI', date: '2026-12-03' },
      ],
      checkedOutDateTime: '2026-12-03T12:00:00.000Z',
    },
    {
      id: 'CI-ADARSH',
      guestName: 'ADARSH JAIN',
      roomNumber: '107',
      checkInDate: '2026-12-03',
      checkOutDate: '2026-12-07',
      roomRate: 2000,
      isWithoutGst: true,
      gstRate: 0,
      extraCharges: [
        { id: 'ec-a1', category: 'Water Bottle', description: 'Water', amount: 50, dateTime: '2026-12-03' },
        { id: 'ec-a2', category: 'Laundry', description: 'Wash', amount: 50, dateTime: '2026-12-03' },
        { id: 'ec-a3', category: 'Other', description: 'Misc', amount: 100, dateTime: '2026-12-03' },
      ],
      payments: [
        { id: 'p-a1', amount: 500, paymentMethod: 'UPI', date: '2026-12-03' },
        { id: 'p-a2', amount: 500, paymentMethod: 'ICICI', date: '2026-12-03' },
        { id: 'p-a3', amount: 5000, paymentMethod: 'Cash', date: '2026-12-04' },
        { id: 'p-a4', amount: 2200, paymentMethod: 'Cash', date: '2026-12-05' },
      ],
    },
    {
      id: 'CI-TARK-2',
      guestName: 'TARKESHWAR',
      roomNumber: '201',
      checkInDate: '2026-12-04',
      checkOutDate: '2026-12-05',
      roomRate: 1500,
      gstRate: 5,
      isWithoutGst: false,
      extraCharges: [
        { id: 'ec-t2-1', category: 'Food', description: 'Dinner', amount: 100, isWithoutGst: true, dateTime: '2026-12-04' },
        { id: 'ec-t2-2', category: 'Water Bottle', description: 'Water', amount: 50, isWithoutGst: true, dateTime: '2026-12-04' },
        { id: 'ec-t2-3', category: 'Laundry', description: 'Laundry', amount: 50, isWithoutGst: true, dateTime: '2026-12-04' },
        { id: 'ec-t2-4', category: 'Other', description: 'Misc', amount: 100, isWithoutGst: true, dateTime: '2026-12-04' },
      ],
      payments: [
        { id: 'p-t2-1', amount: 75, paymentMethod: 'Cash', date: '2026-12-04' },
        { id: 'p-t2-2', amount: 800, paymentMethod: 'UPI', date: '2026-12-04' },
        { id: 'p-t2-3', amount: 1000, paymentMethod: 'ICICI', date: '2026-12-04' },
      ],
      checkedOutDateTime: '2026-12-04T14:00:00.000Z',
    },
    {
      id: 'CI-SANDIP',
      guestName: 'SANDIP',
      roomNumber: '105',
      checkInDate: '2026-12-05',
      checkOutDate: '2026-12-06',
      roomRate: 1500,
      isWithoutGst: true,
      gstRate: 0,
      payments: [
        { id: 'p-snd-1', amount: 1500, paymentMethod: 'Cash', date: '2026-12-05' },
      ],
    },
  ];
  const expenses: any[] = [
    { id: 'exp-d1', date: '2026-12-03', amount: 1500, paymentMethod: 'Cash', paymentStatus: 'Paid' },
  ];
  const handovers: any[] = [
    { id: 'ho-d1', date: '2026-12-03', amount: 4000, paymentMethod: 'Cash' },
  ];
  const dailyClosings: any[] = [
    { id: 'dc-d0', date: '2026-12-02', closingCashActual: 5430, closingCashSystem: 5430 },
  ];
  const hotelSettings: any = {
    isGstEnabled: true,
    roomGstRate: 5,
    foodGstRate: 0,
    waterGstRate: 0,
    laundryGstRate: 0,
    serviceGstRate: 0,
    otherGstRate: 0,
    extraServiceGstRate: 0,
  };

  // DAY 1: 2026-12-03
  const day1 = computeDailyCollectionSheet({ selectedDate: '2026-12-03', rooms, checkins, expenses, handovers, hotelSettings });
  const open1 = computeAuthoritativeOpeningCash({ selectedDate: '2026-12-03', dailyClosings, checkins, expenses, handovers });
  assert.equal(open1.openingCash, 5430);
  assert.equal(day1.totals.openingBalance, 0);
  assert.equal(day1.totals.grandTotal, 12240);
  assert.equal(day1.totals.cash, 500);
  assert.equal(day1.totals.upi, 1600);
  assert.equal(day1.totals.icici, 1700);
  assert.equal(day1.totals.totalPayment, 3800);
  assert.equal(day1.totals.balanceDue, 8440);
  assert.equal(open1.openingCash + day1.totals.cash - day1.totalExpenseAmt - day1.autoOwnerHandover, 430);

  // DAY 2: 2026-12-04 (Day 1 Balance Due 8440 -> Day 2 Opening Balance 8440; Day 1 Closing Cash 430 -> Day 2 Opening Cash 430!)
  const day2 = computeDailyCollectionSheet({ selectedDate: '2026-12-04', rooms, checkins, expenses, handovers, hotelSettings });
  const open2 = computeAuthoritativeOpeningCash({ selectedDate: '2026-12-04', dailyClosings, checkins, expenses, handovers });
  assert.equal(open2.openingCash, 430);
  assert.equal(day2.totals.openingBalance, day1.totals.balanceDue); // 8440 === 8440!
  assert.equal(day2.totals.roomTariff, 1500);
  assert.equal(day2.totals.gst, 75);
  assert.equal(day2.totals.totalExtra, 300);
  assert.equal(day2.totals.grandTotal, 10315);
  assert.equal(day2.totals.cash, 6315);
  assert.equal(day2.totals.upi, 800);
  assert.equal(day2.totals.icici, 1000);
  assert.equal(day2.totals.totalPayment, 8115);
  assert.equal(day2.totals.balanceDue, 2200);
  // Settled Room 203 (TARKESHWAR Day 1) must NOT appear on Day 2
  assert.equal(day2.reportRows.some((r) => r.roomNumber === '203'), false);

  // DAY 3: 2026-12-05 (Day 2 Balance Due 2200 -> Day 3 Opening Balance 2200; Day 2 Closing Cash 6745 -> Day 3 Opening Cash 6745!)
  const day3 = computeDailyCollectionSheet({ selectedDate: '2026-12-05', rooms, checkins, expenses, handovers, hotelSettings });
  const open3 = computeAuthoritativeOpeningCash({ selectedDate: '2026-12-05', dailyClosings, checkins, expenses, handovers });
  assert.equal(open3.openingCash, 6745);
  assert.equal(day3.totals.openingBalance, day2.totals.balanceDue); // 2200 === 2200!
  assert.equal(day3.totals.roomTariff, 1500);
  assert.equal(day3.totals.grandTotal, 3700);
  assert.equal(day3.totals.cash, 3700);
  assert.equal(day3.totals.balanceDue, 0);
  assert.equal(open3.openingCash + day3.totals.cash, 10445);
  // Settled Room 101 (SASI N) must NOT appear on Day 3
  assert.equal(day3.reportRows.some((r) => r.roomNumber === '101'), false);
});
