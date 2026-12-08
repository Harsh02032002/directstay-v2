/** Multi-property accounts: request, list and switch rules (see ./propertyGroup.ts). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPropertyRequestHotel,
  listGroupHotels,
  propertyAccessDenial,
  propertySwitchDenial,
  validatePropertyRequest,
} from './propertyGroup';

const hotels = [
  { id: 'h1', name: 'Harsh Hotel', status: 'Approved', username: 'harsh', subscriptionPlan: 'Yearly' },
  { id: 'h2', name: 'Harsh Resort', status: 'Approved', parentHotelId: 'h1' },
  { id: 'h3', name: 'Harsh Inn', status: 'Pending', parentHotelId: 'h1' },
  { id: 'x1', name: 'Other Hotel', status: 'Approved' },
];
const staff = [{ id: 's1', hotelId: 'h1', username: 'reception1', name: 'Ravi', role: 'Admin' }];
const admin = { authenticated: true, role: 'Admin', hotelId: 'h1', username: 'harsh' };

test('the group is the main hotel plus its requested properties, never another account', () => {
  assert.deepEqual(listGroupHotels(hotels, 'h1').map((h) => h.id), ['h1', 'h2', 'h3']);
  assert.deepEqual(listGroupHotels(hotels, 'h2').map((h) => h.id), ['h1', 'h2', 'h3']);
  assert.deepEqual(listGroupHotels(hotels, 'x1').map((h) => h.id), ['x1']);
});

test('only an approved property of the same account can be opened', () => {
  assert.equal(propertySwitchDenial(admin, hotels, staff, 'h2'), '');
  assert.match(propertySwitchDenial(admin, hotels, staff, 'h3'), /approval/);
  assert.match(propertySwitchDenial(admin, hotels, staff, 'x1'), /not part/);
  assert.equal(propertySwitchDenial({ ...admin, hotelId: 'h2' }, hotels, staff, 'h1'), '');
});

test('staff logins and non-admin roles cannot request or switch properties', () => {
  assert.match(propertyAccessDenial({ ...admin, username: 'reception1' }, hotels, staff), /Staff/);
  assert.match(propertyAccessDenial({ ...admin, username: 'Ravi' }, hotels, staff), /Staff/);
  assert.match(propertyAccessDenial({ ...admin, role: 'Reception' }, hotels, staff), /admin or owner/);
  assert.match(propertyAccessDenial({ ...admin, authenticated: false }, hotels, staff), /sign in/);
  assert.equal(propertyAccessDenial({ ...admin, role: 'Owner' }, hotels, staff), '');
});

test('a request becomes a Pending hotel linked to the main hotel, without credentials', () => {
  assert.match(validatePropertyRequest({ name: '', phone: '1', address: 'a' }), /name/);
  assert.equal(validatePropertyRequest({ name: 'New', phone: '98', address: 'Chandigarh' }), '');
  const h = buildPropertyRequestHotel(hotels[1], hotels[0], { name: ' New Stay ', phone: '98', address: 'Mohali', gstNumber: '03abc' }, 'harsh');
  assert.equal(h.status, 'Pending');
  assert.equal(h.parentHotelId, 'h1');
  assert.equal(h.parentHotelName, 'Harsh Hotel');
  assert.equal(h.name, 'New Stay');
  assert.equal(h.gstNumber, '03ABC');
  assert.equal((h as any).username, undefined);
  assert.equal((h as any).password, undefined);
});
