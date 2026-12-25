/**
 * Self-onboarding (public, unauthenticated) must never let the caller decide
 * anything that SuperAdmin or payment controls: the hotel id, approval status,
 * subscription dates, or extra staff/rooms. Only profile fields typed in the
 * signup form are copied; everything else is set here on the server.
 */

/** Profile fields the public signup form is allowed to send. */
const ALLOWED_HOTEL_FIELDS = [
  'name',
  'address',
  'city',
  'state',
  'country',
  'phoneNumber',
  'emailAddress',
  'gstNumber',
  'website',
  'logoUrl',
  'subscriptionPlan',
  'subscriptionPrice',
  'roomTierLimit',
  'ownerName',
  'panNumber',
  'checkInTime',
  'checkOutTime',
  'currency',
  'timeZone',
  'whatsappNumber',
  'invoicePrefix',
  'username',
  'password',
  'ownerUsername',
  'ownerPassword',
] as const;

/** Fields of the onboarding payment request the form may send (amounts and UTR are checked by SuperAdmin). */
const ALLOWED_RENEWAL_FIELDS = [
  'id',
  'requestedPackageId',
  'requestedPackageName',
  'requestedPlan',
  'requestedAmount',
  'baseAmount',
  'gstRate',
  'gstAmount',
  'cgstAmount',
  'sgstAmount',
  'totalAmount',
  'paymentMethod',
  'upiIdUsed',
  'transactionReference',
  'notes',
  'requestedBy',
] as const;

export const SELF_ONBOARD_PLAN_DAYS: Record<string, number> = {
  Trial: 7,
  Monthly: 30,
  HalfYearly: 182,
  Yearly: 365,
};

const HOTEL_ID_RE = /^hotel-\d{10,16}$/;

export function addDaysYmd(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function pick(src: any, keys: readonly string[]): Record<string, any> {
  const out: Record<string, any> = {};
  if (!src || typeof src !== 'object') return out;
  for (const k of keys) {
    const v = src[k];
    if (v === undefined || v === null) continue;
    if (typeof v === 'object') continue; // no nested objects from the public form
    out[k] = typeof v === 'string' ? v.slice(0, k === 'logoUrl' ? 3_000_000 : 500) : v;
  }
  return out;
}

/**
 * Pick the id for the new hotel. A well-formed id from the form is kept (the
 * browser already uses it for the pending-approval screen); anything else gets
 * a fresh one. An id that already belongs to a hotel is never reused.
 */
export function chooseSelfOnboardHotelId(requestedId: unknown, existingIds: Set<string>, now = Date.now()): string | null {
  const wanted = String(requestedId || '').trim();
  if (wanted && existingIds.has(wanted)) return null;
  if (HOTEL_ID_RE.test(wanted)) return wanted;
  let n = now;
  while (existingIds.has(`hotel-${n}`)) n += 1;
  return `hotel-${n}`;
}

export function buildSelfOnboardHotel(params: {
  hotel: any;
  hotelId: string;
  name: string;
  username: string;
  plan: string;
  todayYmd: string;
}): Record<string, any> {
  const { hotel, hotelId, name, username, plan, todayYmd } = params;
  const base = pick(hotel, ALLOWED_HOTEL_FIELDS);
  const days = SELF_ONBOARD_PLAN_DAYS[plan] ?? SELF_ONBOARD_PLAN_DAYS.Trial;
  const out: Record<string, any> = {
    ...base,
    id: hotelId,
    name,
    username,
    subscriptionPlan: plan,
    // Always waits for SuperAdmin approval; the form cannot activate itself.
    status: 'Pending',
    subscriptionStatus: 'Pending',
    // Lets the SuperAdmin "Registration Requests" tab tell a website sign-up apart from hotels the SuperAdmin added.
    registrationSource: 'website',
    registrationRequestedAt: new Date().toISOString(),
    trialStartDate: todayYmd,
    subscriptionEndDate: addDaysYmd(todayYmd, days),
  };
  if (plan !== 'Trial' && hotel && typeof hotel.renewalRequest === 'object' && hotel.renewalRequest) {
    out.renewalRequest = {
      ...pick(hotel.renewalRequest, ALLOWED_RENEWAL_FIELDS),
      hotelId,
      hotelName: name,
      requestedPlan: plan,
      status: 'Pending',
      paymentVerificationStatus: 'Pending Verification',
      requestedAt: new Date().toISOString(),
    };
  }
  return out;
}
