import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBill, DEFAULT_BILL_SETTINGS } from './billCalculator';
import {
  extractExplicitRoomTax,
  resolveDashboardRoomTax,
  resolveRoomTaxFromInvoice,
  resolveRoomTaxFromTaxRows,
} from './dashboardRoomTax';

test('extractExplicitRoomTax preserves valid zero and rejects missing/non-finite values', () => {
  assert.equal(extractExplicitRoomTax(0), 0);
  assert.equal(extractExplicitRoomTax('0'), 0);
  assert.equal(extractExplicitRoomTax(285.72), 285.72);
  assert.equal(extractExplicitRoomTax(-5), 0);
  assert.equal(extractExplicitRoomTax(undefined), undefined);
  assert.equal(extractExplicitRoomTax(null), undefined);
  assert.equal(extractExplicitRoomTax(''), undefined);
  assert.equal(extractExplicitRoomTax(Number.NaN), undefined);
});

test('non-GST room with 5% GST food produces explicit roomTax=0 despite food-only headlineGstRate=5', () => {
  const bill = calculateBill({
    gstEnabled: false,
    settings: { ...DEFAULT_BILL_SETTINGS, roomGstRate: 5, foodGstRate: 5, roomRateIncludesGst: false },
    charges: [
      { id: 'r1', kind: 'room', description: 'Room Charges', amount: 5000 },
      { id: 'f1', kind: 'food', description: 'Food Order', amount: 200, explicitGstRate: 5 },
    ],
    payments: [],
  });
  assert.equal(bill.totalTax, 10);
  assert.equal(bill.roomTax, 0);
  assert.equal(bill.headlineGstRate, 5);
  assert.equal(bill.isGstInvoice, true);

  const res = resolveDashboardRoomTax({
    booking: {
      id: 'BKG-NONGST',
      roomSubtotal: 5000,
      otherServicesTotal: 200,
      taxRate: bill.headlineGstRate,
      taxAmount: bill.totalTax,
      roomTaxAmount: bill.roomTax,
      gstInvoice: bill.isGstInvoice,
    },
  });
  assert.deepEqual(res, { roomTax: 0, resolved: true, source: 'explicit_room_tax' });
});

test('legacy non-GST room + 5% GST food without roomTax resolves to 0 from taxRows without trusting food-only gstRate', () => {
  const res = resolveRoomTaxFromInvoice({
    id: 'INV-LEGACY-NONGST',
    roomCharges: 5000,
    foodCharges: 200,
    discount: 0,
    gstRate: 5, // food-only headline rate!
    gst: 10,
    taxAmount: 10,
    isWithoutGst: false, // because food had GST
    taxRows: [{ rate: 5, taxable: 200, cgst: 5, sgst: 5, tax: 10 }],
  });
  assert.equal(res.resolved, true);
  assert.equal(res.roomTax, 0);
  assert.equal(res.source, 'tax_rows_non_gst_room');
});

test('legacy mixed-rate invoice (12% room + 12% ancillary + 5% food) without roomTax resolves exact 960 from taxRows', () => {
  const res = resolveRoomTaxFromInvoice({
    id: 'INV-LEGACY-MIXED',
    roomCharges: 8000,
    serviceCharges: 500,
    foodCharges: 200,
    discount: 0,
    gstRate: 5, // intentionally stale/wrong headline rate to prove it is never used
    gst: 1030,
    taxAmount: 1030,
    isWithoutGst: false,
    taxRows: [
      { rate: 12, taxable: 8500, cgst: 510, sgst: 510, tax: 1020 },
      { rate: 5, taxable: 200, cgst: 5, sgst: 5, tax: 10 },
    ],
  });
  assert.equal(res.resolved, true);
  assert.equal(res.roomTax, 960);
  assert.equal(res.roomNetSubtotalOverride, 8000);
  assert.equal(res.source, 'tax_rows_unique_slab');
});

test('legacy GP-BKG-636048 invoice without roomTax resolves exact inclusive room GST 285.72 from taxRows', () => {
  const res = resolveRoomTaxFromInvoice({
    id: 'INV-LEGACY-636048',
    roomCharges: 4761.9,
    extraPersonCharges: 952.38,
    serviceCharges: 1000,
    otherCharges: 100,
    foodCharges: 120,
    discount: 0,
    gst: 346.72,
    taxAmount: 346.72,
    isWithoutGst: false,
    taxRows: [{ rate: 5, taxable: 6934.28, cgst: 173.36, sgst: 173.36, tax: 346.72 }],
  });
  assert.equal(res.resolved, true);
  assert.equal(res.roomTax, 285.72);
  assert.equal(res.roomNetSubtotalOverride, 5714.28);
  assert.equal(res.source, 'tax_rows_unique_slab');
});

test('unresolvable legacy records report exact missing fields and NEVER substitute totalTax or headline taxRate', () => {
  // 1. Legacy mixed-charge BookingRecord with placeholder otherServices[].taxAmount === 0 and no taxRows
  const bkgRes = resolveDashboardRoomTax({
    booking: {
      id: 'GP-BKG-636048-LEGACY',
      roomSubtotal: 5714.28,
      otherServicesTotal: 1220,
      otherServices: [
        { id: 'POS-31924', serviceType: 'POS_FOOD', amount: 120, taxAmount: 0 },
        { id: 'EC-CUSTOM-1', serviceType: 'SPA / OTHER', amount: 1000, taxAmount: 0 },
        { id: 'EC-AUX-1', serviceType: 'SPA / OTHER', amount: 100, taxAmount: 0 },
      ],
      taxRate: 5,
      taxAmount: 346.72,
      gstInvoice: true,
      totalPayable: 7281,
    },
  });
  assert.equal(bkgRes.resolved, false);
  assert.equal(bkgRes.roomTax, 0);
  assert.equal(bkgRes.source, 'unresolved');
  assert.ok(Array.isArray(bkgRes.missingFields) && bkgRes.missingFields.length >= 2);

  // 2. Legacy pre-v2 invoice without roomTax and without taxRows
  const invRes = resolveRoomTaxFromInvoice({
    id: 'INV-PRE-V2',
    roomCharges: 8000,
    foodCharges: 200,
    serviceCharges: 500,
    gstRate: 12,
    gst: 1030,
    isWithoutGst: false,
  });
  assert.equal(invRes.resolved, false);
  assert.equal(invRes.roomTax, 0);
  assert.equal(invRes.source, 'unresolved');
  assert.ok(Array.isArray(invRes.missingFields) && invRes.missingFields.length >= 2);

  // 3. Ambiguous multi-slab taxRows where both slabs can hold roomNet and no per-charge rates distinguish them
  const ambig = resolveRoomTaxFromTaxRows({
    taxRows: [
      { rate: 12, taxable: 200, tax: 24 },
      { rate: 5, taxable: 200, tax: 10 },
    ],
    roomNet: 200,
    nonRoomTaxableCap: 200,
  });
  assert.equal(ambig, null);
});
