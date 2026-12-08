import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBillSettings } from '@directstay/shared/billing/billCalculator';
import { buildInvoiceRecord, buildStayBill } from '@directstay/shared/billing/stayBilling';
import { computeDailyCollectionSheet } from '@directstay/shared/billing/dailyCollectionEngine';
import {
  buildAuthoritativeHubSummary,
  computeAuthoritativeNightlyDayKpis,
} from './finance.service';
import { computeDashboardMetrics } from '../../../../web/src/features/dashboard/dashboardMetrics';
import { hydrateBookingsRoomsInvoices } from '../../../../web/src/app/integrated-hub/mappers/hydrateBookingsRoomsInvoices';

const HARSH_HOTEL_ID = 'hotel-harsh-test';

function buildHarshHotelFixture(opts?: {
  revision?: number;
  includeFinalizedInvoice?: boolean;
  stripInvoiceRoomTax?: boolean;
}) {
  const revision = opts?.revision ?? 601;
  const hotel: any = {
    id: HARSH_HOTEL_ID,
    name: 'Harsh Hotel',
    isGstEnabled: true,
    defaultGstRate: 5,
    roomGstRate: 5,
    foodGstRate: 5,
    taxOnAncillary: true,
    roomRateIncludesGst: true,
  };

  const rooms: any[] = ['101', '102', '103', '104', '105'].map((number, idx) => ({
    id: `rm-${number}`,
    hotelId: HARSH_HOTEL_ID,
    number,
    category: 'Deluxe',
    rate: 5000,
    status: idx === 0 ? 'Occupied' : 'Available',
    cleaningStatus: 'Clean',
  }));

  const booking: any = {
    id: 'GP-BKG-636048',
    bookingNo: 'GP-BKG-636048',
    hotelId: HARSH_HOTEL_ID,
    guestName: 'Test Guest',
    mobile: '9999999999',
    roomNumber: '101',
    roomNumbers: ['101'],
    roomType: 'Deluxe',
    adults: 6,
    children: 0,
    checkInDate: '2026-12-01',
    checkOutDate: '2026-12-02',
    bookingDate: '2026-12-01',
    nights: 1,
    roomSubtotal: 5000,
    bookingAmount: 6814.28,
    hasExtraPerson: true,
    extraPersonCount: 1,
    extraPersonRate: 1000,
    extraPersonNights: 1,
    extraPersonChargeApplied: 1000,
    roomRateIncludesGst: true,
    isWithoutGst: false,
    gstInvoice: true,
    gstRate: 5,
    status: 'Checked In',
    isCheckedIn: true,
    advanceAmount: 1155,
    amountPaid: 1155,
    paymentMethod: 'Cash',
    payments: [
      {
        id: 'PAY-GP-BKG-636048-checkin',
        amount: 1155,
        paymentMethod: 'Cash',
        paymentType: 'Advance Deposit',
        dateTime: '2026-12-01',
        notes: 'Check-in cash payment',
      },
    ],
  };

  const checkin: any = {
    id: 'GP-BKG-636048',
    bookingId: 'GP-BKG-636048',
    hotelId: HARSH_HOTEL_ID,
    guestName: 'Test Guest',
    mobile: '9999999999',
    roomNumber: '101',
    roomRate: 5000,
    adults: 6,
    children: 0,
    checkInDate: '2026-12-01',
    checkOutDate: '2026-12-02',
    nights: 1,
    hasExtraPerson: true,
    extraPersonCount: 1,
    extraPersonRate: 1000,
    extraPersonNights: 1,
    extraPersonChargeApplied: 1000,
    roomRateIncludesGst: true,
    isWithoutGst: false,
    gstRate: 5,
    advanceAmount: 1155,
    cashAmountPaid: 1155,
    onlineAmountPaid: 0,
    paymentMethod: 'Cash',
    status: 'Active',
    isCheckedIn: true,
    extraCharges: [
      {
        id: 'EC-CUSTOM-1',
        category: 'Service',
        description: 'Custom Add-on × 1',
        amount: 1000,
        dateTime: '2026-12-01',
      },
      {
        id: 'EC-AUX-1',
        category: 'Other',
        description: 'Auxiliary Charges (Room 101)',
        amount: 100,
        dateTime: '2026-12-01',
      },
    ],
    payments: [
      {
        id: 'PAY-GP-BKG-636048-checkin',
        amount: 1155,
        paymentMethod: 'Cash',
        paymentType: 'Advance Deposit',
        dateTime: '2026-12-01',
        notes: 'Check-in cash payment',
      },
    ],
  };

  const posOrder: any = {
    id: 'POS-31924',
    orderNumber: 'POS-31924',
    hotelId: HARSH_HOTEL_ID,
    orderType: 'Room Service',
    roomNumber: '101',
    bookingId: 'GP-BKG-636048',
    checkInId: 'GP-BKG-636048',
    guestName: 'Test Guest',
    items: [{ itemId: 'm1', itemName: 'Tea & Snacks', quantity: 1, price: 120, total: 120 }],
    subtotal: 120,
    discount: 0,
    taxAmount: 6,
    gstAmount: 6,
    gstRate: 5,
    grandTotal: 126,
    totalAmount: 126,
    paymentMethod: 'Room Charge',
    paymentStatus: 'Unpaid',
    postToRoomBill: true,
    status: 'Served',
    date: '2026-12-01',
    createdAt: '2026-12-01T10:00:00+05:30',
  };

  const invoices: any[] = [];
  if (opts?.includeFinalizedInvoice) {
    const stay = buildStayBill({
      booking,
      checkin,
      posOrders: [posOrder],
      rooms,
      hotelSettings: hotel,
    });
    const inv = buildInvoiceRecord({
      id: 'INV-FINAL-GP-BKG-636048',
      invoiceNumber: 'INV/101/2026-27',
      hotelId: HARSH_HOTEL_ID,
      bookingId: 'GP-BKG-636048',
      checkInId: 'GP-BKG-636048',
      guestName: 'Test Guest',
      roomNumbers: ['101'],
      checkInDate: '2026-12-01',
      checkOutDate: '2026-12-02',
      nights: 1,
      bill: stay.bill,
      paymentMethod: 'Cash',
      dateCreated: '2026-12-01',
      invoiceStatus: 'Finalized',
      extra: { isFinalInvoice: true },
    });
    if (opts.stripInvoiceRoomTax) {
      delete inv.roomTax;
      delete inv.roomGst;
    }
    invoices.push(inv);
  }

  return makeMemDbFixture({
    revision,
    hotel,
    rooms,
    bookings: [booking],
    checkins: [checkin],
    invoices,
    posOrders: [posOrder],
  });
}

