import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { mergeIdFields, parseIdOcrText, parseIdQrText, toIsoDate } from './idProofParse';

// All people, numbers and addresses below are made up.
function secureQr(fields: string[]): string {
  const parts: Buffer[] = [];
  for (const f of fields) parts.push(Buffer.from(f, 'latin1'), Buffer.from([255]));
  parts.push(Buffer.alloc(32, 9));
  let n = 0n;
  for (const b of gzipSync(Buffer.concat(parts))) n = (n << 8n) | BigInt(b);
  return n.toString();
}

test('Aadhaar secure QR (V2) gives name, DOB, gender, address and last 4 digits', () => {
  const qr = secureQr(['V2', '3', '432120261221120000000', 'RAMESH KUMAR', '15-08-1990', 'M', 'S/O Suresh', 'Raipur', 'Near Temple', 'H No 12', 'Civil Lines', '492001', 'Civil Lines', 'Chhattisgarh', 'Station Road', 'Raipur', 'Raipur']);
  const f = parseIdQrText(qr)!;
  assert.equal(f.guestName, 'Ramesh Kumar');
  assert.equal(f.dob, '1990-08-15');
  assert.equal(f.gender, 'Male');
  assert.equal(f.idNumberLast4, '4321');
  assert.equal(f.idNumber, undefined);
  assert.equal(f.pincode, '492001');
  assert.equal(f.state, 'Chhattisgarh');
  assert.match(f.address!, /H No 12.*Station Road.*492001/);
});

test('old Aadhaar XML QR gives the full number', () => {
  const f = parseIdQrText('<?xml version="1.0"?><PrintLetterBarcodeData uid="523456789012" name="Sunita Devi" gender="F" yob="1985" co="W/O Rajesh" vtc="Bhatapara" dist="Balodabazar" state="Chhattisgarh" pc="493118" dob="02/03/1985"/>')!;
  assert.equal(f.idNumber, '523456789012');
  assert.equal(f.gender, 'Female');
  assert.equal(f.dob, '1985-03-02');
  assert.equal(f.city, 'Bhatapara');
  assert.equal(f.fatherOrSpouse, 'Rajesh');
});

test('OCR text: number (not the VID), DOB, gender, name above DOB, address from the back', () => {
  const f = parseIdOcrText([
    'GOVERNMENT OF INDIA',
    'Amit Singh Rathore',
    'DOB: 21/11/1992',
    'MALE',
    '7345 6789 0123',
    'VID : 9134 5678 9012 3456',
    'Address:',
    'S/O Vikram Singh, 22 Gandhi Chowk,',
    'Bhatapara, Chhattisgarh 493118',
  ].join('\n'));
  assert.equal(f.idNumber, '734567890123');
  assert.equal(f.dob, '1992-11-21');
  assert.equal(f.gender, 'Male');
  assert.equal(f.guestName, 'Amit Singh Rathore');
  assert.equal(f.pincode, '493118');
  assert.equal(f.state, 'Chhattisgarh');
  assert.equal(f.fatherOrSpouse, 'Vikram Singh');
});

test('female is not read as male; impossible numbers and dates are ignored', () => {
  const f = parseIdOcrText('Priya Kumari\nDOB: 31/02/1995\nFemale\n1234 5678 9012');
  assert.equal(f.gender, 'Female');
  assert.equal(f.dob, undefined);
  assert.equal(f.idNumber, undefined); // Aadhaar never starts with 0/1
  assert.equal(toIsoDate('29-02-2024'), '2024-02-29');
});

test('QR wins over OCR, and a misread OCR number that does not match the QR last 4 is dropped', () => {
  const m = mergeIdFields({ guestName: 'Ramesh Kumar', idNumberLast4: '4321' }, { guestName: 'Rarnesh Kurnar', idNumber: '623456784320' });
  assert.equal(m.guestName, 'Ramesh Kumar');
  assert.equal(m.idNumber, undefined);
  const ok = mergeIdFields({ idNumberLast4: '4321' }, { idNumber: '623456784321' });
  assert.equal(ok.idNumber, '623456784321');
});
