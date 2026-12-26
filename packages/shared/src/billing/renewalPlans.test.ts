import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RENEWAL_PLAN_CATALOG,
  MONTHLY_RENEWAL_PACKAGE_ID,
  renewalBasePrice,
  renewalPlanKey,
  renewalPlanOptions,
} from './renewalPlans';

const [standard, professional, advanced] = RENEWAL_PLAN_CATALOG;

test('the plans are the website plans (first-year and regular yearly prices)', () => {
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

test('first year pays the offer price; renewing the same yearly plan pays the regular price', () => {
  const trialHotel = { subscriptionPlan: 'Trial', packageId: '' };
  assert.equal(renewalBasePrice(standard, trialHotel), 5999);
  assert.equal(renewalBasePrice(professional, trialHotel), 13999);
  const onStandard = { subscriptionPlan: 'Yearly', packageId: 'pkg-standard' };
  assert.equal(renewalBasePrice(standard, onStandard), 6999);
  // Moving up to another plan is a first year on that plan.
  assert.equal(renewalBasePrice(professional, onStandard), 13999);
  // Advanced has one price.
  assert.equal(renewalBasePrice(advanced, { subscriptionPlan: 'Yearly', packageId: 'pkg-advanced' }), 24000);
  // Yearly hotel with no plan saved yet: offer price.
  assert.equal(renewalBasePrice(standard, { subscriptionPlan: 'Yearly' }), 5999);
});

test('a monthly hotel can renew its monthly plan; others only see the yearly plans', () => {
  const monthly = renewalPlanOptions(RENEWAL_PLAN_CATALOG, { subscriptionPlan: 'Monthly' });
  assert.equal(monthly[0].id, MONTHLY_RENEWAL_PACKAGE_ID);
  assert.equal(renewalPlanKey(monthly[0]), 'Monthly');
  assert.equal(renewalBasePrice(monthly[0], { subscriptionPlan: 'Monthly' }), 1899);
  assert.equal(monthly.length, 4);
  assert.deepEqual(
    renewalPlanOptions(RENEWAL_PLAN_CATALOG, { subscriptionPlan: 'Trial' }).map((p) => p.id),
    ['pkg-standard', 'pkg-professional', 'pkg-advanced']
  );
  // Inactive plans are left out.
  assert.equal(renewalPlanOptions([{ ...standard, isActive: false }, professional], null).length, 1);
});
