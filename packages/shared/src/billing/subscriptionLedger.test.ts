import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Hotel, SubscriptionInvoice, SubscriptionPaymentRecord } from '../types/pms';
import { buildSubscriptionLedger, ledgerTimestamp, recordApprovedSubscriptionPayment } from './subscriptionLedger';

const inv = (over: Partial<SubscriptionInvoice> = {}): SubscriptionInvoice => ({
  id: 'SUB-INV-1',
  invoiceNumber: 'DS-INV-2026-0001',
  hotelId: 'h1',
  hotelName: 'Hotel One',
  packageName: 'Monthly Pro Package',
  subscriptionPlan: 'Monthly',
  roomCapacityLabel: '1-10 Rooms',
  includedModules: [],
  validFrom: '2026-12-16',
  validUntil: '2027-01-15',
  baseAmount: 1899,
  gstRate: 18,
  gstAmount: 342,
  cgstAmount: 171,
  sgstAmount: 171,
  totalAmount: 2241,
  paymentMethod: 'UPI',
  transactionReference: 'UTR111111',
  paymentStatus: 'Paid',
  approvedBy: 'Super Admin',
  createdAt: '2026-12-16',
  ...over,
} as SubscriptionInvoice);

const pay = (over: Partial<SubscriptionPaymentRecord> = {}): SubscriptionPaymentRecord => ({
  id: 'SUB-PAY-1',
  hotelId: 'h1',
  hotelName: 'Hotel One',
  packageName: 'Full PMS',
  plan: 'Yearly',
  baseAmount: 5999,
  gstRate: 18,
  gstAmount: 1080,
  cgstAmount: 540,
  sgstAmount: 540,
  totalAmount: 7079,
  paymentMethod: 'UPI QR / Direct UPI',
  utrNumber: 'UTR222222',
  status: 'Pending',
  createdAt: '2026-12-26 06:56',
  ...over,
});

const hotel = (over: Partial<Hotel>): Hotel => ({ id: 'h1', name: 'Hotel One', ...over } as Hotel);

test('an invoice made by the Renew form without a payment entry shows as an approved payment', () => {
  const rows = buildSubscriptionLedger([hotel({ subscriptionInvoices: [inv()] })]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].source, 'invoice');
  assert.equal(rows[0].status, 'Approved');
  assert.equal(rows[0].totalAmount, 2241);
  assert.equal(rows[0].utrNumber, 'UTR111111');
  assert.equal(rows[0].invoiceNumber, 'DS-INV-2026-0001');
  assert.equal(rows[0].invoice?.id, 'SUB-INV-1');
});

test('an invoice linked to a payment is not shown twice', () => {
  const rows = buildSubscriptionLedger([
    hotel({
      subscriptionInvoices: [inv()],
      subscriptionPayments: [pay({ status: 'Approved', invoiceId: 'SUB-INV-1', utrNumber: 'UTR111111' })],
    }),
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].source, 'payment');
  assert.equal(rows[0].invoice?.invoiceNumber, 'DS-INV-2026-0001');
});

test('a pending request without a payment entry shows as pending; one with a payment entry does not', () => {
  const request = {
    id: 'RNW-1',
    hotelId: 'h1',
    hotelName: 'Hotel One',
    requestedPackageName: 'Monthly Pro Package',
    requestedPlan: 'Monthly' as const,
    requestedAmount: 1899,
    totalAmount: 2241,
    paymentMethod: 'UPI',
    transactionReference: 'UTR333333',
    status: 'Pending' as const,
    requestedAt: '2026-12-18T11:45:08.493Z',
  };
  const alone = buildSubscriptionLedger([hotel({ renewalRequest: request })]);
  assert.equal(alone.length, 1);
  assert.equal(alone[0].source, 'request');
  assert.equal(alone[0].status, 'Pending');
  assert.equal(alone[0].totalAmount, 2241);
  assert.equal(alone[0].gstAmount, 342);
  assert.equal(alone[0].createdAt, '2026-12-18 11:45');

  const withPayment = buildSubscriptionLedger([
    hotel({ renewalRequest: request, subscriptionPayments: [pay({ utrNumber: 'UTR333333' })] }),
  ]);
  assert.equal(withPayment.length, 1);
  assert.equal(withPayment[0].source, 'payment');

  const approved = buildSubscriptionLedger([hotel({ renewalRequest: { ...request, status: 'Approved' } })]);
  assert.equal(approved.length, 0);
});

test('rows of all hotels are sorted newest first', () => {
  const rows = buildSubscriptionLedger([
    hotel({ subscriptionInvoices: [inv({ createdAt: '2026-12-10' })] }),
    hotel({ id: 'h2', name: 'Hotel Two', subscriptionPayments: [pay({ id: 'P2', hotelId: 'h2', hotelName: 'Hotel Two', createdAt: '2026-12-20 10:00' })] }),
  ]);
  assert.deepEqual(rows.map((r) => r.hotelName), ['Hotel Two', 'Hotel One']);
  assert.equal(ledgerTimestamp('2026-12-18T11:45:08.493Z'), '2026-12-18 11:45');
});

test('approving with the Renew form marks the pending payment with the same UTR, or adds an approved entry', () => {
  const invoice = inv({ id: 'SUB-INV-9', invoiceNumber: 'DS-INV-2026-0009', transactionReference: 'utr222222' });
  const matched = recordApprovedSubscriptionPayment([pay()], invoice, { paymentId: 'NEW', at: '2026-12-26 08:00', by: 'Super Admin' });
  assert.equal(matched.length, 1);
  assert.equal(matched[0].id, 'SUB-PAY-1');
  assert.equal(matched[0].status, 'Approved');
  assert.equal(matched[0].invoiceId, 'SUB-INV-9');
  assert.equal(matched[0].totalAmount, 2241);
  assert.equal(matched[0].verifiedBy, 'Super Admin');

  const added = recordApprovedSubscriptionPayment([pay()], inv({ transactionReference: 'CASH-1' }), {
    paymentId: 'NEW',
    at: '2026-12-26 08:00',
    by: 'Super Admin',
  });
  assert.equal(added.length, 2);
  assert.equal(added[0].id, 'NEW');
  assert.equal(added[0].status, 'Approved');
  assert.equal(added[0].utrNumber, 'CASH-1');
  assert.equal(added[1].status, 'Pending');

  const rows = buildSubscriptionLedger([hotel({ subscriptionInvoices: [inv({ transactionReference: 'CASH-1' })], subscriptionPayments: added })]);
  assert.equal(rows.length, 2, 'the new invoice is linked to its payment entry, not listed twice');
});
