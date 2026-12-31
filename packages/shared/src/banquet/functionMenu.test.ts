import { test } from 'node:test';
import assert from 'node:assert/strict';
import { banquetBill, findHallClash, normalizeHall } from './banquet';
import { hallBookingBill } from './hallInvoice';
import {
  DEFAULT_FUNCTION_MENU,
  buildSelectedMenu,
  chargeablePlates,
  finalizeFunctionGuestCount,
  functionModuleEnabled,
  hotelFunctionMenu,
  hotelFunctionTerms,
  normalizeFunctionPackage,
  packageLimitIssues,
  renderFunctionProspectusHtml,
  renderKitchenSheetHtml,
  selectedMenuText,
  suggestedAdvance,
} from './functionMenu';

test('module is ON only when SuperAdmin set functionMenuEnabled', () => {
  assert.equal(functionModuleEnabled({}), false);
  assert.equal(functionModuleEnabled({ functionMenuEnabled: 'true' }), false);
  assert.equal(functionModuleEnabled({ functionMenuEnabled: true }), true);
});

test('hotel gets the starter menu until it saves its own (an empty saved menu stays empty)', () => {
  const m = hotelFunctionMenu({});
  assert.equal(m.length, DEFAULT_FUNCTION_MENU.length);
  assert.ok(m.find((c) => c.name === 'Dessert')!.items.some((i) => i.name === 'Hot Gulab Jamun'));
  assert.deepEqual(hotelFunctionMenu({ functionMenu: [] }), []);
  const own = hotelFunctionMenu({ functionMenu: [{ name: 'Starters', items: [{ name: 'Tikka' }, { name: '' }] }] });
  assert.equal(own.length, 1);
  assert.equal(own[0].items.length, 1);
});

test('picked items keep menu order with notes; text form is one line per category', () => {
  const menu = hotelFunctionMenu({});
  const snacks = menu.find((c) => c.name === 'Snacks')!;
  const dessert = menu.find((c) => c.name === 'Dessert')!;
  const gj = dessert.items.find((i) => i.name === 'Hot Gulab Jamun')!;
  const sel = buildSelectedMenu(menu, { [snacks.items[3].id]: true, [snacks.items[0].id]: true, [gj.id]: true }, { [gj.id]: '2 pc' });
  assert.deepEqual(sel.map((c) => c.categoryName), ['Snacks', 'Dessert']);
  assert.deepEqual(sel[0].items.map((i) => i.name), ['Golgappa', 'Veg Noodles']);
  assert.equal(selectedMenuText(sel), 'Snacks: Golgappa, Veg Noodles\nDessert: Hot Gulab Jamun (2 pc)');
});

test('package limits and veg package with non-veg items give warnings; complimentary is free', () => {
  const menu = hotelFunctionMenu({});
  const snacks = menu.find((c) => c.name === 'Snacks')!;
  const comp = menu.find((c) => c.complimentary)!;
  const chicken = menu.find((c) => c.diet === 'nonveg')!;
  const pkg = normalizeFunctionPackage({ name: 'Silver Veg', menuType: 'Veg', ratePerPlate: 500, limits: { [snacks.id]: 2, [comp.id]: 1 } });
  const picked: Record<string, boolean> = {};
  snacks.items.slice(0, 3).forEach((i) => (picked[i.id] = true));
  comp.items.forEach((i) => (picked[i.id] = true));
  picked[chicken.items[0].id] = true;
  const issues = packageLimitIssues(pkg, menu, buildSelectedMenu(menu, picked));
  assert.equal(issues.length, 2);
  assert.match(issues[0], /Snacks: 3 picked, package allows 2/);
  assert.match(issues[1], /Veg package/);
});

test('minimum guarantee: plates never fewer than the guarantee', () => {
  assert.equal(chargeablePlates(100, 5, 120), 120);
  assert.equal(chargeablePlates(150, 5, 120), 145);
  const b = banquetBill({ hallRent: 0, guests: 90, focPax: 0, plateRate: 500, discount: 0, gstRate: 5, minGuaranteePax: 120 });
  assert.equal(b.chargeablePax, 120);
  assert.equal(b.foodAmount, 60000);
  assert.equal(b.total, 63000);
  // Without a guarantee the old behaviour is unchanged.
  assert.equal(banquetBill({ hallRent: 0, guests: 90, focPax: 0, plateRate: 500, discount: 0, gstRate: 5 }).chargeablePax, 90);
  assert.equal(suggestedAdvance(63000, 50), 31500);
});

