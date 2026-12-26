import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateBill, DEFAULT_BILL_SETTINGS, formatMoney } from '../billing/billCalculator';
import { hotelToPrintHotel } from '../billing/stayBilling';
import { renderInvoiceHtml } from './printTemplates';
import type { InvoicePrintData } from './printTypes';
import { hotelInitials } from './designs/luxuryDesigns';
import { INVOICE_DESIGN_OPTIONS, renderInvoiceDoc, resolveInvoiceDesign } from './invoiceDesigns';
import { checkOutTimeLabel, mealPlanCode, occupancyLabel, printDataToDoc, slashDate } from './designs/designDoc';

const S = { ...DEFAULT_BILL_SETTINGS };
const roomBill = calculateBill({
  charges: [
    { id: 'r', kind: 'room', description: 'Room Charges @ 2,700.00', amount: 2700, date: '27-Nov-2026', roomNumber: '105', nights: 1, rate: 2700 },
    { id: 'x', kind: 'fine', description: 'Damage Fine', amount: 200, date: '28-Nov-2026', roomNumber: '105', gstExempt: true },
  ],
  payments: [{ id: 'p', amount: 1000, method: 'UPI', date: '2026-11-28', reference: 'UTR9' }],
  gstEnabled: true,
  settings: S,
});
const foodBill = calculateBill({
  charges: [
    { id: 'a', kind: 'food', description: 'Fixed Hot Lunch (16 × 428.57)', amount: 6857.12, date: '29-Nov-2026', roomNumber: '', quantity: 16, rate: 428.57, itemName: 'Fixed Hot Lunch' },
  ],
  payments: [{ id: 'p', amount: 7000, method: 'Cash', date: '2026-11-29' }],
  discount: 190,
  gstEnabled: true,
  settings: S,
});
const noGstBill = calculateBill({
  charges: [{ id: 'r', kind: 'room', description: 'Room Charges @ 1,500.00', amount: 1500, date: '1 Night', roomNumber: '201', nights: 1, rate: 1500 }],
  payments: [],
  gstEnabled: false,
  settings: S,
});

const hotelSettings = {
  name: 'The Test Bell',
  address: 'Station Road\nSampletown',
  phoneNumber: '7000000000',
  gstNumber: '10AAAAA0000A1Z5',
  invoiceTagline: 'Comfort & Cuisine',
  invoiceStateCode: '10',
  roomSacCode: '996311',
  foodSacCode: '996331',
  posFssaiNumber: '12345678901234',
  invoiceJurisdiction: 'Sampletown',
  checkOutTime: '12:00 PM',
};

const base = (design: string, extra: Partial<InvoicePrintData> = {}): InvoicePrintData => ({
  hotel: hotelToPrintHotel({ ...hotelSettings, invoiceDesign: design } as any),
  invoiceNumber: '26-27/0059',
  invoiceDate: '28-Nov-2026',
  guestName: 'Mr. <script>alert(1)</script> Sinha',
  guestMobile: '9000000000',
  companyName: 'Acme & Co',
  companyGstin: '10AAACB1111C1Z2',
  roomLabel: '105',
  roomNumber: '105',
  checkIn: '27-Nov-2026 09:18 PM',
  checkOut: '28-Nov-2026 09:21 AM',
  nights: 1,
  pax: 1,
  mealPlan: 'EP',
  occupancy: 'Single',
  roomCount: 1,
  bill: roomBill,
  ...extra,
});

test('classic stays the default design and unknown values fall back to it', () => {
  assert.equal(resolveInvoiceDesign(undefined), 'classic');
  assert.equal(resolveInvoiceDesign(''), 'classic');
  assert.equal(resolveInvoiceDesign('fancy'), 'classic');
  assert.equal(resolveInvoiceDesign('LEDGER'), 'ledger');
  assert.equal(resolveInvoiceDesign('Royal'), 'royal');
  assert.equal(resolveInvoiceDesign('executive'), 'executive');
  assert.deepEqual(
    INVOICE_DESIGN_OPTIONS.map((o) => o.id),
    ['classic', 'ledger', 'modern', 'gst', 'royal', 'minimal', 'executive', 'heritage', 'noir', 'emerald', 'monogram', 'signature']
  );
  assert.equal(resolveInvoiceDesign('Noir'), 'noir');
  // A hotel without a design prints the classic ledger bill (Charges / Receipts columns)
  const classic = renderInvoiceHtml(base(''));
  assert.match(classic, /Receipts/);
  assert.doesNotMatch(classic, /PLEASE RETURN YOUR KEY/);
});

