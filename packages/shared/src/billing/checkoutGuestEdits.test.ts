import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCheckoutGuestEdits,
  clockToHhmm,
  describeCheckoutGuestEdits,
  hhmmToClockLabel,
  normalizeCheckoutGuestEdits,
} from './checkoutGuestEdits';
import { stayNights } from './folioCollector';

test('clock labels convert both ways', () => {
  assert.equal(hhmmToClockLabel('21:18'), '09:18 PM');
  assert.equal(hhmmToClockLabel('00:05'), '12:05 AM');
  assert.equal(hhmmToClockLabel('12:00'), '12:00 PM');
  assert.equal(hhmmToClockLabel('25:00'), '');
  assert.equal(clockToHhmm('09:18 PM'), '21:18');
  assert.equal(clockToHhmm('8:22 am'), '08:22');
  assert.equal(clockToHhmm('2026-12-26T14:05:00'), '14:05');
  assert.equal(clockToHhmm(''), '');
});

test('normalize keeps only the keys sent and cleans them', () => {
  const { edits, error } = normalizeCheckoutGuestEdits({
    guestName: '  Manish   Kumar ',
    gstNumber: '10aaacb1111c1z2 ',
    address: ' Patna,\n Bihar ',
    checkInTime: '',
  });
  assert.equal(error, undefined);
  assert.deepEqual(edits, { guestName: 'Manish Kumar', gstNumber: '10AAACB1111C1Z2', address: 'Patna, Bihar' });
  assert.deepEqual(normalizeCheckoutGuestEdits(null).edits, {});
  assert.deepEqual(normalizeCheckoutGuestEdits('x').edits, {});
});

test('normalize rejects an empty name, a bad GSTIN and a bad time', () => {
  assert.match(String(normalizeCheckoutGuestEdits({ guestName: '  ' }).error), /name/i);
  assert.match(String(normalizeCheckoutGuestEdits({ gstNumber: '10AAACB111' }).error), /15 characters/);
  assert.match(String(normalizeCheckoutGuestEdits({ checkOutTime: '9pm' }).error), /Check-out time/);
  // Clearing the GSTIN is allowed.
  assert.deepEqual(normalizeCheckoutGuestEdits({ gstNumber: '' }).edits, { gstNumber: '' });
});

test('apply writes the edits onto the stay records the bill reads', () => {
  const checkin: Record<string, any> = { guestName: 'Old', arrivalTime: '11:00 AM', checkInTime: '11:00 AM', companyGstin: 'X' };
  const booking: Record<string, any> = { guestName: 'Old', customerName: 'Old' };
  applyCheckoutGuestEdits(
    { guestName: 'New Name', companyName: 'Acme', gstNumber: '10AAACB1111C1Z2', address: 'Patna', checkInTime: '05:30', checkOutTime: '16:00' },
    checkin,
    booking,
    null
  );
  assert.equal(checkin.guestName, 'New Name');
  assert.equal(booking.customerName, 'New Name');
  assert.equal(checkin.gstNumber, '10AAACB1111C1Z2');
  assert.equal(checkin.companyGstin, '10AAACB1111C1Z2');
  assert.equal(booking.companyName, 'Acme');
  assert.equal(booking.address, 'Patna');
  assert.equal(checkin.arrivalTime, '05:30 AM');
  assert.equal(checkin.checkInTime, '05:30 AM');
  assert.equal(checkin.departureTime, '04:00 PM');
  assert.equal('checkInTime' in booking, false);
});

test('a corrected check-in time before 6 AM counts the previous night, like the rest of billing', () => {
  const rec: Record<string, any> = { checkInDate: '2026-12-21', checkOutDate: '2026-12-22', arrivalTime: '10:00 AM' };
  assert.equal(stayNights(rec.checkInDate, rec.checkOutDate, undefined, rec.arrivalTime), 1);
  applyCheckoutGuestEdits({ checkInTime: '04:30' }, rec);
  assert.equal(stayNights(rec.checkInDate, rec.checkOutDate, undefined, rec.arrivalTime), 2);
});

test('describe lists what changed for the audit log', () => {
  assert.equal(describeCheckoutGuestEdits({}), '');
  assert.equal(
    describeCheckoutGuestEdits({ guestName: 'A', gstNumber: '', address: 'x', checkOutTime: '16:00' }),
    'name "A", GSTIN "", address, check-out time 04:00 PM'
  );
});
