// Turns what we can read off a guest's ID (Aadhaar QR payload or OCR text) into check-in form fields.
// Pure functions only, so they can be unit-tested without images.

import { gunzipSync, inflateSync } from 'node:zlib';

export interface IdProofFields {
  guestName?: string;
  idType?: string;
  idNumber?: string;
  /** Only the last 4 digits are known (Aadhaar secure QR); the full number has to be typed or read by OCR. */
  idNumberLast4?: string;
  dob?: string; // YYYY-MM-DD
  yearOfBirth?: string;
  gender?: 'Male' | 'Female' | 'Other';
  fatherOrSpouse?: string;
  address?: string;
  city?: string;
  district?: string;
  state?: string;
  pincode?: string;
}

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana',
  'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Orissa', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 'Delhi', 'Jammu and Kashmir', 'Jammu & Kashmir', 'Ladakh',
  'Puducherry', 'Chandigarh', 'Andaman and Nicobar Islands', 'Dadra and Nagar Haveli and Daman and Diu', 'Lakshadweep',
];

const clean = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
const titleCase = (v: string) => v.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());

function genderOf(v: unknown): IdProofFields['gender'] | undefined {
  const g = clean(v).toLowerCase();
  if (!g) return undefined;
  if (g === 'f' || g.startsWith('female') || g === 'महिला') return 'Female';
  if (g === 'm' || g.startsWith('male') || g === 'पुरुष') return 'Male';
  if (g === 't' || g.startsWith('trans') || g.startsWith('other')) return 'Other';
  return undefined;
}

/** DD-MM-YYYY / DD/MM/YYYY / YYYY-MM-DD -> YYYY-MM-DD (only real calendar dates). */
export function toIsoDate(v: unknown): string | undefined {
  const s = clean(v);
  let y: number, m: number, d: number;
  let mm = s.match(/^(\d{1,2})[\/\-. ](\d{1,2})[\/\-. ](\d{4})$/);
  if (mm) [d, m, y] = [Number(mm[1]), Number(mm[2]), Number(mm[3])];
  else if ((mm = s.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})$/))) [y, m, d] = [Number(mm[1]), Number(mm[2]), Number(mm[3])];
  else return undefined;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return undefined;
  if (y < 1900 || y > new Date().getUTCFullYear()) return undefined;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Aadhaar numbers are 12 digits and never start with 0 or 1 (Verhoeff check is not enforced: OCR may still help). */
export function isPlausibleAadhaar(n: string): boolean {
  return /^[2-9]\d{11}$/.test(n);
}

function joinAddress(parts: unknown[]): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of parts) {
    const c = clean(p).replace(/^,|,$/g, '').trim();
    if (!c || seen.has(c.toLowerCase())) continue;
    seen.add(c.toLowerCase());
    out.push(c);
  }
  return out.join(', ');
}

/** Old Aadhaar QR: an XML element with the full number and address. */
function parseAadhaarXmlQr(text: string): IdProofFields | null {
  if (!/PrintLetterBarcodeData|<\?xml/i.test(text)) return null;
  const attr = (k: string) => {
    const m = text.match(new RegExp(`\\b${k}\\s*=\\s*"([^"]*)"`, 'i')) || text.match(new RegExp(`\\b${k}\\s*=\\s*'([^']*)'`, 'i'));
    return m ? clean(m[1]) : '';
  };
  const uid = attr('uid').replace(/\D/g, '');
  const out: IdProofFields = {
    idType: 'Aadhaar',
    guestName: attr('name') ? titleCase(attr('name')) : undefined,
    idNumber: isPlausibleAadhaar(uid) ? uid : undefined,
    gender: genderOf(attr('gender')),
    dob: toIsoDate(attr('dob')),
    yearOfBirth: attr('yob') || undefined,
    fatherOrSpouse: attr('co').replace(/^(S\/O|D\/O|W\/O|C\/O)[:\s]*/i, '') || undefined,
    address: joinAddress([attr('house'), attr('street'), attr('lm'), attr('loc'), attr('vtc'), attr('po'), attr('subdist'), attr('dist'), attr('state'), attr('pc')]) || undefined,
    city: attr('vtc') || attr('loc') || attr('dist') || undefined,
    district: attr('dist') || undefined,
    state: attr('state') || undefined,
    pincode: /^\d{6}$/.test(attr('pc')) ? attr('pc') : undefined,
  };
  if (!out.yearOfBirth && out.dob) out.yearOfBirth = out.dob.slice(0, 4);
  return out.guestName || out.idNumber ? out : null;
}

