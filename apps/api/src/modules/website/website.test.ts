import test from 'node:test';
import assert from 'node:assert/strict';
import { busyRoomNumbers, freeRoomsOfCategory, validateStayDates, nightsBetween } from './website.availability';
import { builderAllowed, liveStatus, subscriptionActive, validateBookingInput, customDomainsEnabled } from './website.service';

const H = 'hotel-a';
const baseState = () => ({
  rooms: [
    { hotelId: H, number: '101', category: 'Deluxe', rate: 2000 },
    { hotelId: H, number: '102', category: 'Deluxe', rate: 1800 },
    { hotelId: H, number: '201', category: 'Suite', rate: 4000 },
    { hotelId: H, number: '202', category: 'Suite', rate: 4000, status: 'Maintenance' },
    { hotelId: 'hotel-b', number: '101', category: 'Deluxe', rate: 999 },
  ],
  bookings: [] as any[],
  checkins: [] as any[],
  roomBlocks: [] as any[],
});

test('busy rooms: overlapping booking, in-house guest, block and maintenance', () => {
  const s = baseState();
  s.bookings.push({ hotelId: H, roomNumber: '101', checkInDate: '2027-01-10', checkOutDate: '2027-01-12', status: 'Confirmed' });
  s.bookings.push({ hotelId: H, roomNumber: '102', checkInDate: '2027-01-12', checkOutDate: '2027-01-13', status: 'Cancelled' });
  s.bookings.push({ hotelId: 'hotel-b', roomNumber: '201', checkInDate: '2027-01-10', checkOutDate: '2027-01-12' });
  const busy = busyRoomNumbers(s, H, '2027-01-11', '2027-01-12', '2027-01-01');
  assert.deepEqual([...busy].sort(), ['101', '202']);
  // Check-out day is free for a new arrival.
  assert.equal(busyRoomNumbers(s, H, '2027-01-12', '2027-01-13', '2027-01-01').has('101'), false);
  // An in-house guest past check-out still holds the room today.
  s.checkins.push({ hotelId: H, roomNumber: '201', checkInDate: '2026-12-10', checkOutDate: '2026-12-15', status: 'Checked In' });
  assert.equal(busyRoomNumbers(s, H, '2026-12-18', '2026-12-19', '2026-12-18').has('201'), true);
  s.roomBlocks.push({ hotelId: H, roomNumber: '102', startDate: '2027-02-01', endDate: '2027-02-01' });
  assert.equal(busyRoomNumbers(s, H, '2027-02-01', '2027-02-02', '2027-01-01').has('102'), true);
});

test('free rooms: same category only, cheapest first, other hotels ignored', () => {
  const s = baseState();
  const free = freeRoomsOfCategory(s, H, 'deluxe', '2027-01-11', '2027-01-12', '2027-01-01');
  assert.deepEqual(free.map((r) => r.number), ['102', '101']);
  assert.deepEqual(freeRoomsOfCategory(s, H, 'Suite', '2027-01-11', '2027-01-12', '2027-01-01').map((r) => r.number), ['201']);
});

test('stay dates validation', () => {
  assert.equal(validateStayDates('2027-01-10', '2027-01-12', '2027-01-01'), null);
  assert.match(String(validateStayDates('2026-12-01', '2026-12-02', '2027-01-01')), /past/);
  assert.match(String(validateStayDates('2027-01-10', '2027-01-10', '2027-01-01')), /after/);
  assert.match(String(validateStayDates('2027-01-01', '2027-03-01', '2027-01-01')), /30 nights/);
  assert.equal(nightsBetween('2027-01-10', '2027-01-12'), 2);
});

test('booking input validation', () => {
  const ok = validateBookingInput({ guestName: 'Ravi', mobile: '+91 98765 43210', category: 'Deluxe', adults: 2, checkIn: '2027-01-10', checkOut: '2027-01-11' });
  assert.equal(ok.error, undefined);
  assert.equal(ok.input?.mobile, '9876543210');
  assert.ok(validateBookingInput({ guestName: 'R', mobile: '9876543210', category: 'X' }).error);
  assert.ok(validateBookingInput({ guestName: 'Ravi', mobile: '1234567890', category: 'X' }).error);
  assert.ok(validateBookingInput({ guestName: 'Ravi', mobile: '9876543210', category: 'X', email: 'bad@' }).error);
  assert.ok(validateBookingInput({ guestName: 'Ravi', mobile: '9876543210' }).error);
});

test('live status: publish, suspend, package and subscription', () => {
  const state = { packages: [{ id: 'basic', modules: { website: false } }, { id: 'pro', modules: { website: true } }] };
  const site: any = { published: { pages: [] }, status: 'active' };
  const hotel: any = { id: H, packageId: 'pro', subscriptionEndDate: '2099-01-01' };
  assert.deepEqual(liveStatus(site, state, hotel), { live: true, reason: '' });
  assert.equal(liveStatus({ ...site, published: null }, state, hotel).reason, 'not_published');
  assert.equal(liveStatus({ ...site, status: 'suspended' }, state, hotel).reason, 'suspended');
  assert.equal(liveStatus(site, state, { ...hotel, packageId: 'basic' }).reason, 'package');
  // SuperAdmin switch overrides the package.
  assert.equal(builderAllowed({ ...site, builderEnabled: true }, state, { ...hotel, packageId: 'basic' }), true);
  assert.equal(builderAllowed({ ...site, builderEnabled: false }, state, hotel), false);
  assert.equal(subscriptionActive({ ...hotel, subscriptionEndDate: '2020-01-01' }, '2026-12-18'), false);
  assert.equal(liveStatus(site, state, { ...hotel, subscriptionStatus: 'Expired' }).reason, 'subscription');
});

test('custom domains stay off until the server is set up', () => {
  const prev = process.env.WEBSITE_CUSTOM_DOMAINS;
  delete process.env.WEBSITE_CUSTOM_DOMAINS;
  assert.equal(customDomainsEnabled(), false);
  process.env.WEBSITE_CUSTOM_DOMAINS = '1';
  assert.equal(customDomainsEnabled(), true);
  if (prev === undefined) delete process.env.WEBSITE_CUSTOM_DOMAINS;
  else process.env.WEBSITE_CUSTOM_DOMAINS = prev;
});
