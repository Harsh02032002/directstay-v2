import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateBill, DEFAULT_BILL_SETTINGS } from '../billing/billCalculator';
import { renderInvoiceHtml } from './printTemplates';
import { hotelToPrintHotel } from '../billing/stayBilling';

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

test('separate food invoice uses the restaurant name, logo and FSSAI from POS settings; the stay invoice does not', () => {
  const foodBill = calculateBill({
    charges: [
      { id: 'f1', kind: 'food', description: 'Food Bill — Order #POS-2001', amount: 450, date: '23-Dec-2026', roomNumber: '203' },
    ],
    payments: [],
    gstEnabled: true,
    settings: { ...DEFAULT_BILL_SETTINGS },
  });
  const hotel = {
    name: 'Hotel Test',
    logoUrl: 'data:image/png;base64,HOTEL',
    restaurantName: 'Spice Garden',
    restaurantLogoUrl: 'data:image/png;base64,RESTO',
    fssaiNumber: '12345678901234',
  };
  const food = renderInvoiceHtml({
    hotel,
    invoiceNumber: '26-27/0002-F',
    invoiceDate: '23-Dec-2026',
    guestName: 'Test Guest',
    roomLabel: '203',
    bill: foodBill,
  });
  const foodHead = food.slice(food.indexOf('<thead><tr><td>'), food.indexOf('</td></tr></thead>'));
  assert.match(foodHead, /RESTAURANT &amp; FOOD|RESTAURANT & FOOD/);
  assert.match(foodHead, /SPICE GARDEN/);
  assert.match(foodHead, /base64,RESTO/);
  assert.match(foodHead, /FSSAI Lic\. No\. :- 12345678901234/);
  assert.match(food, /For Spice Garden/);

  const stay = renderInvoiceHtml({ ...{ invoiceNumber: '26-27/0003', invoiceDate: '23-Dec-2026', guestName: 'G', roomLabel: '203' }, hotel, bill });
  const stayHead = stay.slice(stay.indexOf('<thead><tr><td>'), stay.indexOf('</td></tr></thead>'));
  assert.match(stayHead, /HOTEL TEST/);
  assert.match(stayHead, /base64,HOTEL/);
  assert.doesNotMatch(stay, /SPICE GARDEN|Spice Garden|FSSAI/);
});

test('separate food invoice without restaurant settings keeps the hotel name and logo', () => {
  const foodBill = calculateBill({
    charges: [{ id: 'f1', kind: 'food', description: 'Food Bill — Order #POS-2001', amount: 450, date: '23-Dec-2026', roomNumber: '203' }],
    payments: [],
    gstEnabled: true,
    settings: { ...DEFAULT_BILL_SETTINGS },
  });
  const food = renderInvoiceHtml({
    hotel: { name: 'Hotel Test', logoUrl: 'data:image/png;base64,HOTEL', restaurantName: '', restaurantLogoUrl: '', fssaiNumber: '' },
    invoiceNumber: '26-27/0002-F',
    invoiceDate: '23-Dec-2026',
    guestName: 'Test Guest',
    roomLabel: '203',
    bill: foodBill,
  });
  const head = food.slice(food.indexOf('<thead><tr><td>'), food.indexOf('</td></tr></thead>'));
  assert.match(head, /HOTEL TEST/);
  assert.match(head, /base64,HOTEL/);
  assert.doesNotMatch(food, /FSSAI/);
});

test('hotel settings map POS restaurant name, logo and FSSAI into the print hotel', () => {
  const h = hotelToPrintHotel({ name: 'Hotel Test', posRestaurantName: ' Spice Garden ', posLogoUrl: 'L', posFssaiNumber: '12345678901234' });
  assert.equal(h.restaurantName, 'Spice Garden');
  assert.equal(h.restaurantLogoUrl, 'L');
  assert.equal(h.fssaiNumber, '12345678901234');
  const plain = hotelToPrintHotel({ name: 'Hotel Test' });
  assert.equal(plain.restaurantName, '');
  assert.equal(plain.fssaiNumber, '');
});

