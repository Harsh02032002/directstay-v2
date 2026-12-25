import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SubscriptionInvoice } from '../types/pms';
import { placeOfSupplyOf, renderSubscriptionInvoiceHtml } from './subscriptionInvoiceHtml';

const base: SubscriptionInvoice = {
  id: 'SUB-INV-1',
  invoiceNumber: 'DS-INV-2026-0001',
  hotelId: 'hotel-1',
  hotelName: 'Test <Hotel>',
  ownerName: 'Owner',
  hotelAddress: 'Station Road, Pune, Maharashtra',
  hotelPhone: '9000000000',
  hotelEmail: 'a@example.com',
  hotelGst: '',
  packageName: 'DirectStay PMS',
  subscriptionPlan: 'Yearly',
  roomCapacityLabel: '10',
  includedModules: ['Front Desk & Reservations'],
  validFrom: '2026-12-24',
  validUntil: '2027-12-24',
  baseAmount: 4237.29,
  gstRate: 18,
  gstAmount: 762.71,
  cgstAmount: 381.36,
  sgstAmount: 381.35,
  totalAmount: 5000,
  paymentMethod: 'UPI (PhonePe)',
  transactionReference: '769451898794',
  paymentStatus: 'Paid',
  approvedBy: 'Super Admin',
  createdAt: '2026-12-24',
};

test('place of supply comes from the customer GSTIN, else the state in the address', () => {
  assert.equal(placeOfSupplyOf('27ABCDE1234F1Z5', ''), 'Maharashtra');
  assert.equal(placeOfSupplyOf('', 'Kurseong, West Bengal 734224'), 'West Bengal');
  assert.equal(placeOfSupplyOf('', 'Bhubaneswar, Orissa'), 'Odisha');
  assert.equal(placeOfSupplyOf('', 'Somewhere'), '');
});

test('other state -> IGST with the stored tax amount; amounts printed as stored', () => {
  const html = renderSubscriptionInvoiceHtml(base);
  assert.match(html, /IGST @ 18%<\/td><td class="r">₹762\.71/);
  assert.doesNotMatch(html, /CGST @/);
  assert.match(html, /₹4,237\.29/);
  assert.match(html, /Total paid<\/td><td class="r">₹5,000\.00/);
  assert.match(html, /Rupees Five Thousand Only/);
  assert.match(html, /Place of supply: Maharashtra/);
  assert.match(html, /Test &lt;Hotel&gt;/);
  assert.match(html, /DirectStay PMS/);
});

test('same state as DirectStay (Odisha) -> CGST + SGST; pending payment is marked', () => {
  const html = renderSubscriptionInvoiceHtml({ ...base, hotelGst: '21ABCDE1234F1Z5', paymentStatus: 'Pending' });
  assert.match(html, /CGST @ 9%<\/td><td class="r">₹381\.36/);
  assert.match(html, /SGST @ 9%<\/td><td class="r">₹381\.35/);
  assert.match(html, /PAYMENT PENDING/);
});

test('no GST rows when the invoice has no GST', () => {
  const html = renderSubscriptionInvoiceHtml({ ...base, gstRate: 0, gstAmount: 0, cgstAmount: 0, sgstAmount: 0, baseAmount: 5000 });
  assert.doesNotMatch(html, /GST @/);
});
