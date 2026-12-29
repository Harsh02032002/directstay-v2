// DirectStay subscription coupons (made by SuperAdmin, typed by a hotel on the registration form).
// The discount comes off the plan price before GST; GST (18%) is then worked out on the lower amount.

export type PlatformCouponType = 'percent' | 'flat';

export interface PlatformCoupon {
  id: string;
  /** Upper case, letters / digits / - / _ only. */
  code: string;
  type: PlatformCouponType;
  /** Percent (1-100) or rupees. */
  value: number;
  /** Plans it works for (Monthly / HalfYearly / Yearly); empty = every paid plan. */
  plans: string[];
  /** YYYY-MM-DD, inclusive; empty = no limit. */
  validFrom?: string;
  validTo?: string;
  /** 0 = no limit. */
  maxUses: number;
  usedCount: number;
  active: boolean;
  note?: string;
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
}

export const COUPON_CODE_RE = /^[A-Z0-9][A-Z0-9_-]{2,23}$/;
export const COUPON_PLANS = ['Monthly', 'HalfYearly', 'Yearly'] as const;

const r2 = (n: number) => Math.round((Number(n) || 0) * 100) / 100;

export const normalizeCouponCode = (code: unknown): string =>
  String(code ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');

/** Cleans a coupon typed on the SuperAdmin screen. Returns an error message when something is wrong. */
export function sanitizePlatformCouponInput(
  input: any,
  existing: PlatformCoupon[],
  editingId?: string
): { ok: true; coupon: Omit<PlatformCoupon, 'id' | 'usedCount' | 'createdAt' | 'createdBy'> } | { ok: false; error: string } {
  const code = normalizeCouponCode(input?.code);
  if (!COUPON_CODE_RE.test(code)) return { ok: false, error: 'Code must be 3-24 letters or digits (- and _ allowed), e.g. NEWYEAR25.' };
  if (existing.some((c) => c.code === code && c.id !== editingId)) return { ok: false, error: `Coupon ${code} already exists.` };
  const type: PlatformCouponType = input?.type === 'flat' ? 'flat' : 'percent';
  const value = r2(Number(input?.value));
  if (!(value > 0)) return { ok: false, error: 'Discount must be more than 0.' };
  if (type === 'percent' && value > 100) return { ok: false, error: 'Percent discount cannot be more than 100.' };
  if (type === 'flat' && value > 1_00_000) return { ok: false, error: 'Flat discount is too large.' };
  const plans = Array.isArray(input?.plans) ? input.plans.filter((p: unknown) => (COUPON_PLANS as readonly string[]).includes(String(p))) : [];
  const ymd = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '');
  const validFrom = ymd(input?.validFrom);
  const validTo = ymd(input?.validTo);
  if (validFrom && validTo && validTo < validFrom) return { ok: false, error: 'Valid-to date is before valid-from date.' };
  const maxUses = Math.max(0, Math.floor(Number(input?.maxUses) || 0));
  return {
    ok: true,
    coupon: {
      code,
      type,
      value,
      plans,
      validFrom,
      validTo,
      maxUses,
      active: input?.active !== false,
      note: String(input?.note || '').trim().slice(0, 200),
    },
  };
}

export interface CouponQuote {
  ok: boolean;
  error?: string;
  code?: string;
  /** Plan price before the coupon (without GST). */
  baseAmount: number;
  discount: number;
  /** Price after the coupon, before GST. */
  netAmount: number;
  gstRate: number;
  gstAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  totalAmount: number;
  label?: string;
}

/** Price of a plan with an optional coupon. A bad coupon gives ok:false and the normal price. */
export function quotePlanWithCoupon(params: {
  coupons: PlatformCoupon[];
  code?: string;
  plan: string;
  baseAmount: number;
  todayYmd: string;
  gstRate?: number;
}): CouponQuote {
  const gstRate = params.gstRate ?? 18;
  const base = r2(params.baseAmount);
  const price = (discount: number) => {
    const netAmount = r2(Math.max(0, base - discount));
    const gstAmount = r2((netAmount * gstRate) / 100);
    const cgstAmount = r2(gstAmount / 2);
    return {
      baseAmount: base,
      discount: r2(discount),
      netAmount,
      gstRate,
      gstAmount,
      cgstAmount,
      sgstAmount: r2(gstAmount - cgstAmount),
      totalAmount: r2(netAmount + gstAmount),
    };
  };
  const code = normalizeCouponCode(params.code);
  if (!code) return { ok: true, ...price(0) };
  const fail = (error: string): CouponQuote => ({ ok: false, error, ...price(0) });
  const c = (params.coupons || []).find((x) => x && x.code === code);
  if (!c || !c.active) return fail(`Coupon ${code} is not valid.`);
  if (c.validFrom && params.todayYmd < c.validFrom) return fail(`Coupon ${code} starts on ${c.validFrom}.`);
  if (c.validTo && params.todayYmd > c.validTo) return fail(`Coupon ${code} has expired.`);
  if (c.maxUses > 0 && (c.usedCount || 0) >= c.maxUses) return fail(`Coupon ${code} has been fully used.`);
  if (c.plans?.length && !c.plans.includes(params.plan)) return fail(`Coupon ${code} is not for this plan.`);
  if (!(base > 0)) return fail('Coupons work on paid plans only.');
  const discount = c.type === 'percent' ? r2((base * c.value) / 100) : Math.min(base, c.value);
  return {
    ok: true,
    code,
    label: c.type === 'percent' ? `${c.value}% off` : `₹${c.value} off`,
    ...price(discount),
  };
}
