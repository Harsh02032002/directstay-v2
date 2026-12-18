import { settledRoomStayIds } from '../../apps/web/src/app/integrated-hub/mappers/hydrateOpsFinanceStaff';

let failed = 0;
const ok = (name: string, cond: boolean) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
  if (!cond) failed++;
};

// In-house guest settled with Settle Now: booking fully paid, only a draft stay invoice exists.
const s1 = settledRoomStayIds(
  [{ id: 'B1', status: 'Active' }],
  [{ id: 'B1', paymentStatus: 'Fully Paid', amountPaid: 31104.5, dueAmount: 0 }],
  [{ id: 'INV-STAY-B1', bookingId: 'B1', invoiceStatus: 'Generated', isPaid: false, paymentStatus: 'Partially Paid', totalAmount: 31104.5, amountPaid: 2803 }],
);
ok('settled in-house stay with stale draft invoice counts as paid', s1.has('B1'));

// Guest still owes money.
const s2 = settledRoomStayIds([], [{ id: 'B2', paymentStatus: 'Partially Paid', amountPaid: 500, dueAmount: 1200 }], []);
ok('stay with money due is not paid', !s2.has('B2'));

// Checked out: final invoice decides.
const s3 = settledRoomStayIds([], [{ id: 'B3', paymentStatus: 'Fully Paid', dueAmount: 0, amountPaid: 100 }],
  [{ id: 'INV3', bookingId: 'B3', invoiceStatus: 'Finalized', isPaid: false, paymentStatus: 'Unpaid', totalAmount: 900, amountPaid: 100 }]);
ok('unpaid final invoice keeps the order unpaid', !s3.has('B3'));

const s4 = settledRoomStayIds([], [], [{ id: 'INV4', bookingId: 'B4', invoiceStatus: 'Finalized', isPaid: true, totalAmount: 900, amountPaid: 900 }]);
ok('paid final invoice makes the order paid', s4.has('B4'));

const s5 = settledRoomStayIds([], [], [{ id: 'INV5', bookingId: 'B5', invoiceStatus: 'Superseded', isPaid: true, totalAmount: 900, amountPaid: 900 }]);
ok('superseded invoice is ignored', !s5.has('B5'));

if (failed) { console.error(`${failed} failed`); process.exit(1); }
