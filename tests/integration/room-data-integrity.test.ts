import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCategory } from '../../apps/web/src/shared/lib/roomCategory';
import { mapAppRoomToAsset, mapAssetToAppRoom } from '../../apps/web/src/app/integrated-hub/mappers/roomAndDocMappers';
import type { Room } from '@directstay/shared/types/pms';

test('normalizeCategory preserves distinct user room categories and casing while fixing typos', () => {
  assert.equal(normalizeCategory('Super Deluxe'), 'Super Deluxe');
  assert.equal(normalizeCategory('Executive Suite'), 'Executive Suite');
  assert.equal(normalizeCategory('Family Suite'), 'Family Suite');
  assert.equal(normalizeCategory('Standard Room'), 'Standard Room');
  assert.equal(normalizeCategory('AC Deluxe'), 'AC Deluxe');
  assert.equal(normalizeCategory('VIP Suite'), 'VIP Suite');
  assert.equal(normalizeCategory('  Super   Deluxe  '), 'Super Deluxe');
  assert.equal(normalizeCategory('delux'), 'Deluxe');
  assert.equal(normalizeCategory('super dilux'), 'Super Deluxe');
  assert.equal(normalizeCategory('familyroom'), 'Family Room');
  assert.equal(normalizeCategory('queen balcony'), 'Queen Balcony');
  assert.equal(normalizeCategory(''), 'Standard');
});

test('mapAppRoomToAsset -> mapAssetToAppRoom round-trip never corrupts category, bedType, extraBed, or extraPersonCharge', () => {
  const originalRoom: Room = {
    id: 'hotel-1-205',
    hotelId: 'hotel-1',
    number: '205',
    category: 'Super Deluxe',
    type: 'Super Deluxe',
    rate: 3800,
    status: 'Available',
    cleaningStatus: 'Clean',
    floor: '2nd Floor',
    bedType: 'Twin Beds',
    baseOccupancy: 2,
    maxOccupancy: 4,
    extraPersonCharge: 0,
    allowExtraBed: false,
    amenities: [],
    images: [],
    weekendRate: 4200,
    seasonalRate: 4800,
  };

  const asset = mapAppRoomToAsset(originalRoom, []);
  assert.equal(asset.category, 'Super Deluxe', 'mapAppRoomToAsset must not collapse Super Deluxe into Deluxe');
  assert.equal(asset.bedType, 'Twin Beds');
  assert.equal(asset.extraPersonCharge, 0, 'explicit 0 extraPersonCharge must not turn into 500');
  assert.equal(asset.allowExtraBed, false, 'allowExtraBed=false must not be dropped');
  assert.deepEqual(asset.amenities, []);

  // Simulate hub booking/checkout/housekeeping status change synced back to DB
  const updatedAsset = { ...asset, status: 'Dirty' as const, cleaningStatus: 'Dirty' as const };
  const roundTripped = mapAssetToAppRoom(updatedAsset, 'hotel-1', originalRoom);

  assert.equal(roundTripped.category, 'Super Deluxe');
  assert.equal(roundTripped.type, 'Super Deluxe');
  assert.equal(roundTripped.bedType, 'Twin Beds');
  assert.equal(roundTripped.extraPersonCharge, 0);
  assert.equal(roundTripped.allowExtraBed, false);
  assert.equal(roundTripped.weekendRate, 4200);
  assert.equal(roundTripped.seasonalRate, 4800);
  assert.equal(roundTripped.status, 'Dirty');
  assert.equal(roundTripped.cleaningStatus, 'Dirty');
});

test('mapAppRoomToAsset defaults missing bedType to King Size Bed (matching Room Management dropdown)', () => {
  const legacyRoom: Room = {
    id: 'hotel-1-101',
    hotelId: 'hotel-1',
    number: '101',
    category: 'Executive Suite',
    rate: 5500,
    status: 'Available',
  };
  const asset = mapAppRoomToAsset(legacyRoom, []);
  assert.equal(asset.category, 'Executive Suite');
  assert.equal(asset.bedType, 'King Size Bed');
});
