import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateBill, DEFAULT_BILL_SETTINGS } from '../billing/billCalculator';
import { renderInvoiceHtml } from './printTemplates';

const bill = calculateBill({
  charges: [
    { id: 'r', kind: 'room', description: 'Room Charges @ 1,600.00', amount: 3200, date: '2 Nights', roomNumber: '203', nights: 2, rate: 1600 },
    ...Array.from({ length: 12 }, (_, i) => ({ id: `f${i}`, kind: 'food' as const, description: `Food Bill — Order #POS-${1000 + i}`, amount: 100, date: '21-Dec-2026', roomNumber: '203', gstExempt: true })),
  ],
  payments: [],
  gstEnabled: true,
  settings: { ...DEFAULT_BILL_SETTINGS, roomGstRate: 0 },
});

const html = renderInvoiceHtml({
  hotel: { name: 'Hotel Test', address: 'Main Road', gstNumber: '22AAAAA0000A1Z5' },
  invoiceNumber: '26-27/0001',
  invoiceDate: '22-Dec-2026',
  guestName: 'Test Guest',
  roomLabel: '203',
  bill,
});

test('hotel invoice keeps the heading in the page header and the signature box in the page footer', () => {
  const head = html.slice(html.indexOf('<thead><tr><td>'), html.indexOf('</td></tr></thead>'));
  assert.match(head, /HOTEL TEST/);
  assert.match(head, /Invoice No/);
  const foot = html.slice(html.indexOf('<tfoot><tr><td>'), html.indexOf('</td></tr></tfoot>'));
  assert.match(foot, /Guest Signature/);
  assert.match(foot, /Authorised Signatory/);
  assert.equal(html.split('Authorised Signatory').length - 1, 1, 'signature box is rendered once; the page script copies it per sheet');
  const body = html.slice(html.indexOf('<tbody><tr><td>'), html.indexOf('</td></tr></tbody>\n</table>'));
  assert.match(body, /Invoice Amount In Words/);
});

test('hotel invoice ships the page-splitting script intact', () => {
  assert.match(html, /<script>[\s\S]*mm-sheet[\s\S]*beforeprint[\s\S]*<\/script>/);
  assert.doesNotMatch(html, /\$\{/, 'no unresolved template placeholders');
});