/** Bytes of the big decimal number in a Secure QR (big-endian). */
function bigDecimalToBytes(dec: string): Buffer {
  let n = BigInt(dec);
  const bytes: number[] = [];
  while (n > 0n) {
    bytes.unshift(Number(n & 0xffn));
    n >>= 8n;
  }
  return Buffer.from(bytes);
}

/**
 * Aadhaar Secure QR (2019+): a long decimal number; its bytes are a compressed, 0xFF-separated list of fields
 * (optionally preceded by a version marker like "V2"), followed by a photo and a signature that we ignore.
 */
function parseAadhaarSecureQr(text: string): IdProofFields | null {
  const digits = text.trim();
  if (!/^\d{200,}$/.test(digits)) return null;
  let raw: Buffer;
  try {
    const bytes = bigDecimalToBytes(digits);
    try {
      raw = gunzipSync(bytes);
    } catch {
      raw = inflateSync(bytes);
    }
  } catch {
    return null;
  }
  const fields: string[] = [];
  let start = 0;
  for (let i = 0; i < raw.length && fields.length < 20; i++) {
    if (raw[i] === 0xff) {
      fields.push(raw.subarray(start, i).toString('latin1'));
      start = i + 1;
    }
  }
  if (fields.length < 12) return null;
  const off = /^V\d+$/i.test(fields[0]) ? 1 : 0;
  const f = (i: number) => clean(fields[i + off]);
  // [0] email/mobile indicator, [1] reference id (last 4 of Aadhaar + timestamp), [2] name, [3] dob, [4] gender,
  // [5] care of, [6] district, [7] landmark, [8] house, [9] location, [10] pincode, [11] post office, [12] state,
  // [13] street, [14] sub-district, [15] village/town/city
  const ref = f(1);
  const out: IdProofFields = {
    idType: 'Aadhaar',
    guestName: f(2) ? titleCase(f(2)) : undefined,
    idNumberLast4: /^\d{4}/.test(ref) ? ref.slice(0, 4) : undefined,
    dob: toIsoDate(f(3)),
    gender: genderOf(f(4)),
    fatherOrSpouse: f(5).replace(/^(S\/O|D\/O|W\/O|C\/O)[:\s]*/i, '') || undefined,
    address: joinAddress([f(8), f(13), f(7), f(9), f(15), f(11), f(14), f(6), f(12), f(10)]) || undefined,
    city: f(15) || f(9) || f(6) || undefined,
    district: f(6) || undefined,
    state: f(12) || undefined,
    pincode: /^\d{6}$/.test(f(10)) ? f(10) : undefined,
  };
  if (out.dob) out.yearOfBirth = out.dob.slice(0, 4);
  return out.guestName ? out : null;
}

export function parseIdQrText(text: string): IdProofFields | null {
  if (!text) return null;
  return parseAadhaarSecureQr(text) || parseAadhaarXmlQr(text);
}

const HEADER_WORDS = /government|india|govt|unique|identification|authority|aadhaar|aadhar|enrol|enrollment|help|www|uidai|signature|valid|issue|vid|mera|pehchan|address|dob|birth|male|female|year|card|income|tax|department|permanent|account|number/i;

