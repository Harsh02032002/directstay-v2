import type { SaaSPackage, PackageModulePermissions } from '../types/pms';

/**
 * Plans a hotel can pick when it renews or changes its DirectStay membership from /admin (or from the
 * "plan expired" screen). They match the website plans (Standard / Professional / Advanced, yearly, + 18% GST).
 * A hotel that is on a monthly plan today can also renew that monthly plan.
 */

const PMS_MODULES: PackageModulePermissions = {
  ota: false,
  staff: true,
  reports: true,
  cashHandover: true,
  expenses: true,
  invoices: true,
  policies: true,
  website: true,
  pos: true,
  inventory: true,
};
const PMS_CM_MODULES: PackageModulePermissions = { ...PMS_MODULES, ota: true };

const YEARLY_COMMON = {
  gstRate: 18,
  durationDays: 365,
  maxRooms: 999,
  roomTierLabel: 'Unlimited Rooms',
  billingCycle: 'Yearly' as const,
  isActive: true,
  trialEnabled: true,
  trialDays: 7,
  renewalGraceDays: 7,
  autoReminderDaysBefore: 7,
  renewalRulesText: 'Yearly plan runs for 365 days from the day the payment is verified. All hotel data is kept when a plan ends.',
};

export const RENEWAL_PLAN_CATALOG: SaaSPackage[] = [
  {
    ...YEARLY_COMMON,
    id: 'pkg-standard',
    code: 'standard',
    name: 'Standard Plan – PMS',
    tagline: 'Save ₹1,000 on your first year',
    priceMonthly: 0,
    priceYearly: 5999,
    regularPriceYearly: 6999,
    discountLabel: 'First year offer',
    otaLimit: 0,
    otaLimitLabel: 'PMS only',
    badge: 'Standard',
    isPopular: false,
    sortOrder: 1,
    description: 'Hotel PMS with front desk, housekeeping, restaurant POS, GST billing, inventory, laundry and reports.',
    features: [
      'Unlimited rooms and bookings',
      'Reservation and front desk management',
      'Check-in and check-out',
      'Housekeeping management',
      'Restaurant POS and KOT',
      'GST billing and invoicing',
      'Inventory and laundry management',
      'Financial reports and expenses',
      'Mobile app access',
      'Customer support',
    ],
    buttonText: 'Choose Standard',
    modules: PMS_MODULES,
  },
  {
    ...YEARLY_COMMON,
    id: 'pkg-professional',
    code: 'professional',
    name: 'Professional Plan – PMS + Channel Manager',
    tagline: 'Save ₹4,000 on your first year',
    priceMonthly: 0,
    priceYearly: 13999,
    regularPriceYearly: 17999,
    discountLabel: 'First year offer',
    otaLimit: 999,
    otaLimitLabel: 'OTA channel manager',
    badge: 'Popular',
    isPopular: true,
    sortOrder: 2,
    description: 'Everything in Standard plus the OTA channel manager with live room availability and rate sync.',
    features: [
      'Everything in Standard',
      'OTA channel manager',
      'Real-time room availability sync',
      'Centralised rate management',
      'Automatic OTA booking import',
      'Multi-channel inventory management',
      'OTA booking reports',
      'Priority support',
    ],
    buttonText: 'Choose Professional',
    modules: PMS_CM_MODULES,
  },
  {
    ...YEARLY_COMMON,
    id: 'pkg-advanced',
    code: 'advanced',
    name: 'Advanced Plan – PMS + Channel Manager',
    tagline: 'Booking engine, website and WhatsApp automation',
    priceMonthly: 0,
    priceYearly: 24000,
    otaLimit: 999,
    otaLimitLabel: 'OTA channel manager',
    badge: 'Advanced',
    isPopular: false,
    sortOrder: 3,
    description: 'Everything in Professional plus direct booking engine, hotel website, online payments and WhatsApp automation.',
    features: [
      'Everything in Professional',
      'Direct booking engine',
      'Hotel website with custom domain integration',
      'Online payment integration',
      'WhatsApp automation',
      'Advanced business analytics',
      'Dedicated onboarding and staff training',
      'Dedicated account manager',
      'Priority technical support',
    ],
    buttonText: 'Choose Advanced',
    modules: PMS_CM_MODULES,
  },
];

