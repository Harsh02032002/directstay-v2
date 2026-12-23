import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildStayBill } from './stayBilling';
import { folioDayIso } from './folioCollector';

const settings = { roomGstRate: 5, foodGstRate: 5 } as any;
const checkin = {
  id: 'BKG-L1',
  bookingId: 'BKG-L1',
  hotelId: 'h1',
  guestName: 'Laundry Guest',
  roomNumber: '202',
  roomRate: 1000,
  checkInDate: '2026-12-21',
  checkOutDate: '2026-12-23',
  nights: 2,
  status: 'Active',
};
const laundry = (id: string, date: string, extra: Record<string, unknown> = {}) => ({
  id,
  orderNumber: `LND-${id.slice(-4)}`,
  hotelId: 'h1',
  orderType: 'Guest Laundry',
  roomNumber: '202',
  totalAmount: 150,
  paymentStatus: 'Billed to Room',
  date,
  ...extra,
});
const laundryTotal = (input: Record<string, any>) =>
  buildStayBill({ checkin, booking: null, posOrders: [], waterBottles: [], rooms: [], settings, ...input } as any).bill.legacy
    .laundryCharges;

test('folioDayIso reads ISO and DD/MM/YYYY dates', () => {
  assert.equal(folioDayIso('2026-12-23T10:00:00'), '2026-12-23');
  assert.equal(folioDayIso('23/12/2026, 11:18:31 am'), '2026-12-23');
  assert.equal(folioDayIso('7/1/2027'), '2027-01-07');
  assert.equal(folioDayIso(''), '');
});

test('a laundry order saved with a DD/MM/YYYY date is on the bill', () => {
  assert.equal(laundryTotal({ laundryOrders: [laundry('LND-1798004911077', '23/12/2026, 11:18:31 am')] }), 150);
});

test('a laundry order and its booking-services copy are billed once (old ids a millisecond apart)', () => {
  const booking = {
    id: 'BKG-L1',
    roomNumbers: ['202'],
    otherServices: [
      { id: 'SRV-LND-1798005057477', serviceType: 'LAUNDRY', roomNumber: '202', amount: 150, description: 'Guest Laundry (Shirt)', dateTime: '23/12/2026' },
    ],
  };
  const checkinWithCopy = { ...checkin, extraCharges: [{ id: 'SRV-LND-1798005057477', amount: 150, description: 'Guest Laundry (Shirt)' }] };
  const total = buildStayBill({
    checkin: checkinWithCopy,
    booking,
    laundryOrders: [laundry('LND-1798005057476', '23/12/2026, 11:20:57 am'), laundry('LND-1798004911077', '23/12/2026, 11:18:31 am')],
    posOrders: [],
    waterBottles: [],
    rooms: [],
    settings,
  } as any).bill.legacy.laundryCharges;
  assert.equal(total, 300, 'two orders, the copy of the first is not billed again');
});

test('a booking-services copy linked by sourceId is billed once', () => {
  const booking = {
    id: 'BKG-L1',
    roomNumbers: ['202'],
    otherServices: [{ id: 'SRV-LND-1', sourceId: 'LND-1', serviceType: 'LAUNDRY', roomNumber: '202', amount: 150, description: 'Guest Laundry' }],
  };
  assert.equal(laundryTotal({ booking, laundryOrders: [laundry('LND-1', '2026-12-22', { bookingId: 'BKG-L1' })] }), 150);
});

test('a laundry order outside the stay dates is not billed', () => {
  assert.equal(laundryTotal({ laundryOrders: [laundry('LND-1798004911077', '25/12/2026, 10:00:00 am')] }), 0);
});
