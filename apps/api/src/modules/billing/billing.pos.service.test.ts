import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeAuthoritativePosBill } from './billing.pos.service';

const state = (posPricesIncludeGst?: boolean) => ({
  hotels: [{ id: 'h1', name: 'Test Hotel', isGstEnabled: true, foodGstRate: 5, posPricesIncludeGst }],
  posItems: [{ id: 'm1', hotelId: 'h1', name: 'Paneer Tikka', price: 210 }],
});

test('POS "menu prices include GST": bill total equals menu price, GST inside', () => {
  const r = computeAuthoritativePosBill({
    stateData: state(true),
    hotelId: 'h1',
    payload: { items: [{ itemId: 'm1', quantity: 2 }] },
  });
  assert.equal(r.pricesIncludeGst, true);
  assert.equal(r.bill.grandTotal, 420);
  assert.equal(r.bill.totalTax, 20);
  assert.equal(r.bill.subtotal, 400);
  assert.equal(r.lineDetails[0].unitPrice, 210);
});

test('POS inclusive pricing with a flat order discount (entered on inclusive amounts)', () => {
  const r = computeAuthoritativePosBill({
    stateData: state(true),
    hotelId: 'h1',
    payload: { items: [{ itemId: 'm1', quantity: 1 }], discountType: 'flat', orderDiscountValue: 21 },
  });
  assert.equal(r.bill.grandTotal, 189);
  assert.equal(r.bill.totalTax, 9);
});

test('POS default (GST extra) unchanged', () => {
  const r = computeAuthoritativePosBill({
    stateData: state(false),
    hotelId: 'h1',
    payload: { items: [{ itemId: 'm1', quantity: 1 }] },
  });
  assert.equal(r.pricesIncludeGst, false);
  assert.equal(r.bill.grandTotal, 220.5);
});

test('order flag overrides hotel setting (existing orders keep their mode)', () => {
  const r = computeAuthoritativePosBill({
    stateData: state(true),
    hotelId: 'h1',
    payload: { items: [{ itemId: 'm1', quantity: 1 }], pricesIncludeGst: false },
  });
  assert.equal(r.bill.grandTotal, 220.5);
});

test('inclusive pricing ignored on a without-GST bill', () => {
  const r = computeAuthoritativePosBill({
    stateData: state(true),
    hotelId: 'h1',
    payload: { items: [{ itemId: 'm1', quantity: 1 }], applyGst: false },
  });
  assert.equal(r.pricesIncludeGst, false);
  assert.equal(r.bill.grandTotal, 210);
});

test('inclusive rounding never shows up as a paisa discount', () => {
  const st = { hotels: [{ id: 'h1', isGstEnabled: true, foodGstRate: 5, posPricesIncludeGst: true }], posItems: [{ id: 'm', hotelId: 'h1', name: 'Paneer', price: 250 }] };
  const r = computeAuthoritativePosBill({ stateData: st, hotelId: 'h1', payload: { items: [{ itemId: 'm', quantity: 1 }, { itemId: 'm', quantity: 1 }] } });
  assert.equal(r.bill.grandTotal, 500);
  assert.equal(r.bill.discount, 0);
  assert.equal(r.bill.totalTax, 23.81);
  assert.equal(r.bill.subtotal, 476.19);
});
