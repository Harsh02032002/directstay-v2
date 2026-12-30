import { test } from 'node:test';
import assert from 'node:assert/strict';
import { channelManagerAddonPricing, hotelHasChannelManager, sanitizeChannelManagerDetails } from './channelManagerAddon';

test('Channel Manager add-on is ₹12,000 with GST inside', () => {
  const p = channelManagerAddonPricing();
  assert.equal(p.totalAmount, 12000);
  assert.equal(p.baseAmount, 10169.49);
  assert.equal(p.gstAmount, 1830.51);
  assert.equal(Math.round((p.cgstAmount + p.sgstAmount) * 100) / 100, 1830.51);
});

test('who has Channel Manager', () => {
  const pk = [{ id: 'pkg-standard', modules: { ota: false } }, { id: 'pkg-professional', modules: { ota: true } }];
  assert.equal(hotelHasChannelManager({ packageId: 'pkg-standard' }, pk), false);
  assert.equal(hotelHasChannelManager({ packageId: 'pkg-professional' }, pk), true);
  assert.equal(hotelHasChannelManager({ packageId: 'pkg-standard', channelManagerEnabled: true }, pk), true);
  assert.equal(hotelHasChannelManager({ packageId: 'pkg-standard', aiosellConfig: { enabled: true } }, pk), true);
  assert.equal(hotelHasChannelManager(null, pk), false);
  // no saved packages: built-in plans decide
  assert.equal(hotelHasChannelManager({ packageId: 'pkg-professional' }, []), true);
  assert.equal(hotelHasChannelManager({ packageId: 'pkg-standard' }, []), false);
});

test('details form needs maps link, property type, room descriptions and cancellation policy', () => {
  assert.match(sanitizeChannelManagerDetails({}).error || '', /Google Maps/);
  const ok = sanitizeChannelManagerDetails({
    googleMapsLink: 'https://maps.app.goo.gl/x',
    propertyType: 'Hotel',
    rooms: [{ category: 'Deluxe', description: 'Queen bed, AC', maxGuests: 99 }],
    mealPlans: [{ code: 'cp', extraCharge: 300 }],
    cancellationPolicy: 'Free till 48h',
    listedOtas: [{ name: 'Agoda', propertyId: '123' }],
    wantedOtas: ['Airbnb'],
  });
  assert.equal(ok.error, undefined);
  assert.equal(ok.details!.rooms[0].maxGuests, 10);
  assert.equal(ok.details!.mealPlans[0].code, 'CP');
  assert.match(sanitizeChannelManagerDetails({ googleMapsLink: 'x', propertyType: 'Hotel', rooms: [{ category: 'D', description: '' }], cancellationPolicy: 'x' }).error || '', /description/);
});