function makeMemDbFixture(input: {
  revision: number;
  hotel: any;
  rooms: any[];
  bookings: any[];
  checkins: any[];
  invoices?: any[];
  posOrders?: any[];
  laundryOrders?: any[];
  waterBottles?: any[];
}) {
  const invoices = input.invoices || [];
  const posOrders = input.posOrders || [];
  const laundryOrders = input.laundryOrders || [];
  const waterBottles = input.waterBottles || [];

  const stateDoc = {
    _id: 'FULL_PMS_BACKUP',
    data: {
      _stateRevision: input.revision,
      hotels: [input.hotel],
      rooms: input.rooms,
      bookings: input.bookings,
      checkins: input.checkins,
      invoices,
      posOrders,
      expenses: [],
      laundryOrders,
      waterBottles,
      miscIncome: [],
      vendorBills: [],
      handovers: [],
      ownerPayments: [],
      dailyClosings: [],
      vouchers: [],
      pettyCash: [],
      cashBankAccounts: [],
      inventoryPurchases: [],
      inventorySuppliers: [],
      vendors: [],
      reimbursements: [],
      auditLogs: [],
    },
  };

  const memDb: any = {
    collection: (name: string) => ({
      findOne: async () => (name === 'pms_app_state' ? stateDoc : null),
      find: () => ({ toArray: async () => [] }),
    }),
  };

  return {
    hotel: input.hotel,
    rooms: input.rooms,
    bookings: input.bookings,
    checkins: input.checkins,
    invoices,
    posOrders,
    laundryOrders,
    waterBottles,
    memDb,
  };
}

