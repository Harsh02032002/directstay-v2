import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quotePlanWithCoupon, sanitizePlatformCouponInput, type PlatformCoupon } from './platformCoupons';

const base: PlatformCoupon = {
  id: 'c1',
  code: 'NEWYEAR25',
  type: 'percent',
  value: 25,
  plans: [],
  maxUses: 0,
  usedCount: 0,
  active: true,
};

test('percent coupon comes off the price before 18% GST', () => {
  const q = quotePlanWithCoupon({ coupons: [base], code: ' newyear25 ', plan: 'Yearly', baseAmount: 5999, todayYmd: '2026-12-29' });
  assert.equal(q.ok, true);
  assert.equal(q.discount, 1499.75);
  assert.equal(q.netAmount, 4499.25);
  assert.equal(q.gstAmount, 809.87);
  assert.equal(q.cgstAmount + q.sgstAmount, q.gstAmount);
  assert.equal(q.totalAmount, 5309.12);
});

test('flat coupon never goes below zero; no code means normal price', () => {
  const flat = { ...base, code: 'FLAT9000', type: 'flat' as const, value: 9000 };
  const q = quotePlanWithCoupon({ coupons: [flat], code: 'FLAT9000', plan: 'Monthly', baseAmount: 899, todayYmd: '2026-12-29' });
  assert.equal(q.ok, true);
  assert.equal(q.netAmount, 0);
  assert.equal(q.totalAmount, 0);
  const none = quotePlanWithCoupon({ coupons: [flat], plan: 'Monthly', baseAmount: 899, todayYmd: '2026-12-29' });
  assert.equal(none.ok, true);
  assert.equal(none.totalAmount, 1060.82);
});

test('bad coupons are refused with a reason', () => {
  const q = (c: Partial<PlatformCoupon>, plan = 'Yearly', today = '2026-12-29') =>
    quotePlanWithCoupon({ coupons: [{ ...base, ...c }], code: 'NEWYEAR25', plan, baseAmount: 5999, todayYmd: today });
  assert.match(String(q({ active: false }).error), /not valid/);
  assert.match(String(q({ validTo: '2026-12-01' }).error), /expired/);
  assert.match(String(q({ validFrom: '2027-01-01' }).error), /starts/);
  assert.match(String(q({ maxUses: 2, usedCount: 2 }).error), /fully used/);
  assert.match(String(q({ plans: ['Monthly'] }).error), /not for this plan/);
  assert.equal(quotePlanWithCoupon({ coupons: [base], code: 'NOPE', plan: 'Yearly', baseAmount: 5999, todayYmd: '2026-12-29' }).ok, false);
});

test('coupon form input is checked', () => {
  assert.equal(sanitizePlatformCouponInput({ code: 'a', type: 'percent', value: 10 }, []).ok, false);
  assert.equal(sanitizePlatformCouponInput({ code: 'GOOD10', type: 'percent', value: 120 }, []).ok, false);
  assert.equal(sanitizePlatformCouponInput({ code: 'NEWYEAR25', type: 'flat', value: 100 }, [base]).ok, false);
  const ok = sanitizePlatformCouponInput({ code: 'newyear25', type: 'flat', value: 100, plans: ['Yearly', 'Bogus'] }, [base], 'c1');
  assert.equal(ok.ok, true);
  if (ok.ok) assert.deepEqual(ok.coupon.plans, ['Yearly']);
});

import { SUPERADMIN_PLAN_CHOICES, currentSuperAdminPlanKey, monthlyValueOfHotelPlan } from './renewalPlans';

test('SuperAdmin plan choices are the website plans', () => {
  const byKey = Object.fromEntries(SUPERADMIN_PLAN_CHOICES.map((c) => [c.key, c]));
  assert.equal(byKey.Trial.price, 0);
  assert.equal(byKey.Trial.days, 7);
  assert.deepEqual([byKey['pkg-standard'].price, byKey['pkg-professional'].price, byKey['pkg-advanced'].price], [5999, 13999, 24000]);
  assert.deepEqual([byKey['pkg-standard-monthly'].price, byKey['pkg-professional-monthly'].price, byKey['pkg-advanced-monthly'].price], [899, 1399, 1999]);
  assert.equal(byKey['pkg-standard'].days, 365);
  assert.equal(byKey['pkg-standard-monthly'].days, 30);
  assert.equal(currentSuperAdminPlanKey({ subscriptionPlan: 'Yearly', packageId: 'pkg-professional' }), 'pkg-professional');
  assert.equal(currentSuperAdminPlanKey({ subscriptionPlan: 'HalfYearly', packageId: '' }), undefined);
  assert.equal(monthlyValueOfHotelPlan({ subscriptionPlan: 'Yearly', subscriptionPrice: 24000 }), 2000);
  assert.equal(monthlyValueOfHotelPlan({ subscriptionPlan: 'Monthly', subscriptionPrice: 899 }), 899);
});