const gstRoomBill = calculateBill({
  charges: [{ id: 'r', kind: 'room', description: 'Room Charges @ 2,000.00', amount: 2000, date: '1 Night', roomNumber: '101', nights: 1, rate: 2000 }],
  payments: [],
  gstEnabled: true,
  settings: { ...DEFAULT_BILL_SETTINGS },
});

const splitHotel = {
  name: 'The Talko Bell',
  address: 'SH 74, Near Block Office, Vaishali',
  phoneNumber: '7061519310, 7004336870',
  emailAddress: 'thetalkobell@gmail.com',
  website: 'www.thetalkobell.com',
  gstNumber: '10AAOFT4429L1ZY',
  logoUrl: 'data:image/png;base64,LOGO',
  posFssaiNumber: '10422110000134',
  invoiceHeaderLayout: 'split',
  invoiceTagline: 'Comfort & Cuisine',
  invoiceStateCode: '10, Bihar',
  roomSacCode: '996311',
  foodSacCode: '00441067',
};

test('split header (hotel opt-in): room bill shows logo/name left and GSTIN, State Code, Room SAC right, no FSSAI', () => {
  const room = renderInvoiceHtml({
    hotel: hotelToPrintHotel(splitHotel),
    invoiceNumber: '26-27/0010',
    invoiceDate: '24-Dec-2026',
    guestName: 'Test Guest',
    roomLabel: '101',
    bill: gstRoomBill,
  });
  const head = room.slice(room.indexOf('<thead><tr><td>'), room.indexOf('</td></tr></thead>'));
  assert.match(head, /mm-split-room/);
  assert.match(head, /THE TALKO BELL/);
  assert.match(head, /Comfort &amp; Cuisine/);
  assert.match(head, /GSTIN :- 10AAOFT4429L1ZY/);
  assert.match(head, /State Code :- 10, Bihar/);
  assert.match(head, /Room SAC Code :- 996311/);
  assert.match(head, /Website :- www\.thetalkobell\.com/);
  assert.doesNotMatch(head, /FSSAI/);
  assert.doesNotMatch(head, /GST No\.:-/, 'GSTIN is not repeated in the title bar');
});

test('split header: food bill shows GSTIN top, centre name, State Code / SAC / FSSAI', () => {
  const foodBill = calculateBill({
    charges: [{ id: 'f1', kind: 'food', description: 'Food Bill — Order #POS-3001', amount: 500, date: '24-Dec-2026', roomNumber: '101' }],
    payments: [],
    gstEnabled: true,
    settings: { ...DEFAULT_BILL_SETTINGS },
  });
  const food = renderInvoiceHtml({
    hotel: hotelToPrintHotel(splitHotel),
    invoiceNumber: '26-27/0011-F',
    invoiceDate: '24-Dec-2026',
    guestName: 'Test Guest',
    roomLabel: '101',
    bill: foodBill,
  });
  const head = food.slice(food.indexOf('<thead><tr><td>'), food.indexOf('</td></tr></thead>'));
  assert.match(head, /mm-split-food/);
  assert.match(head, /mm-split-gst-top">GSTIN :- 10AAOFT4429L1ZY/);
  assert.match(head, /SAC Code :- 00441067/);
  assert.match(head, /FSSAI Lic\. No\. :- 10422110000134/);
  assert.doesNotMatch(head, /Room SAC/);
});

test('hotels without the split option keep the standard header', () => {
  const std = renderInvoiceHtml({
    hotel: hotelToPrintHotel({ ...splitHotel, invoiceHeaderLayout: undefined }),
    invoiceNumber: '26-27/0012',
    invoiceDate: '24-Dec-2026',
    guestName: 'Test Guest',
    roomLabel: '101',
    bill: gstRoomBill,
  });
  const head = std.slice(std.indexOf('<thead><tr><td>'), std.indexOf('</td></tr></thead>'));
  assert.match(head, /class="mm-header"/);
  assert.doesNotMatch(head, /mm-split/);
  assert.doesNotMatch(head, /Room SAC|State Code/);
  assert.match(head, /GST No\.:- 10AAOFT4429L1ZY/);
});