function runClientHydrateAndDashboard(params: {
  selectedDate: string;
  hotel: any;
  rooms: any[];
  bookings: any[];
  checkins: any[];
  invoices?: any[];
  posOrders?: any[];
  laundryOrders?: any[];
  waterBottles?: any[];
}) {
  let hydratedBookings: any[] = [];
  let hydratedRooms: any[] = [];
  hydrateBookingsRoomsInvoices({
    appRooms: params.rooms,
    appBookings: params.bookings,
    appCheckins: params.checkins,
    appInvoices: params.invoices || [],
    appWaterBottles: params.waterBottles || [],
    appPosOrders: params.posOrders || [],
    appLaundryOrders: params.laundryOrders || [],
    billSettings: normalizeBillSettings(params.hotel),
    setBookings: (v: any[]) => {
      hydratedBookings = v;
    },
    setRooms: (v: any[]) => {
      hydratedRooms = v;
    },
    setAssetGroups: () => {},
    setInvoices: () => {},
  });

  const metrics = computeDashboardMetrics({
    selectedDate: params.selectedDate,
    rooms: hydratedRooms,
    bookings: hydratedBookings,
    tasks: [],
    appRooms: params.rooms,
    appBookings: params.bookings,
    appCheckins: params.checkins,
    appPosOrders: params.posOrders || [],
    appInvoices: params.invoices || [],
  });

  return { hydratedBookings, hydratedRooms, metrics };
}

test('GP-BKG-636048: Server Dashboard and Client fallback both yield ADR 6000 / RevPAR 1200, preserve POS GST once (126), and keep folio 7281 / 1155 / 6126', async () => {
  const fx = buildHarshHotelFixture({ revision: 601 });

  // 1. Folio totals remain completely intact
  const withPos = buildStayBill({
    booking: fx.bookings[0],
    checkin: fx.checkins[0],
    posOrders: fx.posOrders,
    rooms: fx.rooms,
    hotelSettings: fx.hotel,
  });
  assert.equal(withPos.bill.subtotal, 6934.28);
  assert.equal(withPos.bill.totalTax, 346.72);
  assert.equal(withPos.bill.roomTax, 285.72);
  assert.equal(withPos.bill.grandTotal, 7281);
  assert.equal(withPos.bill.receipts, 1155);
  assert.equal(withPos.bill.balance, 6126);

  // 2. Server Dashboard (GET /api/finance/hub-summary engine)
  const hub = await buildAuthoritativeHubSummary(fx.memDb, {
    hotelId: HARSH_HOTEL_ID,
    date: '2026-12-01',
    lite: true,
    includePreviousDay: false,
  });
  assert.equal(hub.dayFinancials.nightlyRoomRevenue, 6000);
  assert.equal(hub.dayFinancials.adr, 6000);
  assert.equal(hub.dayFinancials.revpar, 1200);
  assert.equal(hub.dayFinancials.nightlyFnbRevenue, 126); // ₹120 food + ₹6 POS GST preserved ONCE
  assert.equal(hub.dayFinancials.nightlyRevenue, 6126); // 6000 + 126, zero POS GST double count

  // 3. Client calculation fallback (hydrateBookingsRoomsInvoices -> computeDashboardMetrics)
  const client = runClientHydrateAndDashboard({
    selectedDate: '2026-12-01',
    hotel: fx.hotel,
    rooms: fx.rooms,
    bookings: fx.bookings,
    checkins: fx.checkins,
    invoices: fx.invoices,
    posOrders: fx.posOrders,
  });
  assert.equal(client.hydratedBookings[0].roomTaxAmount, 285.72);
  assert.equal(client.hydratedBookings[0].totalPayable, 7281);
  assert.equal(client.hydratedBookings[0].amountPaid, 1155);
  assert.equal(client.hydratedBookings[0].dueAmount, 6126);
  assert.equal(client.metrics.todaysRoomRevenue, 6000);
  assert.equal(client.metrics.adrToday, 6000);
  assert.equal(client.metrics.revParToday, 1200);
  assert.equal(client.metrics.todaysFnbRevenue, 126); // ₹120 food + ₹6 POS GST preserved ONCE
});

