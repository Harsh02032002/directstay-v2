// After the front desk attaches a guest's ID photo, ask our server to read it (Aadhaar QR first, then OCR)
// and fill the check-in fields that are still empty. Nothing the staff already typed is overwritten.

import { showToast } from '@directstay/shared/lib/toast';
import { callAuthoritativeBillingApi } from '../../../../data/billingApi';

export interface IdAutofillTarget {
  guestName: string; setGuestName: (v: string) => void;
  dob: string; setDob: (v: string) => void;
  address: string; setAddress: (v: string) => void;
  city: string; setCity: (v: string) => void;
  state: string; setState: (v: string) => void;
  pincode: string; setPincode: (v: string) => void;
  idType: string; setIdType: (v: string) => void;
  idNumber: string; setIdNumber: (v: string) => void;
  nationality?: string; setNationality?: (v: string) => void;
}

let inFlight = 0;

export async function autofillFromIdPhotos(images: string[], t: IdAutofillTarget): Promise<void> {
  const pics = images.filter((d) => /^data:image\/(jpe?g|png);base64,/i.test(String(d || '')));
  if (!pics.length) return;
  const ticket = ++inFlight;
  showToast('Reading the ID photo… the details will fill in by themselves.', 'info', 3500);
  let res: any;
  try {
    res = await callAuthoritativeBillingApi('/api/ocr/id-proof', { images: pics });
  } catch {
    if (ticket === inFlight) showToast('Could not read this ID photo. Please type the details.', 'warning');
    return;
  }
  if (ticket !== inFlight) return; // a newer photo was attached meanwhile
  const f = res?.fields || {};
  const filled: string[] = [];
  const empty = (v: unknown) => !String(v ?? '').trim();
  const put = (cur: string, set: (v: string) => void, val: unknown, label: string) => {
    const v = String(val ?? '').trim();
    if (v && empty(cur)) {
      set(v);
      filled.push(label);
    }
  };
  put(t.guestName, t.setGuestName, f.guestName, 'name');
  put(t.dob, t.setDob, f.dob, 'date of birth');
  put(t.address, t.setAddress, f.address, 'address');
  put(t.city, t.setCity, f.city, 'city');
  put(t.state, t.setState, f.state, 'state');
  put(t.pincode, t.setPincode, f.pincode, 'PIN code');
  if (f.idNumber && empty(t.idNumber) && (!t.idType || t.idType === 'Aadhaar' || f.idType === t.idType)) {
    if (f.idType && t.idType !== f.idType) t.setIdType(f.idType);
    t.setIdNumber(String(f.idNumber));
    filled.push('ID number');
  }
  if (f.idType === 'Aadhaar' && t.setNationality && empty(t.nationality)) t.setNationality('Indian');

  if (filled.length) {
    const lastFour = !f.idNumber && f.idNumberLast4 ? ` Aadhaar ends with ${f.idNumberLast4}: please type the full number.` : '';
    showToast(`Filled from ID: ${filled.join(', ')}. Please check before saving.${lastFour}`, 'success', 7000);
  } else if (!res?.found?.length) {
    showToast('Could not read details from this photo. Try a clearer, straight photo, or type them.', 'warning', 6000);
  } else {
    showToast('The ID was read, and the details were already filled.', 'info');
  }
}