for (const design of ['ledger', 'modern', 'gst', 'royal', 'minimal', 'executive', 'heritage', 'noir', 'emerald', 'monogram', 'signature'] as const) {
  test(`${design}: room bill shows the stored totals, escapes guest text and keeps the page structure`, () => {
    const html = renderInvoiceHtml(base(design));
    assert.match(html, /<table class="mm-page">/);
    assert.match(html, /<table class="mm-ledger-table">/);
    assert.match(html, /<thead><tr><td>/);
    assert.match(html, /<tfoot><tr><td>/);
    assert.ok(html.includes(formatMoney(roomBill.grandTotal)), 'grand total printed');
    assert.ok(html.includes(formatMoney(roomBill.cgst)), 'CGST printed');
    assert.ok(html.includes(formatMoney(roomBill.balance)), 'balance printed');
    assert.ok(html.includes('10AAAAA0000A1Z5'), 'hotel GSTIN printed');
    assert.ok(html.includes('Sampletown'), 'jurisdiction printed');
    assert.ok(!html.includes('<script>alert(1)</script>'), 'guest name escaped');
    assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(html.includes('Acme &amp; Co'));
    assert.ok(!/undefined|NaN|\$\{/.test(html.replace(/<script>[\s\S]*?<\/script>/g, '')), 'no template leftovers');
  });

  test(`${design}: food bill lists qty and rate, discount and net amount`, () => {
    const html = renderInvoiceHtml(base(design, { bill: foodBill, invoiceNumber: '26-27/0073-F', invoiceScope: 'food_only' }));
    assert.ok(html.includes('Fixed Hot Lunch'));
    assert.ok(html.includes('428.57'));
    assert.ok(html.includes('6,857.12'));
    assert.ok(html.includes('190.00'));
    assert.ok(html.includes(formatMoney(foodBill.grandTotal)));
    assert.ok(html.includes('12345678901234'), 'FSSAI printed on the food bill');
  });

  test(`${design}: bill of supply has no CGST lines`, () => {
    const html = renderInvoiceHtml(base(design, { bill: noGstBill }));
    assert.doesNotMatch(html, /CGST @/);
    assert.ok(html.includes('1,500.00'));
  });

  test(`${design}: credit note prints negative amounts and the original invoice`, () => {
    const html = renderInvoiceHtml(
      base(design, { isCreditNote: true, invoiceNumber: 'CN/26-27/0059', originalInvoiceNumber: '26-27/0059', reversedPayments: [{ date: '2026-11-28', method: 'UPI', amount: 1000 }] } as any)
    );
    assert.match(html, /CREDIT NOTE/);
    assert.ok(html.includes(`-${formatMoney(roomBill.grandTotal)}`));
  });
}

test('ledger design prints the hotel-register fields', () => {
  const html = renderInvoiceHtml(base('ledger'));
  for (const s of ['TARIFF 105', 'PLEASE RETURN YOUR KEY ON DEPARTURE', 'CHECK OUT TIME: 12 NOON', 'Subject to Sampletown Jurisdiction', "Guest's Signature", "Cashier's Signature", 'Room SAC Code :- 996311', 'No of Rooms', '>EP<', '>Single<']) {
    assert.ok(html.includes(s), s);
  }
  // UPI was used, so its box is ticked and Cash is not
  assert.match(html, /UPI \/ Online<span class="lg-box">&#10003;<\/span>/);
  assert.match(html, /Cash<span class="lg-box"><\/span>/);
});

for (const design of ['modern', 'executive', 'signature'] as const) {
  test(`${design} design only accepts a hex colour`, () => {
    const doc = printDataToDoc(base(design));
    doc.hotel.accentColor = 'red;}</style><script>x()</script>';
    const html = renderInvoiceDoc(doc, design);
    assert.ok(!html.includes('x()'));
    assert.ok(html.includes('#1e3a8a'));
    doc.hotel.accentColor = '#7f1d1d';
    assert.ok(renderInvoiceDoc(doc, design).includes('#7f1d1d'));
  });
}

test('every template draws a different page', () => {
  const pages = new Set(INVOICE_DESIGN_OPTIONS.map((o) => renderInvoiceHtml(base(o.id))));
  assert.equal(pages.size, INVOICE_DESIGN_OPTIONS.length);
  assert.equal(INVOICE_DESIGN_OPTIONS.length, 12);
  assert.equal(INVOICE_DESIGN_OPTIONS.filter((o) => o.premium).length, 8);
});

test('monogram and crest designs show the hotel initials when there is no logo, the logo when there is one', () => {
  assert.equal(hotelInitials('Hotel Raj Residency'), 'RR');
  assert.equal(hotelInitials('Talko Bell'), 'TB');
  assert.equal(hotelInitials('The Grand'), 'G');
  assert.equal(hotelInitials(''), 'H');
  const doc = printDataToDoc(base('monogram'));
  doc.hotel.logoUrl = '';
  doc.hotel.name = 'Hotel Raj Residency';
  assert.match(renderInvoiceDoc(doc, 'monogram'), /<span>RR<\/span>/);
  assert.match(renderInvoiceDoc(doc, 'heritage'), /<span>RR<\/span>/);
  doc.hotel.logoUrl = 'data:image/png;base64,AAAA';
  const withLogo = renderInvoiceDoc(doc, 'noir');
  assert.ok(withLogo.includes('src="data:image/png;base64,AAAA"'));
  assert.doesNotMatch(withLogo, /<span>RR<\/span>/);
});

test('design helpers', () => {
  assert.equal(slashDate('27-Nov-2026 09:18 PM'), '27/11/2026 9:18PM');
  assert.equal(slashDate('2026-11-29'), '29/11/2026');
  assert.equal(slashDate('2026-12-26T14:54:42.944Z'), '26/12/2026 8:24pm');
  assert.equal(slashDate('2026-12-26T20:05:00+05:30'), '26/12/2026 8:05pm');
  assert.equal(mealPlanCode('Only Rooms'), 'EP');
  assert.equal(mealPlanCode('CP (With Breakfast)'), 'CP');
  assert.equal(occupancyLabel('', 2), 'Double');
  assert.equal(occupancyLabel('Single', 2), 'Single');
  assert.equal(checkOutTimeLabel('12:00 PM'), '12 NOON');
  assert.equal(checkOutTimeLabel('11:00 AM'), '11:00 AM');
});

test('designs never change the bill numbers: totals in the design document equal the bill', () => {
  const doc = printDataToDoc(base('ledger'));
  assert.equal(doc.grandTotal, roomBill.grandTotal);
  assert.equal(doc.totalTax, roomBill.totalTax);
  assert.equal(doc.receipts, roomBill.receipts);
  assert.equal(doc.balance, roomBill.balance);
  assert.equal(doc.nonTaxable, 200);
});