test('Daily Collection Report pre-patch formulas remain restored and reconciled (5+6+7=6061, 8+13=7281, walk-in & advance POS rows)', () => {
  const fx = buildHarshHotelFixture({ revision: 602 });
  const walkInPos: any = {
    id: 'POS-WALKIN-1',
    orderNumber: 'POS-WALKIN-1',
    hotelId: HARSH_HOTEL_ID,
    orderType: 'Dine In',
    guestName: 'Walk-in Diner',
    subtotal: 200,
    discount: 0,
    taxAmount: 10,
    gstAmount: 10,
    gstRate: 5,
    grandTotal: 210,
    totalAmount: 210,
    paymentMethod: 'Cash',
    paymentStatus: 'Paid',
    status: 'Settled',
    date: '2026-12-01',
    createdAt: '2026-12-01T13:00:00+05:30',
  };
  const advPos: any = {
    id: 'POS-ADV-1',
    bookingNumber: 'ADV-101',
    hotelId: HARSH_HOTEL_ID,
    guestOrGroupName: 'Banquet Advance',
    bookingDate: '2026-12-01',
    eventDate: '2026-12-01',
    totalAmount: 1050,
    gstAmount: 50,
    advanceAmount: 500,
    balanceAmount: 550,
    paymentMethod: 'Cash',
    status: 'Confirmed',
  };

  const sheet = computeDailyCollectionSheet({
    selectedDate: '2026-12-01',
    rooms: fx.rooms,
    bookings: fx.bookings,
    checkins: fx.checkins,
    invoices: [],
    expenses: [],
    posOrders: [...fx.posOrders, walkInPos],
    posAdvanceBookings: [advPos],
    handovers: [],
    ownerPayments: [],
    waterBottles: [],
    laundryOrders: [],
    hotelSettings: fx.hotel,
  });

  const stayRow = sheet.reportRows.find((r) => String(r.roomNumber) === '101');
  assert.ok(stayRow, 'Expected stay row');
  assert.equal(stayRow.roomTariff, 5714.28);
  assert.equal(stayRow.gst, 346.72);
  assert.equal(stayRow.totalRoom, 6061); // (5+6+7) reconciled
  assert.equal(stayRow.totalExtra, 1220); // (9+10+11+12)
  assert.equal(stayRow.grandTotal, 7281); // (8+13) = 6061 + 1220 = 7281

  const walkInRow = sheet.reportRows.find((r) => String(r.guestName).toUpperCase().includes('WALK-IN DINER'));
  assert.ok(walkInRow, 'Expected walk-in POS row');
  assert.equal(walkInRow.gst, 10);
  assert.equal(walkInRow.totalRoom, 10); // pre-patch behavior preserved so (5+6+7) and (8+13) reconcile
  assert.equal(walkInRow.food, 200);
  assert.equal(walkInRow.grandTotal, 210);

  const advRow = sheet.reportRows.find((r) => String(r.guestName).toUpperCase().includes('BANQUET ADVANCE'));
  assert.ok(advRow, 'Expected advance POS row');
  assert.equal(advRow.gst, 50);
  assert.equal(advRow.totalRoom, 50); // pre-patch behavior preserved for advance POS rows too
  assert.equal(advRow.food, 1000);
  assert.equal(advRow.grandTotal, 1050);
});

