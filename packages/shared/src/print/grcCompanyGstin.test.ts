import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_BILL_SETTINGS } from '../billing/billCalculator';
import { toGrcPrintData } from '../billing/stayBilling';
import { renderGrcHtml } from './printTemplates';

const hotel = { name: 'The Test Bell', gstNumber: '10AAAAA0000A1Z5', address: 'Station Road' };
const booking = {
  id: 'B1',
  guestName: 'Test Guest',
  mobile: '9000000000',
  roomNumber: '105',
  checkInDate: '2026-12-30',
  checkOutDate: '2026-12-31',
  bookingSource: 'Corporate',
  companyName: 'Acme & Co',
};

test('GRC prints the Company GSTIN of a corporate booking', () => {
  const d = toGrcPrintData({ hotel, regNo: 'GRC-1', booking: { ...booking, gstNumber: '10aaacb1111c1z2' }, settings: { ...DEFAULT_BILL_SETTINGS } });
  assert.equal(d.companyGstin, '10AAACB1111C1Z2');
  const html = renderGrcHtml(d);
  assert.ok(html.includes('Acme &amp; Co'));
  assert.match(html, /Company GSTIN<\/td><td[^>]*>: 10AAACB1111C1Z2<\/td>/);
});

test('GRC without a GSTIN prints no empty Company GSTIN row', () => {
  const d = toGrcPrintData({ hotel, regNo: 'GRC-2', booking, settings: { ...DEFAULT_BILL_SETTINGS } });
  assert.equal(d.companyGstin, undefined);
  assert.doesNotMatch(renderGrcHtml(d), /Company GSTIN/);
});
