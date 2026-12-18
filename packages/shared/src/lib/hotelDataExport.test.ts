import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHotelExportSheets, toIstText } from './hotelDataExport';
import { buildXlsx, crc32, safeSheetName } from './xlsxWriter';

test('IST time text', () => {
  assert.equal(toIstText('2026-12-18T08:46:05.000Z'), '18-12-2026 14:16:05');
  assert.equal(toIstText('2026-12-18'), '2026-12-18');
});

test('export keeps only this hotel, drops secrets and file data, activity log first', () => {
  const sheets = buildHotelExportSheets({
    auditLogs: [
      { id: 'a1', hotelId: 'h1', timestamp: '2026-12-18T05:00:00Z', actorName: 'Harsh', action: 'Check-In', details: 'Room 101' },
      { id: 'a2', hotelId: 'h2', timestamp: '2026-12-18T05:00:00Z', actorName: 'Other', action: 'X' },
    ],
    staff: [{ id: 's1', hotelId: 'h1', name: 'Ram', password: 'x', passwordHash: 'y', salary: 26400 }],
    checkins: [{ id: 'c1', hotelId: 'h1', idProofFileData: 'data:image/png;base64,AAAA', updatedAt: '2026-12-18T05:00:00Z' }],
    hotels: [{ id: 'h1', name: 'Royal Fort', smtpPassword: 'z' }],
  }, 'h1');
  assert.equal(sheets[0].name, 'Activity Log');
  assert.equal(sheets[0].rows.length, 2);
  assert.deepEqual(sheets[0].rows[1].slice(0, 2), ['18-12-2026 10:30:00', 'Harsh']);
  const staff = sheets.find((s) => s.name === 'Staff')!;
  assert.ok(!staff.rows[0].some((h) => /pass/i.test(String(h))));
  const stays = sheets.find((s) => s.name === 'Check-ins & Stays')!;
  assert.ok(stays.rows[1].includes('[file attached]'));
  assert.ok(stays.rows[0].includes('updatedAt (IST)'));
  const prof = sheets.find((s) => s.name === 'Hotel Profile')!;
  assert.ok(!prof.rows[0].some((h) => /pass/i.test(String(h))));
});

test('xlsx is a zip with workbook parts', () => {
  const bytes = buildXlsx([{ name: 'A/B:C', rows: [['x', 1], ['<&>', 2.5]] }]);
  assert.equal(bytes[0], 0x50); assert.equal(bytes[1], 0x4b);
  const text = new TextDecoder().decode(bytes);
  assert.ok(text.includes('xl/workbook.xml') && text.includes('&lt;&amp;&gt;') && text.includes('name="A B C"'));
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const used = new Set<string>();
  assert.equal(safeSheetName('Sheet', used), 'Sheet');
  assert.equal(safeSheetName('sheet', used), 'sheet 2');
});