test('Non-GST room (5000, valid 0 room GST) with 5% GST food (200 + 10 GST): Server and Client keep ADR 5000 / RevPAR 1000 and preserve POS GST once (210)', async () => {
  const hotelId = 'hotel-nongst-room';
  const hotel: any = {
    id: hotelId,
    name: 'Non-GST Room Hotel',
    isGstEnabled: true,
    defaultGstRate: 5,
    roomGstRate: 5,
    foodGstRate: 5,
    taxOnAncillary: true,
    roomRateIncludesGst: false,
  };
  const rooms: any[] = ['101', '102', '103', '104', '105'].map((number, idx) => ({
    id: `rm-${number}`,
    hotelId,
    number,
    category: 'Deluxe',
    rate: 5000,
    status: idx === 0 ? 'Occupied' : 'Available',
  }));
  const booking: any = {
    id: 'BKG-NONGST-1',
    bookingNo: 'BKG-NONGST-1',
    hotelId,
    guestName: 'Non-GST Guest',
    roomNumber: '101',
    roomNumbers: ['101'],
    checkInDate: '2026-12-01',
    checkOutDate: '2026-12-02',
    bookingDate: '2026-12-01',
    nights: 1,
    roomSubtotal: 5000,
    isWithoutGst: true,
    gstInvoice: false,
    status: 'Checked In',
    isCheckedIn: true,
    payments: [],
  };
  const checkin: any = {
    ...booking,
    bookingId: 'BKG-NONGST-1',
    roomRate: 5000,
    status: 'Active',
  };
  const posOrder: any = {
    id: 'POS-NONGST-FOOD',
    orderNumber: 'POS-NONGST-FOOD',
    hotelId,
    orderType: 'Room Service',
    roomNumber: '101',
    bookingId: 'BKG-NONGST-1',
    checkInId: 'BKG-NONGST-1',
    guestName: 'Non-GST Guest',
    items: [{ itemId: 'f1', itemName: 'Dinner', quantity: 1, price: 200, total: 200 }],
    subtotal: 200,
    discount: 0,
    taxAmount: 10,
    gstAmount: 10,
    gstRate: 5,
    isWithoutGst: false, // explicitly GST-enabled food on a non-GST room!
    grandTotal: 210,
    totalAmount: 210,
    paymentMethod: 'Room Charge',
    paymentStatus: 'Unpaid',
    postToRoomBill: true,
    status: 'Served',
    date: '2026-12-01',
    createdAt: '2026-12-01T19:00:00+05:30',
  };

  const stay = buildStayBill({ booking, checkin, posOrders: [posOrder], rooms, hotelSettings: hotel });
  assert.equal(stay.bill.roomTax, 0);
  assert.equal(stay.bill.totalTax, 10);
  assert.equal(stay.bill.headlineGstRate, 5); // food-only headline rate!

  const fx = makeMemDbFixture({
    revision: 603,
    hotel,
    rooms,
    bookings: [booking],
    checkins: [checkin],
    posOrders: [posOrder],
  });

  // Server Dashboard
  const hub = await buildAuthoritativeHubSummary(fx.memDb, {
    hotelId,
    date: '2026-12-01',
    lite: true,
  });
  assert.equal(hub.dayFinancials.nightlyRoomRevenue, 5000);
  assert.equal(hub.dayFinancials.adr, 5000);
  assert.equal(hub.dayFinancials.revpar, 1000);
  assert.equal(hub.dayFinancials.nightlyFnbRevenue, 210); // ₹200 + ₹10 POS GST once
  assert.equal(hub.dayFinancials.nightlyRevenue, 5210);

  // Client fallback
  const client = runClientHydrateAndDashboard({
    selectedDate: '2026-12-01',
    hotel,
    rooms,
    bookings: [booking],
    checkins: [checkin],
    posOrders: [posOrder],
  });
  assert.equal(client.hydratedBookings[0].roomTaxAmount, 0);
  assert.equal(client.metrics.todaysRoomRevenue, 5000);
  assert.equal(client.metrics.adrToday, 5000);
  assert.equal(client.metrics.revParToday, 1000);
  assert.equal(client.metrics.todaysFnbRevenue, 210);
  assert.equal(client.metrics.todaysRevenue, 5210);
});

