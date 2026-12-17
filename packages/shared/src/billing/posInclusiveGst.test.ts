import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computePosBill, computeSettledPosOrderTotals } from './posBilling';

const base = {
  discountEnabled: false,
  discountType: 'fixed' as const,
  discountValue: 0,
  settlementEnabled: false,
  settlementFinal: '' as const,
};

test('menu prices including GST: guest pays the menu price, GST carved out', () => {
  const b = computePosBill({ ...base, lines: [{ unitPrice: 105, qty: 2 }], gstPct: 5, pricesIncludeGst: true });
  assert.equal(b.payable, 210);
  assert.equal(b.taxable, 200);
  assert.equal(b.tax, 10);
  assert.equal(b.cgst + b.sgst, 10);
  assert.equal(b.subtotal, 200);
});

test('inclusive pricing with a flat discount', () => {
  const b = computePosBill({
    ...base,
    lines: [{ unitPrice: 210, qty: 1 }],
    discountEnabled: true,
    discountValue: 21,
    gstPct: 5,
    pricesIncludeGst: true,
  });
  assert.equal(b.payable, 189);
  assert.equal(b.taxable, 180);
  assert.equal(b.tax, 9);
});

test('exclusive pricing unchanged (GST extra)', () => {
  const b = computePosBill({ ...base, lines: [{ unitPrice: 100, qty: 1 }], gstPct: 5 });
  assert.equal(b.payable, 105);
  assert.equal(b.tax, 5);
  const off = computePosBill({ ...base, lines: [{ unitPrice: 100, qty: 1 }], gstPct: 5, pricesIncludeGst: false });
  assert.equal(off.payable, 105);
});

test('inclusive with 0% GST behaves like normal', () => {
  const b = computePosBill({ ...base, lines: [{ unitPrice: 100, qty: 1 }], gstPct: 0, pricesIncludeGst: true });
  assert.equal(b.payable, 100);
  assert.equal(b.tax, 0);
});

test('settled totals of an inclusive order do not add GST twice', () => {
  const t = computeSettledPosOrderTotals(
    { pricesIncludeGst: true, subtotal: 200, taxAmount: 10, grandTotal: 210, items: [{ total: 210, taxRate: 5 }] } as any,
    0,
    5
  );
  assert.equal(t.grandTotal, 210);
});
