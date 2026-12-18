import test from 'node:test';
import assert from 'node:assert/strict';
import { buildXlsx } from './xlsxWriter';
import { parseCsv, readXlsxFirstSheet, rowsToRecords } from './xlsxReader';

test('xlsx written by buildXlsx reads back the same rows', async () => {
  const rows = [['Guest Name *', 'Mobile *', 'Room No *'], ['Ramesh & Sons <x>', '9876543210', '101'], ['', '9000000000', '']];
  const bytes = buildXlsx([{ name: 'Reservations', rows }, { name: 'Instructions', rows: [['x']] }]);
  const back = await readXlsxFirstSheet(bytes);
  assert.deepEqual(back.slice(0, 2), rows.slice(0, 2));
  assert.equal(back[2][1], '9000000000');
});

test('csv parser handles quotes, commas and CRLF', () => {
  const rows = parseCsv('Name,Note\r\n"Sharma, R","said ""hi"""\r\nAmit,\r\n');
  assert.deepEqual(rows, [['Name', 'Note'], ['Sharma, R', 'said "hi"'], ['Amit', '']]);
});

test('rowsToRecords matches headers loosely and skips blank rows', () => {
  const recs = rowsToRecords(
    [['GUEST NAME', 'Mobile Number', 'Unknown'], ['Ravi', '98', 'z'], ['', '', ''], ['Sita', '97', '']],
    [{ key: 'guestName', labels: ['guest name'] }, { key: 'mobile', labels: ['mobile', 'mobile number'] }],
  );
  assert.equal(recs.length, 2);
  assert.equal(recs[0].guestName, 'Ravi');
  assert.equal(recs[0].mobile, '98');
  assert.equal(recs[1].__row, '4');
});