test('final guest count re-bills with the same engine as the invoice; payments stay', () => {
  const booking = {
    id: 'F1', hallId: 'H1', hallName: 'New Hall', slot: 'full', eventDate: '2027-01-29', pax: 120, focPax: 0, minGuaranteePax: 120,
    ratePerPax: 500, hallRent: 0, discount: 0, gstRate: 5, chargeablePax: 120, foodAmount: 60000, totalAmount: 63000,
    payments: [{ id: 'p1', amount: 30000, method: 'UPI', date: '2026-12-21' }],
  };
  const fewer = finalizeFunctionGuestCount(booking, 100, '2027-01-29T20:00:00Z', 'Admin');
  assert.equal(fewer.pax, 100);
  assert.equal(fewer.chargeablePax, 120);
  assert.equal(fewer.totalAmount, 63000);
  assert.equal(fewer.balanceAmount, 33000);
  const more = finalizeFunctionGuestCount(booking, 140, '2027-01-29T20:00:00Z', 'Admin');
  assert.equal(more.chargeablePax, 140);
  assert.equal(more.foodAmount, 70000);
  assert.equal(more.totalAmount, 73500);
  assert.equal(more.balanceAmount, 43500);
  assert.equal(hallBookingBill(more).grandTotal, 73500);
  assert.match(hallBookingBill(more).chargeLines.find((l: any) => /Banquet Food/.test(l.description))!.description, /140 ×/);
});

test('an extra hall used by a function blocks that hall at that time only', () => {
  const existing = [
    { id: 'F1', hallId: 'H1', hallName: 'New Hall', eventDate: '2027-01-29', slot: 'hourly', startTime: '16:00', endTime: '19:00', status: 'Confirmed',
      extraHalls: [{ hallId: 'H2', hallName: 'Old Hall', purpose: 'Dinner', startTime: '19:00', endTime: '22:00', rent: 0 }] },
  ];
  assert.ok(findHallClash(existing, { hallId: 'H2', date: '2027-01-29', slot: 'hourly', start: '20:00', end: '23:00' }));
  assert.equal(findHallClash(existing, { hallId: 'H2', date: '2027-01-29', slot: 'hourly', start: '10:00', end: '18:00' }), undefined);
  assert.ok(findHallClash(existing, { hallId: 'H2', date: '2027-01-29', slot: 'full', start: '', end: '' }));
  assert.equal(findHallClash(existing, { hallId: 'H2', date: '2027-01-30', slot: 'full', start: '', end: '' }), undefined);
  assert.ok(normalizeHall({ name: 'x' }));
});

test('prospectus and kitchen sheet show the details, picked menu and terms (escaped)', () => {
  const menu = hotelFunctionMenu({});
  const dessert = menu.find((c) => c.name === 'Dessert')!;
  const sel = buildSelectedMenu(menu, { [dessert.items[0].id]: true }, { [dessert.items[0].id]: '2 pc' });
  const booking = {
    bookingNumber: 'FAB-1001', guestOrGroupName: 'Mr. <Sachin>', mobile: '9999999999', bookingDate: '2026-12-21', eventDate: '2027-01-29',
    eventType: 'Engagement', mealType: 'Dinner', menuType: 'Veg', pax: 120, minGuaranteePax: 120, ratePerPax: 500, gstRate: 5,
    hallName: 'New Hall', mainHallPurpose: 'Engagement', slot: 'hourly', startTime: '16:00', endTime: '19:00',
    extraHalls: [{ hallId: 'H2', hallName: 'Old Hall', purpose: 'Dinner', startTime: '19:00', endTime: '21:00' }],
    selectedMenu: sel, eventRemarks: '02 Room, Stage', hallRent: 0, foodAmount: 60000, gstAmount: 3000, totalAmount: 63000, advanceAmount: 30000, balanceAmount: 33000,
  };
  const hotel = { name: 'Test Hotel', functionAdvancePercent: 40 };
  const html = renderFunctionProspectusHtml({ hotel, booking });
  assert.match(html, /FUNCTION PROSPECTUS/);
  assert.match(html, /Mr\. &lt;Sachin&gt;/);
  assert.match(html, /29\/01\/2027/);
  assert.match(html, /Engagement – New Hall \(04:00 PM to 07:00 PM\)/);
  assert.match(html, /Dinner – Old Hall \(07:00 PM to 09:00 PM\)/);
  assert.match(html, /Hot Gulab Jamun – 2 pc/);
  assert.match(html, /40% of the total estimated bill/);
  assert.match(html, /Guest Signature/);
  assert.equal(hotelFunctionTerms({ functionTerms: ['Own rule'] })[0], 'Own rule');
  const k = renderKitchenSheetHtml({ hotel, booking });
  assert.match(k, /KITCHEN SHEET/);
  assert.match(k, />120</);
  assert.doesNotMatch(k, /₹/);
});