/** Best effort: read the useful lines out of OCR text of an Aadhaar card (front, back, or both). */
export function parseIdOcrText(rawText: string): IdProofFields {
  const text = String(rawText || '').replace(/\r/g, '');
  const lines = text.split('\n').map((l) => l.replace(/[|_~`'"“”‘’]+/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const out: IdProofFields = {};

  // Aadhaar number: 4-4-4 digits, not part of a 16-digit VID.
  const flat = text.replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, '0');
  const numRe = /(?<![\d])([2-9]\d{3})[ \-]?(\d{4})[ \-]?(\d{4})(?![ \-]?\d)/g;
  for (const line of flat.split('\n')) {
    if (/\bVID\b/i.test(line)) continue;
    let m: RegExpExecArray | null;
    while ((m = numRe.exec(line))) {
      const n = `${m[1]}${m[2]}${m[3]}`;
      if (isPlausibleAadhaar(n)) {
        out.idNumber = n;
        out.idType = 'Aadhaar';
        break;
      }
    }
    if (out.idNumber) break;
  }

  // Date / year of birth.
  const dobLineIdx = lines.findIndex((l) => /(DOB|D0B|Date of Birth|Year of Birth|YoB|जन्म)/i.test(l));
  const dobM = text.match(/(?:DOB|D0B|Date of Birth|जन्म तिथि)[^\d]{0,12}(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4})/i) || text.match(/\b(\d{2}[\/\-]\d{2}[\/\-](?:19|20)\d{2})\b/);
  if (dobM) out.dob = toIsoDate(dobM[1]);
  const yobM = text.match(/(?:Year of Birth|YoB|जन्म वर्ष)[^\d]{0,12}((?:19|20)\d{2})/i);
  out.yearOfBirth = out.dob ? out.dob.slice(0, 4) : yobM ? yobM[1] : undefined;

  // Gender.
  if (/\bfemale\b|महिला/i.test(text)) out.gender = 'Female';
  else if (/\bmale\b|पुरुष/i.test(text)) out.gender = 'Male';
  else if (/transgender/i.test(text)) out.gender = 'Other';

  // Name: the English line just above the date-of-birth line (that is where Aadhaar prints it).
  const isNameLike = (l: string) => /^[A-Za-z][A-Za-z .]{2,60}$/.test(l) && l.split(' ').filter((w) => w.length > 1).length >= 2 && !HEADER_WORDS.test(l);
  if (dobLineIdx > 0) {
    for (let i = dobLineIdx - 1; i >= Math.max(0, dobLineIdx - 3); i--) {
      const cand = lines[i].replace(/[^A-Za-z .]/g, ' ').replace(/\s+/g, ' ').trim();
      if (isNameLike(cand)) {
        out.guestName = titleCase(cand);
        break;
      }
    }
  }

  // Address (back side): from "Address" up to the 6-digit PIN code.
  const addrIdx = lines.findIndex((l) => /^address\b|^addr\b|पता/i.test(l));
  if (addrIdx >= 0) {
    const chunk: string[] = [];
    for (let i = addrIdx; i < Math.min(lines.length, addrIdx + 8); i++) {
      let l = lines[i].replace(/^(address|addr|पता)\s*[:\-]?\s*/i, '');
      l = l.replace(/[^A-Za-z0-9 ,./\-#()]/g, ' ').replace(/\s+/g, ' ').trim();
      if (l) chunk.push(l);
      if (/\b\d{6}\b/.test(lines[i])) break;
    }
    const addr = chunk.join(', ').replace(/\s*,\s*,/g, ',').replace(/,\s*$/, '');
    if (addr.length >= 8) out.address = addr;
    const co = (out.address || '').match(/\b(?:S\/O|D\/O|W\/O|C\/O)[:\s]+([A-Za-z .]+?)(?:,|$)/i);
    if (co) out.fatherOrSpouse = titleCase(co[1].trim());
  }
  const pin = (out.address || text).match(/\b([1-9]\d{5})\b/);
  if (pin) out.pincode = pin[1];
  const st = INDIAN_STATES.find((s) => new RegExp(`\\b${s.replace(/&/g, '\\&')}\\b`, 'i').test(text));
  if (st) out.state = st === 'Orissa' ? 'Odisha' : st;
  if (out.address && out.pincode) {
    // City: the part just before the state / PIN on the last address line.
    const parts = out.address.split(',').map((p) => p.trim()).filter(Boolean);
    const cityPart = parts
      .reverse()
      .find((p) => !/\d{6}/.test(p) && !(st && p.toLowerCase().includes(st.toLowerCase())) && /^[A-Za-z .]{3,40}$/.test(p) && !/^(S\/O|D\/O|W\/O|C\/O)/i.test(p));
    if (cityPart) out.city = titleCase(cityPart);
  }
  return out;
}

/** QR (exact) wins over OCR; OCR fills what the QR does not carry (the full Aadhaar number). */
export function mergeIdFields(qr: IdProofFields | null, ocr: IdProofFields | null): IdProofFields {
  const out: IdProofFields = { ...(ocr || {}) };
  for (const [k, v] of Object.entries(qr || {})) if (v) (out as any)[k] = v;
  if (out.idNumber && out.idNumberLast4 && !out.idNumber.endsWith(out.idNumberLast4)) {
    // OCR misread the number: keep only what the QR proves.
    delete out.idNumber;
  }
  return out;
}