export type RenewalCycle = 'Monthly' | 'Yearly';

/** Monthly price (before GST) of each plan, by plan code. */
export const MONTHLY_PLAN_PRICES: Record<string, number> = { standard: 899, professional: 1399, advanced: 1999 };

/** The same three plans paid month by month (30 days, + 18% GST). */
export const RENEWAL_MONTHLY_PLAN_CATALOG: SaaSPackage[] = RENEWAL_PLAN_CATALOG.map((yearly) => ({
  ...yearly,
  id: `${yearly.id}-monthly`,
  name: `${yearly.name} (Monthly)`,
  tagline: 'Pay month by month',
  priceMonthly: MONTHLY_PLAN_PRICES[yearly.code],
  priceYearly: 0,
  regularPriceYearly: undefined,
  discountLabel: undefined,
  billingCycle: 'Monthly' as const,
  durationDays: 30,
  sortOrder: yearly.sortOrder + 10,
  renewalRulesText: 'Monthly plan runs for 30 days from the day the payment is verified. All hotel data is kept when a plan ends.',
  buttonText: yearly.buttonText.replace('Choose', 'Choose Monthly'),
}));

/** Every built-in plan: yearly first, then monthly. */
export const ALL_RENEWAL_PLANS: SaaSPackage[] = [...RENEWAL_PLAN_CATALOG, ...RENEWAL_MONTHLY_PLAN_CATALOG];

type HotelPlanInfo = { packageId?: string | null; subscriptionPlan?: string | null } | null | undefined;

/** 'Monthly' for the monthly plan, otherwise 'Yearly' (the website plans are all yearly). */
export function renewalPlanKey(pkg: Pick<SaaSPackage, 'billingCycle'> | null | undefined): 'Monthly' | 'Yearly' {
  return pkg?.billingCycle === 'Monthly' ? 'Monthly' : 'Yearly';
}

/** True when the hotel is renewing the same yearly plan it already has (so the renewal price applies). */
export function isRenewingSameYearlyPlan(pkg: Pick<SaaSPackage, 'id'> | null | undefined, hotel: HotelPlanInfo): boolean {
  return Boolean(pkg?.id && hotel?.subscriptionPlan === 'Yearly' && hotel?.packageId && hotel.packageId === pkg.id);
}

/**
 * Price before GST for one plan. Monthly: the monthly price. Yearly: the first-year price, or the regular
 * (renewal) price when the hotel renews the yearly plan it already has.
 */
export function renewalBasePrice(
  pkg: Pick<SaaSPackage, 'id' | 'billingCycle' | 'priceMonthly' | 'priceYearly' | 'regularPriceYearly'> | null | undefined,
  hotel: HotelPlanInfo
): number {
  if (!pkg) return 0;
  if (renewalPlanKey(pkg) === 'Monthly') return Number(pkg.priceMonthly) || 0;
  const regular = Number(pkg.regularPriceYearly) || 0;
  if (regular > 0 && isRenewingSameYearlyPlan(pkg, hotel)) return regular;
  return Number(pkg.priceYearly) || Number(pkg.priceMonthly) || 0;
}

/** Monthly hotels open the monthly plans first, everyone else the yearly plans. */
export function defaultRenewalCycle(hotel: HotelPlanInfo): RenewalCycle {
  return hotel?.subscriptionPlan === 'Monthly' ? 'Monthly' : 'Yearly';
}

/** Which plan a package is (standard / professional / advanced), whatever its billing cycle. */
export function renewalPlanFamily(pkg: Pick<SaaSPackage, 'id' | 'code'> | null | undefined): string {
  return String(pkg?.code || pkg?.id || '').replace(/-monthly$/, '');
}

/**
 * Plans of one billing cycle. When the saved package list has no plans of that cycle, the built-in ones are used
 * (so the monthly plans are always on offer).
 */
