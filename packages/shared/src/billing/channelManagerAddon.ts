/**
 * Channel Manager add-on: a hotel whose plan has no Channel Manager can buy it for ₹12,000 (GST included).
 * A hotel has Channel Manager when SuperAdmin turned it on (after a verified payment or by hand), when its plan
 * includes it (package modules.ota), or when Aiosell is already set up and switched on for it.
 */

import { RENEWAL_PLAN_CATALOG } from './renewalPlans';

export const CHANNEL_MANAGER_ADDON_TOTAL = 12000;
export const CHANNEL_MANAGER_ADDON_GST_RATE = 18;

const round2 = (n: number) => Math.round(n * 100) / 100;

/** ₹12,000 split into taxable value and GST (18%: 9% CGST + 9% SGST). */
export function channelManagerAddonPricing() {
  const totalAmount = CHANNEL_MANAGER_ADDON_TOTAL;
  const baseAmount = round2(totalAmount / (1 + CHANNEL_MANAGER_ADDON_GST_RATE / 100));
  const gstAmount = round2(totalAmount - baseAmount);
  const cgstAmount = round2(gstAmount / 2);
  const sgstAmount = round2(gstAmount - cgstAmount);
  return { totalAmount, baseAmount, gstRate: CHANNEL_MANAGER_ADDON_GST_RATE, gstAmount, cgstAmount, sgstAmount };
}

export interface ChannelManagerHotelLike {
  packageId?: string;
  channelManagerEnabled?: boolean;
  aiosellConfig?: { enabled?: boolean } | null;
}
export interface ChannelManagerPackageLike {
  id?: string;
  modules?: { ota?: boolean } | null;
}

export function hotelHasChannelManager(
  hotel: ChannelManagerHotelLike | null | undefined,
  packages: ChannelManagerPackageLike[] | null | undefined
): boolean {
  if (!hotel) return false;
  if (hotel.channelManagerEnabled === true) return true;
  if (hotel.aiosellConfig?.enabled === true) return true;
  // Saved packages first; the built-in plans (Professional / Advanced include Channel Manager) when none is saved.
  const pkg =
    (packages || []).find((p) => p && p.id && p.id === hotel.packageId) ||
    RENEWAL_PLAN_CATALOG.find((p) => p.id === hotel.packageId);
  return pkg?.modules?.ota === true;
}

/** Details a hotel fills in so DirectStay can set the property up on the channel manager. */
export interface ChannelManagerDetails {
  googleMapsLink: string;
  propertyType: string;
  rooms: { category: string; description: string; maxGuests: number }[];
  mealPlans: { code: string; extraCharge: number }[];
  hotelPolicies: string;
  cancellationPolicy: string;
  listedOtas: { name: string; propertyId: string }[];
  wantedOtas: string[];
  notes: string;
  submittedAt?: string;
  submittedBy?: string;
}

const str = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);

/** Cleans what the browser sent; returns an error message when a required field is missing. */
export function sanitizeChannelManagerDetails(input: any): { details?: ChannelManagerDetails; error?: string } {
  const d: ChannelManagerDetails = {
    googleMapsLink: str(input?.googleMapsLink, 500),
    propertyType: str(input?.propertyType, 60),
    rooms: (Array.isArray(input?.rooms) ? input.rooms : []).slice(0, 50).map((r: any) => ({
      category: str(r?.category, 80),
      description: str(r?.description, 600),
      maxGuests: Math.max(1, Math.min(10, Math.round(Number(r?.maxGuests) || 2))),
    })).filter((r: any) => r.category),
    mealPlans: (Array.isArray(input?.mealPlans) ? input.mealPlans : []).slice(0, 10).map((m: any) => ({
      code: str(m?.code, 10).toUpperCase(),
      extraCharge: Math.max(0, Math.round(Number(m?.extraCharge) || 0)),
    })).filter((m: any) => m.code),
    hotelPolicies: str(input?.hotelPolicies, 3000),
    cancellationPolicy: str(input?.cancellationPolicy, 3000),
    listedOtas: (Array.isArray(input?.listedOtas) ? input.listedOtas : []).slice(0, 20).map((o: any) => ({
      name: str(o?.name, 60),
      propertyId: str(o?.propertyId, 80),
    })).filter((o: any) => o.name),
    wantedOtas: (Array.isArray(input?.wantedOtas) ? input.wantedOtas : []).slice(0, 20).map((o: any) => str(o, 60)).filter(Boolean),
    notes: str(input?.notes, 2000),
  };
  if (!d.googleMapsLink) return { error: 'Google Maps link is required.' };
  if (!d.propertyType) return { error: 'Property type is required.' };
  if (d.rooms.length === 0) return { error: 'Add at least one room type with a description.' };
  if (d.rooms.some((r) => !r.description)) return { error: 'Every room type needs a short description.' };
  if (!d.cancellationPolicy) return { error: 'Cancellation policy is required.' };
  return { details: d };
}