test('Legacy mixed-rate data (12% room 8000 + 12% ancillary 500 + 5% food 200): Server and Client yield ADR 8960 / RevPAR 1792 and preserve POS GST once (210)', async () => {
  const hotelId = 'hotel-mixed-rate';
  // Current hotel settings changed to 5% room, 5% food — legacy finalized invoice still holds historical 12% room + 5% food taxRows WITHOUT inv.roomTax!
  const currentHotel: any = {
    id: hotelId,
    name: 'Mixed Rate Hotel',
    isGstEnabled: true,
    defaultGstRate: 5,
    roomGstRate: 5,
    foodGstRate: 5,
    taxOnAncillary: true,
    roomRateIncludesGst: false,
  };
  const historicalHotel: any = {
    ...currentHotel,
    defaultGstRate: 12,
    roomGstRate: 12,
    foodGstRate: 5,
  };
  const rooms: any[] = ['101', '102', '103', '104', '105'].map((number, idx) => ({
    id: `rm-${number}`,
    hotelId,
    number,
    category: 'Suite',
    rate: 8000,
    status: idx === 0 ? 'Occupied' : 'Available',
  }));
  const booking: any = {
    id: 'BKG-MIXED-1',
    bookingNo: 'BKG-MIXED-1',
    hotelId,
    guestName: 'Mixed Rate Guest',
    roomNumber: '101',
    roomNumbers: ['101'],
    checkInDate: '2026-12-01',
    checkOutDate: '2026-12-02',
    bookingDate: '2026-12-01',
    nights: 1,
    roomSubtotal: 8000,
    isWithoutGst: false,
    gstInvoice: true,
    status: 'Checked Out',
    isCheckedIn: true,
    isCheckedOut: true,
    payments: [],
  };
  const checkin: any = {
    ...booking,
    bookingId: 'BKG-MIXED-1',
    roomRate: 8000,
    extraCharges: [
      { id: 'EC-SVC-1', category: 'Service', description: 'Airport Pickup', amount: 500, dateTime: '2026-12-01' },
    ],
  };
  const posOrder: any = {
    id: 'POS-MIXED-FOOD',
    orderNumber: 'POS-MIXED-FOOD',
    hotelId,
    orderType: 'Room Service',
    roomNumber: '101',
    bookingId: 'BKG-MIXED-1',
    checkInId: 'BKG-MIXED-1',
    guestName: 'Mixed Rate Guest',
    items: [{ itemId: 'f1', itemName: 'Lunch', quantity: 1, price: 200, total: 200 }],
    subtotal: 200,
    discount: 0,
    taxAmount: 10,
    gstAmount: 10,
    gstRate: 5,
    grandTotal: 210,
    totalAmount: 210,
    paymentMethod: 'Room Charge',
    paymentStatus: 'Unpaid',
    postToRoomBill: true,
    status: 'Served',
    date: '2026-12-01',
    createdAt: '2026-12-01T13:00:00+05:30',
  };

  // Part A: Live mixed-rate settings (12% room / 5% food) via buildStayBill
  const liveFx = makeMemDbFixture({
    revision: 604,
    hotel: historicalHotel,
    rooms,
    bookings: [booking],
    checkins: [checkin],
    posOrders: [posOrder],
  });
  const liveHub = await buildAuthoritativeHubSummary(liveFx.memDb, {
    hotelId,
    date: '2026-12-01',
    lite: true,
  });
  assert.equal(liveHub.dayFinancials.nightlyRoomRevenue, 8960); // 8000 + 960 (excludes 60 ancillary GST and 10 food GST)
  assert.equal(liveHub.dayFinancials.adr, 8960);
  assert.equal(liveHub.dayFinancials.revpar, 1792); // round(8960 / 5)
  assert.equal(liveHub.dayFinancials.nightlyFnbRevenue, 210); // 200 + 10 POS GST once

  const liveClient = runClientHydrateAndDashboard({
    selectedDate: '2026-12-01',
    hotel: historicalHotel,
    rooms,
    bookings: [booking],
    checkins: [checkin],
    posOrders: [posOrder],
  });
  assert.equal(liveClient.hydratedBookings[0].roomTaxAmount, 960);
  assert.equal(liveClient.metrics.adrToday, 8960);
  assert.equal(liveClient.metrics.revParToday, 1792);
  assert.equal(liveClient.metrics.todaysFnbRevenue, 210);

  // Part B: Legacy finalized invoice WITHOUT inv.roomTax after hotel changed roomGstRate from 12% to 5%
  const historicalStay = buildStayBill({
    booking,
    checkin,
    posOrders: [posOrder],
    rooms,
    hotelSettings: historicalHotel,
  });
  const legacyInv = buildInvoiceRecord({
    id: 'INV-LEGACY-MIXED-1',
    invoiceNumber: 'INV/501/2026-27',
    hotelId,
    bookingId: 'BKG-MIXED-1',
    checkInId: 'BKG-MIXED-1',
    guestName: 'Mixed Rate Guest',
    roomNumbers: ['101'],
    checkInDate: '2026-12-01',
    checkOutDate: '2026-12-02',
    nights: 1,
    bill: historicalStay.bill,
    paymentMethod: 'Cash',
    dateCreated: '2026-12-01',
    invoiceStatus: 'Finalized',
    extra: { isFinalInvoice: true },
  });
  delete legacyInv.roomTax;
  delete legacyInv.roomGst;

  const legacyFx = makeMemDbFixture({
    revision: 605,
    hotel: currentHotel,
    rooms,
    bookings: [booking],
    checkins: [checkin],
    invoices: [legacyInv],
    posOrders: [posOrder],
  });
  const legacyHub = await buildAuthoritativeHubSummary(legacyFx.memDb, {
    hotelId,
    date: '2026-12-01',
    lite: true,
  });
  assert.equal(legacyHub.dayFinancials.nightlyRoomRevenue, 8960);
  assert.equal(legacyHub.dayFinancials.adr, 8960);
  assert.equal(legacyHub.dayFinancials.revpar, 1792);
  assert.equal(legacyHub.dayFinancials.nightlyFnbRevenue, 210);

  const legacyClient = runClientHydrateAndDashboard({
    selectedDate: '2026-12-01',
    hotel: currentHotel,
    rooms,
    bookings: [booking],
    checkins: [checkin],
    invoices: [legacyInv],
    posOrders: [posOrder],
  });
  assert.equal(legacyClient.metrics.todaysRoomRevenue, 8960);
  assert.equal(legacyClient.metrics.adrToday, 8960);
  assert.equal(legacyClient.metrics.revParToday, 1792);
  assert.equal(legacyClient.metrics.todaysFnbRevenue, 210);
});

