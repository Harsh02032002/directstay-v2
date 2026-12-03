import { test } from 'node:test';
import assert from 'node:assert/strict';
import { r2 } from './billCalculator';
import {
  computePosDisplayTaxBreakdown,
  computeSettledPosOrderTotals,
  computeFoodAdvanceTotals,
} from './posBilling';
import {
  resolveDominantPaymentMethod,
  resolvePrimaryPaymentMethodByAmount,
} from './canonicalPayments';
import {
  computeGstReturnSlabSummary,
  computeOtaCommissionSummary,
  computeFallbackStayBillTotals,
} from './gstReporting';

// 1. computePosDisplayTaxBreakdown vs original posA4Invoice formula
test('computePosDisplayTaxBreakdown matches original posA4Invoice logic across GST and non-GST orders', () => {
  const legacyFormula = (order: any, fallbackGstRate = 5) => {
    const isNoGst = Boolean(order.isWithoutGst || Number(order.taxAmount || 0) <= 0);
    const effectiveGstRate = isNoGst
      ? 0
      : Number(order.gstRate !== undefined ? order.gstRate : fallbackGstRate) || 0;
    const halfGstPct = r2(effectiveGstRate / 2);
    const taxTotal = isNoGst ? 0 : r2(Number(order.taxAmount) || 0);
    const cgst = isNoGst ? 0 : r2(taxTotal / 2);
    const sgst = isNoGst ? 0 : r2(taxTotal - cgst);
    const subtotal = r2(Number(order.subtotal) || 0);
    const discount = r2(Number(order.discount) || 0);
    const packaging = r2(Number(order.packagingCharge) || 0);
    const grandTotal = r2(Number(order.grandTotal) || 0);
    const taxableAmount = isNoGst ? grandTotal : r2(Math.max(0, grandTotal - taxTotal));
    return {
      isNoGst,
      effectiveGstRate,
      halfGstPct,
      taxTotal,
      cgst,
      sgst,
      subtotal,
      discount,
      packaging,
      taxableAmount,
      grandTotal,
      advanceApplied: r2(Number(order.advanceDepositApplied) || 0),
      amountPaid: r2(Number(order.amountPaid) || 0),
      balanceDue: r2(Number(order.balanceDue) || 0),
    };
  };

  const samples = [
    { subtotal: 1250, discount: 50, packagingCharge: 30, taxAmount: 61.5, gstRate: 5, grandTotal: 1291.5, amountPaid: 1000, balanceDue: 291.5, advanceDepositApplied: 200 },
    { subtotal: 500, discount: 0, taxAmount: 0, isWithoutGst: true, grandTotal: 500, amountPaid: 500, balanceDue: 0 },
    { subtotal: 999.99, discount: 100, taxAmount: 45.01, grandTotal: 945, amountPaid: 945, balanceDue: 0 },
  ];

  for (const s of samples) {
    assert.deepEqual(computePosDisplayTaxBreakdown(s, 5), legacyFormula(s, 5));
  }
});

// 2. computeSettledPosOrderTotals vs original PosView formula
test('computeSettledPosOrderTotals matches original PosView discount & line-GST proration', () => {
  const legacySettled = (order: any, discountVal: number, foodGstRate: number) => {
    const sub = r2(Number(order.subtotal || 0));
    const clampedDisc = r2(Math.min(sub, Math.max(0, Number(discountVal || 0))));
    const factor = sub > 0 ? Math.max(0, sub - clampedDisc) / sub : 0;
    const tax = order.isWithoutGst
      ? 0
      : Array.isArray(order.items) && order.items.length > 0
      ? r2(
          order.items.reduce((sum: number, oi: any) => {
            const rate = oi.taxRate ?? foodGstRate;
            const lineBase = Number(oi.total || 0) * factor;
            return sum + (lineBase * rate) / 100;
          }, 0)
        )
      : r2(Number(order.taxAmount || 0) * factor);
    const grandTotal = r2(Math.max(0, sub - clampedDisc) + tax);
    return { subtotal: sub, discount: clampedDisc, taxAmount: tax, grandTotal };
  };

  const cases: Array<[any, number, number]> = [
    [{ subtotal: 1000, items: [{ total: 600, taxRate: 5 }, { total: 400, taxRate: 18 }] }, 100, 5],
    [{ subtotal: 800, isWithoutGst: true, items: [{ total: 800, taxRate: 5 }] }, 50, 5],
    [{ subtotal: 500, taxAmount: 25, items: [] }, 999, 5],
    [{ subtotal: 0, taxAmount: 0, items: [] }, 10, 5],
  ];

  for (const [ord, disc, rate] of cases) {
    assert.deepEqual(computeSettledPosOrderTotals(ord, disc, rate), legacySettled(ord, disc, rate));
  }
});

