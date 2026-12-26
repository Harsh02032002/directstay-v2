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

export const MONTHLY_RENEWAL_PACKAGE_ID = 'pkg-monthly-renewal';
export const MONTHLY_RENEWAL_PRICE = 1899;

/** The monthly plan, offered only to a hotel that is on a monthly plan today (renew the same plan). */
export const MONTHLY_RENEWAL_PACKAGE: SaaSPackage = {
  id: MONTHLY_RENEWAL_PACKAGE_ID,
  code: 'monthly',
  name: 'Monthly Plan – PMS',
  tagline: 'Renew your current monthly plan',
  priceMonthly: MONTHLY_RENEWAL_PRICE,
  priceYearly: 0,
  gstRate: 18,
  durationDays: 30,
  maxRooms: 999,
  roomTierLabel: 'Unlimited Rooms',
  otaLimit: 0,
  badge: 'Current plan',
  billingCycle: 'Monthly',
  isActive: true,
  sortOrder: 0,
  description: 'Your current monthly plan for one more month.',
  features: ['Same features as your current plan', 'Runs for 1 month from the day the payment is verified'],
  buttonText: 'Renew Monthly',
  modules: PMS_MODULES,
};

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

/** Plans to show: the hotel's monthly plan first when it is on one, then the yearly plans. */
export function renewalPlanOptions(packages: SaaSPackage[], hotel: HotelPlanInfo): SaaSPackage[] {
  const list = (packages || []).filter((p) => p && p.isActive !== false && p.id !== MONTHLY_RENEWAL_PACKAGE_ID);
  return hotel?.subscriptionPlan === 'Monthly' ? [MONTHLY_RENEWAL_PACKAGE, ...list] : list;
}
