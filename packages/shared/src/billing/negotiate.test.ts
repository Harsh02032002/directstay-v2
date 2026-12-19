import { test } from 'node:test';
import assert from 'node:assert/strict';
import { solveDiscountForTotal } from './negotiate';
import { calculateBill } from './billCalculator';

const totalFor = (d: number) =>
  calculateBill({
    charges: [
      { id: 'r', kind: 'room', description: 'Room', amount: 30000 },
      { id: 'f', kind: 'food', description: 'Food', amount: 909.04 },
    ] as any,
    payments: [],
    discount: d,
    gstEnabled: true,
    settings: { roomGstRate: 12, foodGstRate: 5 } as any,
  }).grandTotal;

test('discount solves to the agreed grand total', () => {
  for (const want of [32000, 30000, 4500, 25555.55, 31999.99]) {
    const d = solveDiscountForTotal(totalFor, want)!;
    assert.ok(d > 0);
    const got = totalFor(d);
    assert.ok(got <= want && want - got <= 0.02, `want ${want} got ${got}`);
  }
});

test('no discount when agreed amount is not lower; null for bad input', () => {
  assert.equal(solveDiscountForTotal(totalFor, 999999), 0);
  assert.equal(solveDiscountForTotal(totalFor, 0), null);
});