export function renewalPlanOptions(packages: SaaSPackage[], cycle: RenewalCycle): SaaSPackage[] {
  const active = (packages || []).filter((p) => p && p.isActive !== false && renewalPlanKey(p) === cycle);
  if (active.length > 0) return active;
  return (cycle === 'Monthly' ? RENEWAL_MONTHLY_PLAN_CATALOG : RENEWAL_PLAN_CATALOG).filter((p) => p.isActive !== false);
}

/** The plan of the same kind in a list (e.g. Professional monthly for Professional yearly). */
export function samePlanIn(options: SaaSPackage[], pkgOrId: Pick<SaaSPackage, 'id' | 'code'> | string | null | undefined): SaaSPackage | undefined {
  if (!pkgOrId) return undefined;
  const id = typeof pkgOrId === 'string' ? pkgOrId : pkgOrId.id;
  const exact = options.find((p) => p.id === id || p.code === id);
  if (exact) return exact;
  const known = typeof pkgOrId === 'string' ? ALL_RENEWAL_PLANS.find((p) => p.id === pkgOrId) : pkgOrId;
  const family = renewalPlanFamily(known || { id, code: '' });
  return options.find((p) => renewalPlanFamily(p) === family);
}

/** A plan SuperAdmin can put a hotel on (onboarding, "Change Subscription Package"): the free trial or a website plan. */
export interface SuperAdminPlanChoice {
  /** 'Trial' or the package id (e.g. 'pkg-standard', 'pkg-standard-monthly'). */
  key: string;
  subscriptionPlan: 'Trial' | 'Monthly' | 'Yearly';
  packageId?: string;
  name: string;
  /** Price before GST. */
  price: number;
  days: number;
  /** Short line for the button, e.g. "₹5,999 + GST · 365 days". */
  priceLabel: string;
}

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

/** Free trial, then the three website plans yearly, then the same plans monthly (same prices as the website). */
export const SUPERADMIN_PLAN_CHOICES: SuperAdminPlanChoice[] = [
  { key: 'Trial', subscriptionPlan: 'Trial', name: 'Free Trial', price: 0, days: 7, priceLabel: '₹0 · 7 days' },
  ...ALL_RENEWAL_PLANS.map((p): SuperAdminPlanChoice => {
    const monthly = renewalPlanKey(p) === 'Monthly';
    const price = monthly ? Number(p.priceMonthly) || 0 : Number(p.priceYearly) || 0;
    const days = Number(p.durationDays) || (monthly ? 30 : 365);
    return {
      key: p.id,
      subscriptionPlan: monthly ? 'Monthly' : 'Yearly',
      packageId: p.id,
      name: p.name,
      price,
      days,
      priceLabel: `${inr(price)} + GST · ${days} days`,
    };
  }),
];

export function superAdminPlanChoice(key: string | null | undefined): SuperAdminPlanChoice | undefined {
  return SUPERADMIN_PLAN_CHOICES.find((c) => c.key === key);
}

/** Which choice a hotel is on now (by its package, else Trial), or undefined for an old plan such as 6-Month. */
export function currentSuperAdminPlanKey(hotel: HotelPlanInfo): string | undefined {
  if (hotel?.subscriptionPlan === 'Trial') return 'Trial';
  const byPkg = hotel?.packageId ? superAdminPlanChoice(hotel.packageId) : undefined;
  if (byPkg && byPkg.subscriptionPlan === hotel?.subscriptionPlan) return byPkg.key;
  return undefined;
}

/** What a hotel's plan is worth per month (before GST), from the price it pays. */
export function monthlyValueOfHotelPlan(hotel: { subscriptionPlan?: string | null; subscriptionPrice?: number | null } | null | undefined): number {
  const price = Number(hotel?.subscriptionPrice) || 0;
  if (price <= 0) return 0;
  if (hotel?.subscriptionPlan === 'Monthly') return price;
  if (hotel?.subscriptionPlan === 'HalfYearly') return Math.round(price / 6);
  if (hotel?.subscriptionPlan === 'Yearly') return Math.round(price / 12);
  return 0;
}
