import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateBill, DEFAULT_BILL_SETTINGS, formatMoney } from '../billing/billCalculator';
import { hotelToPrintHotel } from '../billing/stayBilling';
import { renderInvoiceHtml } from './printTemplates';
import type { InvoicePrintData } from './printTypes';
import { hotelInitials } from './designs/luxuryDesigns';
import { ACCENT_DESIGNS, COLOUR_DESIGNS, INVOICE_DESIGN_OPTIONS, renderInvoiceDoc, resolveInvoiceDesign } from './invoiceDesigns';
import { inkHex, isLightHex, mixHex, recolourMonoCss, resolveDesignColour, tintHex } from './designColors';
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
    // The hotel-register (ledger) food bill prints the Net Amount in whole rupees with a Round Off line.
    assert.ok(html.includes(formatMoney(design === 'ledger' ? Math.round(foodBill.grandTotal) : foodBill.grandTotal)));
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

test('design colour: saved per design, Modern / Executive / Signature fall back to the old accent colour, Classic never', () => {
  assert.equal(resolveDesignColour({ invoiceDesign: 'royal' }), '');
  assert.equal(resolveDesignColour({ invoiceDesign: 'royal', invoiceAccentColor: '#7f1d1d' }), '', 'old accent colour does not recolour Royal');
  assert.equal(resolveDesignColour({ invoiceDesign: 'royal', invoiceDesignColors: { royal: '#065f46' } }), '#065f46');
  assert.equal(resolveDesignColour({ invoiceDesign: 'noir', invoiceDesignColors: { royal: '#065f46' } }), '', 'colour belongs to one design');
  assert.equal(resolveDesignColour({ invoiceDesign: 'modern', invoiceAccentColor: '#7f1d1d' }), '#7f1d1d');
  assert.equal(resolveDesignColour({ invoiceDesign: 'modern', invoiceAccentColor: '#7f1d1d', invoiceDesignColors: { modern: '#0f766e' } }), '#0f766e');
  assert.equal(resolveDesignColour({ invoiceDesign: 'classic', invoiceDesignColors: { classic: '#0f766e' } }), '');
  assert.equal(resolveDesignColour({ invoiceDesign: 'royal', invoiceDesignColors: { royal: 'red;}</style>' } }), '', 'only a hex colour');
  assert.equal(hotelToPrintHotel({ ...hotelSettings, invoiceDesign: 'heritage', invoiceDesignColors: { heritage: '#0369a1' } }).accentColor, '#0369a1');
  assert.equal(hotelToPrintHotel({ ...hotelSettings, invoiceDesign: 'heritage', invoiceAccentColor: '#0369a1' }).accentColor, undefined);
});

for (const design of COLOUR_DESIGNS) {
  test(`${design}: a picked colour is printed, a bad value is ignored`, () => {
    const doc = printDataToDoc(base(design));
    doc.hotel.accentColor = '';
    const original = renderInvoiceDoc(doc, design);
    doc.hotel.accentColor = '#0369a1';
    const coloured = renderInvoiceDoc(doc, design);
    assert.ok(coloured.includes(inkHex('#0369a1')), 'colour used');
    assert.notEqual(coloured, original);
    assert.ok(coloured.includes(formatMoney(roomBill.grandTotal)), 'amounts unchanged');
    doc.hotel.accentColor = 'red;}</style><script>x()</script>';
    const bad = renderInvoiceDoc(doc, design);
    assert.ok(!bad.includes('x()'));
    if (!ACCENT_DESIGNS.includes(design)) assert.equal(bad, original, 'bad colour = original colours');
  });
}

test('colour helpers', () => {
  assert.equal(mixHex('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(tintHex('#1e3a8a', 0), '#1e3a8a');
  assert.equal(isLightHex('#ffffff'), true);
  assert.equal(isLightHex('#1e3a8a'), false);
  assert.equal(inkHex('#1e3a8a'), '#1e3a8a');
  assert.notEqual(inkHex('#fde68a'), '#fde68a', 'light colours are darkened for text');
  const css = '.a { border: 1px solid #000; } .b { background: #d9d9d9; color: #0000ff; }';
  assert.equal(recolourMonoCss(css, ''), css);
  const out = recolourMonoCss(css, '#7f1d1d');
  assert.ok(out.includes('solid #7f1d1d'));
  assert.ok(out.includes('#0000ff'), 'longer hex values are left alone');
  assert.ok(!out.includes('#d9d9d9'));
});

test('ledger food bill: Net Amount rounded to the nearest rupee, Round Off line, words without paise', () => {
  const html = renderInvoiceHtml(base('ledger', { bill: foodBill, invoiceNumber: '26-27/0073-F', invoiceScope: 'food_only' }));
  assert.equal(foodBill.grandTotal, 7000.48);
  assert.match(html, /<td class="k">Round Off<\/td><td class="v">-0\.48<\/td>/);
  assert.match(html, /<td class="k">Net Amount<\/td><td class="v">7,000\.00<\/td>/);
  assert.ok(html.includes('Rupees Seven Thousand Only.'));
  assert.doesNotMatch(html, /Paise/);
  assert.doesNotMatch(html, /Balance Due/, 'paid 7,000 against a rounded 7,000: nothing due');
  // 50 paise and above goes up
  const up = calculateBill({
    charges: [{ id: 'u', kind: 'food', description: 'Thali', amount: 953, date: '29-Nov-2026', roomNumber: '', quantity: 1, rate: 953, itemName: 'Thali' }],
    payments: [],
    gstEnabled: true,
    settings: S,
  });
  const upHtml = renderInvoiceHtml(base('ledger', { bill: up, invoiceNumber: '26-27/0074-F', invoiceScope: 'food_only' }));
  const rounded = Math.round(up.grandTotal);
  assert.ok(up.grandTotal - Math.floor(up.grandTotal) >= 0.5, `fixture ${up.grandTotal} has 50+ paise`);
  assert.match(upHtml, /<td class="k">Round Off<\/td><td class="v">\+0\.\d\d<\/td>/);
  assert.ok(upHtml.includes(`<td class="k">Net Amount</td><td class="v">${formatMoney(rounded)}</td>`));
});

test('ledger room bill prints Place of Supply only once (State Code in the header)', () => {
  const html = renderInvoiceHtml(base('ledger'));
  assert.doesNotMatch(html, /Place of Supply/);
  assert.ok(html.includes('State Code :- 10'));
});
