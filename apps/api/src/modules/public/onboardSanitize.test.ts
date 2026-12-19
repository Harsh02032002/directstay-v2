import test from 'node:test';
import assert from 'node:assert/strict';
import { addDaysYmd, buildSelfOnboardHotel, chooseSelfOnboardHotelId } from './onboardSanitize';

test('an existing hotel id is never reused by public onboarding', () => {
  const existing = new Set(['hotel-ci-admin', 'hotel-1797421262635']);
  assert.equal(chooseSelfOnboardHotelId('hotel-ci-admin', existing), null);
  assert.equal(chooseSelfOnboardHotelId('hotel-1797421262635', existing), null);
});

test('a well-formed new id is kept, anything else gets a fresh server id', () => {
  const existing = new Set(['hotel-1000000000000']);
  assert.equal(chooseSelfOnboardHotelId('hotel-1797421262999', existing), 'hotel-1797421262999');
  assert.equal(chooseSelfOnboardHotelId('my-own-id', existing, 1000000000000), 'hotel-1000000000001');
  assert.equal(chooseSelfOnboardHotelId('', existing, 1797000000000), 'hotel-1797000000000');
});

test('the form cannot activate itself or pick its own validity', () => {
  const h = buildSelfOnboardHotel({
    hotel: {
      name: 'X',
      emailAddress: 'a@b.test',
      status: 'Active',
      subscriptionStatus: 'Active',
      subscriptionEndDate: '2099-12-31',
      trialStartDate: '2020-01-01',
      isApproved: true,
      subscriptionInvoices: [{ id: 'fake' }],
      emailSettings: { host: 'x' },
      role: 'SuperAdmin',
    },
    hotelId: 'hotel-1797421262999',
    name: 'X',
    username: 'xadmin',
    plan: 'Trial',
    todayYmd: '2026-12-19',
  });
  assert.equal(h.status, 'Pending');
  assert.equal(h.subscriptionStatus, 'Pending');
  assert.equal(h.trialStartDate, '2026-12-19');
  assert.equal(h.subscriptionEndDate, '2026-12-26');
  assert.equal(h.emailAddress, 'a@b.test');
  for (const k of ['isApproved', 'subscriptionInvoices', 'emailSettings', 'role']) assert.equal(k in h, false, k);
});

test('validity per plan, and the payment request always waits for verification', () => {
  const mk = (plan: string) =>
    buildSelfOnboardHotel({
      hotel: { renewalRequest: { totalAmount: 826, transactionReference: 'UTR1', status: 'Approved', paymentVerificationStatus: 'Verified', approvedBy: 'me' } },
      hotelId: 'hotel-1797421262999',
      name: 'X',
      username: 'xadmin',
      plan,
      todayYmd: '2026-12-19',
    });
  assert.equal(mk('Monthly').subscriptionEndDate, '2027-01-18');
  assert.equal(mk('HalfYearly').subscriptionEndDate, addDaysYmd('2026-12-19', 182));
  assert.equal(mk('Yearly').subscriptionEndDate, '2027-12-19');
  const r = mk('Monthly').renewalRequest;
  assert.equal(r.status, 'Pending');
  assert.equal(r.paymentVerificationStatus, 'Pending Verification');
  assert.equal(r.hotelId, 'hotel-1797421262999');
  assert.equal(r.totalAmount, 826);
  assert.equal('approvedBy' in r, false);
  assert.equal('renewalRequest' in mk('Trial'), false);
});
