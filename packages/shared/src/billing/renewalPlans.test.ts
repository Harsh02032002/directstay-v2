import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RENEWAL_PLAN_CATALOG,
  RENEWAL_MONTHLY_PLAN_CATALOG,
  defaultRenewalCycle,
  renewalBasePrice,
  renewalPlanKey,
  renewalPlanOptions,
  samePlanIn,
} from './renewalPlans';

const [standard, professional, advanced] = RENEWAL_PLAN_CATALOG;

test('yearly plans are the website plans (first-year and regular yearly prices)', () => {
  assert.deepEqual(
    RENEWAL_PLAN_CATALOG.map((p) => [p.name, p.priceYearly, p.regularPriceYearly ?? null, renewalPlanKey(p)]),
    [
      ['Standard Plan – PMS', 5999, 6999, 'Yearly'],
      ['Professional Plan – PMS + Channel Manager', 13999, 17999, 'Yearly'],
      ['Advanced Plan – PMS + Channel Manager', 24000, null, 'Yearly'],
    ]
  );
  assert.equal(standard.modules.ota, false);
  assert.equal(professional.modules.ota, true);
});

test('monthly plans: Standard 899, Professional 1,399, Advanced 1,999 a month for 30 days', () => {
  assert.deepEqual(
    RENEWAL_MONTHLY_PLAN_CATALOG.map((p) => [p.id, p.name, renewalBasePrice(p, null), renewalPlanKey(p), p.durationDays, p.modules.ota]),
    [
      ['pkg-standard-monthly', 'Standard Plan – PMS (Monthly)', 899, 'Monthly', 30, false],
      ['pkg-professional-monthly', 'Professional Plan – PMS + Channel Manager (Monthly)', 1399, 'Monthly', 30, true],
      ['pkg-advanced-monthly', 'Advanced Plan – PMS + Channel Manager (Monthly)', 1999, 'Monthly', 30, true],
    ]
  );
});

test('first year pays the offer price; renewing the same yearly plan pays the regular price', () => {
  const trialHotel = { subscriptionPlan: 'Trial', packageId: '' };
  assert.equal(renewalBasePrice(standard, trialHotel), 5999);
  assert.equal(renewalBasePrice(professional, trialHotel), 13999);
  const onStandard = { subscriptionPlan: 'Yearly', packageId: 'pkg-standard' };
  assert.equal(renewalBasePrice(standard, onStandard), 6999);
  assert.equal(renewalBasePrice(professional, onStandard), 13999);
  assert.equal(renewalBasePrice(advanced, { subscriptionPlan: 'Yearly', packageId: 'pkg-advanced' }), 24000);
  assert.equal(renewalBasePrice(standard, { subscriptionPlan: 'Yearly' }), 5999);
  // A monthly plan always costs its monthly price.
  assert.equal(renewalBasePrice(RENEWAL_MONTHLY_PLAN_CATALOG[0], { subscriptionPlan: 'Monthly', packageId: 'pkg-standard-monthly' }), 899);
});

test('options by cycle, default cycle and switching keeps the same plan', () => {
  assert.equal(defaultRenewalCycle({ subscriptionPlan: 'Monthly' }), 'Monthly');
  assert.equal(defaultRenewalCycle({ subscriptionPlan: 'Trial' }), 'Yearly');
  assert.deepEqual(renewalPlanOptions([], 'Yearly').map((p) => p.id), ['pkg-standard', 'pkg-professional', 'pkg-advanced']);
  assert.deepEqual(renewalPlanOptions([], 'Monthly').map((p) => p.id), ['pkg-standard-monthly', 'pkg-professional-monthly', 'pkg-advanced-monthly']);
  // A saved list with only yearly plans still offers the built-in monthly plans.
  assert.equal(renewalPlanOptions([{ ...standard, isActive: false }, professional], 'Yearly').length, 1);
  assert.equal(renewalPlanOptions([professional], 'Monthly').length, 3);
  const monthly = renewalPlanOptions([], 'Monthly');
  assert.equal(samePlanIn(monthly, 'pkg-professional')?.id, 'pkg-professional-monthly');
  assert.equal(samePlanIn(renewalPlanOptions([], 'Yearly'), 'pkg-advanced-monthly')?.id, 'pkg-advanced');
  assert.equal(samePlanIn(monthly, 'unknown-id'), undefined);
});
