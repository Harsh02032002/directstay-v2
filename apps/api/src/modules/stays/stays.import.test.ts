import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeImportDate } from './stays.import.service';

test('import dates: Indian formats, ISO and Excel serial numbers', () => {
  assert.equal(normalizeImportDate('24-12-2026'), '2026-12-24');
  assert.equal(normalizeImportDate('24/12/2026'), '2026-12-24');
  assert.equal(normalizeImportDate('4.1.2027'), '2027-01-04');
  assert.equal(normalizeImportDate('2026-12-24'), '2026-12-24');
  assert.equal(normalizeImportDate('46380'), '2026-12-24');
  assert.equal(normalizeImportDate(46380), '2026-12-24');
  assert.equal(normalizeImportDate('31-02-2026'), '');
  assert.equal(normalizeImportDate('tomorrow'), '');
  assert.equal(normalizeImportDate(''), '');
});
