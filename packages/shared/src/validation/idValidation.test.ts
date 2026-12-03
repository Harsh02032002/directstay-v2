import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateIdProofNumber, normalizeIdType, sanitizeIdNumberInput } from './idValidation';
import { mobileKey, isValidIndianMobile } from './mobile';

test('Aadhaar must be exactly 12 digits', () => {
  assert.equal(validateIdProofNumber('Aadhaar', '482977319012').valid, true);
  assert.equal(validateIdProofNumber('Aadhaar', '48297731901').valid, false);
  assert.equal(validateIdProofNumber('Aadhaar', '4829773190AB').valid, false);
});

test('PAN format ABCDE1234F', () => {
  assert.equal(validateIdProofNumber('PAN', 'ABCDE1234F').valid, true);
  assert.equal(validateIdProofNumber('PAN', 'ABCD1234F').valid, false);
});

test('id type normalisation', () => {
  assert.equal(normalizeIdType('Aadhaar Card'), 'aadhaar');
  assert.equal(normalizeIdType('PAN'), 'pan');
  assert.equal(normalizeIdType('Driving License'), 'driving_license');
});

test('Aadhaar input sanitiser strips letters and caps at 12 digits', () => {
  assert.equal(sanitizeIdNumberInput('Aadhaar', '4829-7731 9012-99x'), '482977319012');
});

test('mobile key and validation', () => {
  assert.equal(mobileKey('+91 98765-43210'), '9876543210');
  assert.equal(isValidIndianMobile('+91 98765 43210'), true);
  assert.equal(isValidIndianMobile('12345'), false);
});
