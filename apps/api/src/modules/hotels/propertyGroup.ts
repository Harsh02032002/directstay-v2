/**
 * Multi-property accounts: a hotel admin / owner can ask for another property under the same account. The request
 * is stored as a new hotel with status "Pending" and parentHotelId = the account's main hotel; the SuperAdmin
 * approves it from the existing "Pending Approval" list. Once approved, the same login can switch between the
 * properties of its group (the main hotel plus every hotel whose parentHotelId points at it).
 */

export type PropertyRequestInput = {
  name?: unknown;
  ownerName?: unknown;
  gstNumber?: unknown;
  phone?: unknown;
  email?: unknown;
  address?: unknown;
};

const clean = (v: unknown, max = 300): string => String(v ?? '').trim().slice(0, max);

/** The main hotel of the account a hotel belongs to. */
export function groupRootIdOf(hotel: any): string {
  if (!hotel) return '';
  return clean(hotel.parentHotelId) || clean(hotel.id);
}

/** All hotels of the account that `hotelId` belongs to (the main hotel first). */
export function listGroupHotels(hotels: any[], hotelId: string): any[] {
  const list = Array.isArray(hotels) ? hotels.filter(Boolean) : [];
  const own = list.find((h) => h.id === hotelId);
  if (!own) return [];
  const rootId = groupRootIdOf(own);
  const members = list.filter((h) => h.id === rootId || clean(h.parentHotelId) === rootId);
  return members.sort((a, b) => (a.id === rootId ? -1 : b.id === rootId ? 1 : 0));
}

/**
 * Staff accounts (a receptionist, a staff "Admin") are tied to their own hotel and may not use the account's
 * other properties; only the account holder (hotel admin / owner login) may.
 */
export function isStaffSessionUser(staff: any[], groupHotelIds: Set<string>, username: string): boolean {
  const u = clean(username).toLowerCase();
  if (!u) return false;
  return (Array.isArray(staff) ? staff : []).some(
    (s) =>
      s &&
      groupHotelIds.has(String(s.hotelId || '')) &&
      [s.username, s.email, s.name].some((v) => clean(v).toLowerCase() === u)
  );
}

export type PropertyAccessCaller = {
  authenticated: boolean;
  role: string;
  hotelId: string;
  username: string;
  isSuperAdmin?: boolean;
};

/** Why the caller may not manage the account's properties, or '' when it may. */
export function propertyAccessDenial(caller: PropertyAccessCaller, hotels: any[], staff: any[]): string {
  if (!caller.authenticated) return 'Please sign in again.';
  if (caller.isSuperAdmin || caller.role === 'SuperAdmin') return 'SuperAdmin adds hotels from the Hotel Properties tab.';
  if (caller.role !== 'Admin' && caller.role !== 'Owner') return 'Only the hotel admin or owner can manage properties.';
  const group = listGroupHotels(hotels, caller.hotelId);
  if (group.length === 0) return 'Your hotel was not found.';
  if (isStaffSessionUser(staff, new Set(group.map((h) => String(h.id))), caller.username)) {
    return 'Staff accounts cannot manage other properties. Sign in with the hotel admin or owner login.';
  }
  return '';
}

/** Why the caller may not switch to `targetHotelId`, or '' when it may. */
export function propertySwitchDenial(caller: PropertyAccessCaller, hotels: any[], staff: any[], targetHotelId: string): string {
  const denial = propertyAccessDenial(caller, hotels, staff);
  if (denial) return denial;
  const target = listGroupHotels(hotels, caller.hotelId).find((h) => h.id === targetHotelId);
  if (!target) return 'This property is not part of your account.';
  const status = target.status || 'Approved';
  if (status === 'Pending') return 'This property is waiting for SuperAdmin approval.';
  if (status !== 'Approved') return `This property is ${String(status).toLowerCase()}.`;
  return '';
}

/** Public fields of a hotel for the property list (never credentials). */
export function toPropertySummary(h: any) {
  return {
    id: String(h.id),
    name: String(h.name || ''),
    ownerName: h.ownerName || '',
    gstNumber: h.gstNumber || '',
    phoneNumber: h.phoneNumber || '',
    emailAddress: h.emailAddress || '',
    address: h.address || '',
    logoUrl: typeof h.logoUrl === 'string' && !h.logoUrl.startsWith('data:') ? h.logoUrl : '',
    subscriptionPlan: h.subscriptionPlan || '',
    status: h.status || 'Approved',
    parentHotelId: h.parentHotelId || '',
    propertyRequestedAt: h.propertyRequestedAt || '',
  };
}

/** Validates the form; returns an error message or ''. */
export function validatePropertyRequest(input: PropertyRequestInput): string {
  if (!clean(input.name)) return 'Hotel property name is required.';
  if (!clean(input.phone)) return 'Primary phone is required.';
  if (!clean(input.address)) return 'Property address is required.';
  return '';
}

/** The new hotel stored for a property request (status Pending, linked to the account's main hotel). */
export function buildPropertyRequestHotel(
  requester: any,
  rootHotel: any,
  input: PropertyRequestInput,
  requestedBy: string,
  now: Date = new Date()
) {
  const stamp = now.getTime();
  return {
    id: `hotel-${stamp}-${Math.random().toString(36).slice(2, 7)}`,
    name: clean(input.name, 120),
    ownerName: clean(input.ownerName, 120) || rootHotel?.ownerName || '',
    gstNumber: clean(input.gstNumber, 20).toUpperCase(),
    phoneNumber: clean(input.phone, 30),
    emailAddress: clean(input.email, 120),
    address: clean(input.address, 500),
    status: 'Pending',
    subscriptionStatus: 'Pending',
    subscriptionPlan: rootHotel?.subscriptionPlan || requester?.subscriptionPlan || 'Yearly',
    packageId: rootHotel?.packageId || requester?.packageId,
    isGstEnabled: Boolean(clean(input.gstNumber)),
    defaultGstRate: 5,
    invoicePrefix: 'INV',
    nextInvoiceSequence: 1001,
    grcPrefix: 'GRC',
    nextGrcSequence: 1,
    parentHotelId: groupRootIdOf(rootHotel || requester),
    parentHotelName: String(rootHotel?.name || requester?.name || ''),
    propertyRequestedBy: clean(requestedBy, 120),
    propertyRequestedAt: now.toISOString(),
    createdAt: now.toISOString().slice(0, 10),
  };
}