// 3. computeFoodAdvanceTotals vs original FoodAdvanceBookingPanel formula
test('computeFoodAdvanceTotals matches original FoodAdvanceBookingPanel math', () => {
  const legacyAdvance = (
    pax: string,
    focPax: string,
    ratePerPax: string,
    manualSubtotalOverride: string,
    gstEnabled: boolean,
    gstRateInput: string,
    splitAmounts: string[]
  ) => {
    const subtotal =
      manualSubtotalOverride.trim() !== ''
        ? r2(Math.max(0, Number(manualSubtotalOverride) || 0))
        : r2(Math.max(0, (Number(pax) || 0) - (Number(focPax) || 0)) * (Number(ratePerPax) || 0));
    const effectiveGstRate = gstEnabled ? Math.max(0, Number(gstRateInput) || 0) : 0;
    const gst = r2((subtotal * effectiveGstRate) / 100);
    const cgst = r2(gst / 2);
    const sgst = r2(gst - cgst);
    const total = r2(subtotal + gst);
    const totalSplitPaid = r2(splitAmounts.reduce((s, a) => s + Math.max(0, Number(a) || 0), 0));
    const balance = r2(Math.max(0, total - totalSplitPaid));
    const isOverpaid = totalSplitPaid > total + 0.01;
    return { subtotal, effectiveGstRate, gst, cgst, sgst, total, totalSplitPaid, balance, isOverpaid };
  };

  assert.deepEqual(
    computeFoodAdvanceTotals({ pax: '25', focPax: '3', ratePerPax: '450', manualSubtotalOverride: '', gstEnabled: true, gstRate: '5', splitAmounts: ['5000', '2000'] }),
    legacyAdvance('25', '3', '450', '', true, '5', ['5000', '2000'])
  );
  assert.deepEqual(
    computeFoodAdvanceTotals({ pax: '10', focPax: '0', ratePerPax: '300', manualSubtotalOverride: '4250.5', gstEnabled: false, gstRate: '5', splitAmounts: ['4300'] }),
    legacyAdvance('10', '0', '300', '4250.5', false, '5', ['4300'])
  );
});

// 4. resolveDominantPaymentMethod & resolvePrimaryPaymentMethodByAmount
test('payment method resolvers match original food-advance and daily-report behavior', () => {
  assert.equal(resolveDominantPaymentMethod([]), 'Cash');
  assert.equal(resolveDominantPaymentMethod([{ method: 'UPI', amount: 1500 }]), 'UPI');
  assert.equal(
    resolveDominantPaymentMethod([{ method: 'Cash', amount: 500 }, { method: 'UPI', amount: 1000 }]),
    'Split Payment'
  );
  assert.equal(
    resolveDominantPaymentMethod([{ method: 'Card', amount: 0 }, { method: 'UPI', amount: 750 }]),
    'UPI'
  );

  assert.deepEqual(
    resolvePrimaryPaymentMethodByAmount([
      { paymentMethod: 'Cash', amount: 1000 },
      { paymentMethod: 'UPI', amount: 2500 },
      { paymentMethod: 'Cash', amount: 2000 },
    ]),
    { paidAmount: 5500, primaryMethod: 'Cash' }
  );
  assert.deepEqual(resolvePrimaryPaymentMethodByAmount([], 'UPI'), { paidAmount: 0, primaryMethod: 'UPI' });
});