test('Legacy BookingRecord missing roomTaxAmount and taxRows never substitutes totalTax and never double-counts POS GST', () => {
  const fx = buildHarshHotelFixture({ revision: 606 });
  const legacyHubBooking: any = {
    id: 'GP-BKG-636048',
    bookingNo: 'GP-BKG-636048',
    customerName: 'Test Guest',
    checkInDate: '2026-12-01',
    checkOutDate: '2026-12-02',
    nights: 1,
    status: 'Checked In',
    isCheckedIn: true,
    isCheckedOut: false,
    roomNumbers: ['101'],
    roomSubtotal: 5714.28,
    otherServicesTotal: 1220,
    discountAmount: 0,
    taxRate: 5,
    taxAmount: 346.72, // total folio tax — MUST NOT be substituted!
    gstInvoice: true,
    totalPayable: 7281,
    amountPaid: 1155,
    dueAmount: 6126,
    otherServices: [
      { id: 'POS-31924', orderNumber: 'POS-31924', serviceType: 'POS_FOOD', description: 'Food', amount: 120, taxAmount: 0, dateTime: '2026-12-01', isPaid: false },
      { id: 'EC-CUSTOM-1', orderNumber: 'ORD-1', serviceType: 'SPA / OTHER', description: 'Custom Add-on', amount: 1000, taxAmount: 0, dateTime: '2026-12-01', isPaid: false },
      { id: 'EC-AUX-1', orderNumber: 'ORD-2', serviceType: 'SPA / OTHER', description: 'Auxiliary', amount: 100, taxAmount: 0, dateTime: '2026-12-01', isPaid: false },
    ],
  };

  // Server KPI path directly with legacy BookingRecord
  const serverKpi = computeAuthoritativeNightlyDayKpis(
    {
      rooms: fx.rooms,
      bookings: fx.bookings,
      checkins: fx.checkins,
      invoices: [],
      posOrders: fx.posOrders,
      expenses: [],
      inventoryPurchases: [],
      inventorySuppliers: [],
      pettyCash: [],
      cashBankAccounts: [],
      vouchers: [],
      vendors: [],
      ownerPayments: [],
      reimbursements: [],
      handovers: [],
      auditLogs: [],
      miscIncome: [],
      vendorBills: [],
      posAdvanceBookings: [],
      laundryOrders: [],
      waterBottles: [],
    },
    [legacyHubBooking],
    '2026-12-01'
  );
  // MUST NOT substitute totalTax (346.72 -> 6061) and MUST preserve POS GST once (126, zero double-count)
  assert.notEqual(serverKpi.adr, 6061);
  assert.equal(serverKpi.nightlyRoomRevenue, 5714.28);
  assert.equal(serverKpi.nightlyFnbRevenue, 126);

  // Client fallback path directly with legacy BookingRecord
  const clientKpi = computeDashboardMetrics({
    selectedDate: '2026-12-01',
    rooms: fx.rooms.map((r) => ({ ...r, name: `Room ${r.number}`, isLive: true, cleaningStatus: 'Clean', amenities: [] })) as any,
    bookings: [legacyHubBooking],
    tasks: [],
    appPosOrders: fx.posOrders,
  });
  assert.notEqual(clientKpi.adrToday, 6061);
  assert.equal(clientKpi.todaysRoomRevenue, 5714);
  assert.equal(clientKpi.todaysFnbRevenue, 126);
});