// 5. computeGstReturnSlabSummary vs original ReportsView GSTR-1 logic
test('computeGstReturnSlabSummary matches original ReportsView slab aggregation & exclusions', () => {
  const sampleInvoices = [
    { id: 'INV-1', invoiceNumber: 'INV/1', dateCreated: '2026-12-03', gstRate: 5, roomCharges: 4000, foodCharges: 1000, waterCharges: 100, otherCharges: 600, fineCharges: 200, gst: 340 },
    { id: 'INV-2', invoiceNumber: 'INV/2', dateCreated: '2026-12-03', gstRate: 18, roomCharges: 10000, foodCharges: 0, waterCharges: 0, otherCharges: 0, gst: 1800 },
    { id: 'INV-3', invoiceNumber: 'INV/3', dateCreated: '2026-12-03', gstRate: 12, roomCharges: 5000, foodCharges: 500, waterCharges: 0, otherCharges: 0, gst: 625 },
    // Must all be excluded:
    { id: 'INV-SUP', invoiceNumber: 'INV/4', dateCreated: '2026-12-03', isSuperseded: true, gstRate: 18, roomCharges: 9999, gst: 1800 },
    { id: 'INV-CN', invoiceNumber: 'CN/1', dateCreated: '2026-12-03', gstRate: 5, roomCharges: 4000, gst: 200 },
    { id: 'INV-NOGST', invoiceNumber: 'BOS/1', dateCreated: '2026-12-03', isWithoutGst: true, gstRate: 0, roomCharges: 3000, gst: 0 },
    { id: 'FOLIO-9', invoiceNumber: 'FOLIO/9', dateCreated: '2026-12-03', gstRate: 5, roomCharges: 2000, gst: 100 },
  ];

  const res = computeGstReturnSlabSummary(sampleInvoices, {
    selectedDates: ['2026-12-03'],
    taxMonth: '2026-12',
    dateFilterPreset: 'today',
  });

  assert.equal(res.gstInvoicesThisMonth.length, 3);
  assert.equal(res.lodgingTaxableSum5, 9000);
  assert.equal(res.lodgingCGST5, 400); // 4000*0.025 (100) + 5000*0.06 (300)
  assert.equal(res.lodgingSGST5, 400);
  assert.equal(res.lodgingTaxableSum18, 10000);
  assert.equal(res.lodgingCGST18, 900);
  assert.equal(res.lodgingSGST18, 900);
  assert.equal(res.foodTaxableSum, 1500);
  assert.equal(res.foodCGST, 37.5);
  assert.equal(res.foodSGST, 37.5);
  // Ancillary excludes 200 fine: water(100) + (other(600) - fine(200)) = 500
  assert.equal(res.ancillaryTaxableSum, 500);
  assert.equal(res.ancillaryCGST, 45);
  assert.equal(res.ancillarySGST, 45);
  assert.equal(res.totalGstInvoicesCollected, 2765); // 340 + 1800 + 625
});

// 6. computeOtaCommissionSummary vs original ReportsView OTA summary
test('computeOtaCommissionSummary matches original 15% OTA commission and 0% Walk-in math', () => {
  const bookings = [
    { id: 'B1', bookingSource: 'Walk-in', checkInDate: '2026-12-03', advanceAmount: 2000 },
    { id: 'B2', bookingSource: 'MakeMyTrip', checkInDate: '2026-12-03', advanceAmount: 4000 },
  ];
  const checkins = [
    { id: 'B2', checkInDate: '2026-12-03', payments: [{ dateTime: '2026-12-03T12:00:00Z', amount: 1000 }] },
  ];

  const { otaSummary, maxOtaNetRevenue } = computeOtaCommissionSummary(bookings, checkins, ['2026-12-03']);
  const walkin = otaSummary.find((r) => r.source === 'Walk-in')!;
  const mmt = otaSummary.find((r) => r.source === 'MakeMyTrip')!;
  assert.deepEqual(walkin, { source: 'Walk-in', count: 1, totalRevenue: 2000, commissionPaid: 0, netRevenue: 2000 });
  assert.deepEqual(mmt, { source: 'MakeMyTrip', count: 1, totalRevenue: 5000, commissionPaid: 750, netRevenue: 4250 });
  assert.equal(maxOtaNetRevenue, 4250);
});

// 7. computeFallbackStayBillTotals vs original DailyReportView slab estimator
test('computeFallbackStayBillTotals matches original DailyReportView 5%/12%/18% thresholds', () => {
  const legacyFallback = (b: number, f: number, w: number, e: number, d: number) => {
    const subtotal = b + f + w + e;
    const taxRate = subtotal > 7500 ? 0.18 : subtotal > 3000 ? 0.12 : 0.05;
    const gst = Math.round(subtotal * taxRate);
    return { subtotal, taxRate, gst, discount: d, totalBill: subtotal + gst - d };
  };

  for (const [b, f, w, e, d] of [
    [2000, 500, 100, 0, 100],
    [3000, 0, 0, 0, 0],
    [4000, 500, 0, 200, 250],
    [8000, 1000, 200, 300, 500],
  ]) {
    assert.deepEqual(
      computeFallbackStayBillTotals({ bookingAmount: b, foodCharges: f, waterCharges: w, extraCharges: e, discountAmount: d }),
      legacyFallback(b, f, w, e, d)
    );
  }
});
