import { settledRoomStayIds, hydrateOpsFinanceStaff } from '../../apps/web/src/app/integrated-hub/mappers/hydrateOpsFinanceStaff';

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

// The POS card of a room order paid with the room bill shows no Due amount (and so no Settle button).
{
  let posOrders: any[] = [];
  const ctx: any = new Proxy(
    {
      mappedRooms: [], currentRole: 'Admin', billSettings: {},
      appBookings: [{ id: 'B6', paymentStatus: 'Fully Paid', amountPaid: 7560, dueAmount: 0 }],
      appCheckins: [{ id: 'B6', status: 'Checked Out' }],
      appInvoices: [{ id: 'INV6', bookingId: 'B6', invoiceStatus: 'Finalized', isPaid: true, paymentStatus: 'Paid', totalAmount: 7560, amountPaid: 7560 }],
      appPosOrders: [
        { id: 'P6', hotelId: 'h', bookingId: 'B6', roomNumber: '801', orderType: 'Room Service', paymentMethod: 'Room Charge', paymentStatus: 'Unpaid', grandTotal: 420, totalAmount: 420, amountPaid: 0, balanceDue: 420, items: [] },
        { id: 'P7', hotelId: 'h', bookingId: 'B7', roomNumber: '802', orderType: 'Room Service', paymentMethod: 'Room Charge', paymentStatus: 'Unpaid', grandTotal: 300, totalAmount: 300, amountPaid: 0, balanceDue: 300, items: [] },
      ],
      setPosOrders: (v: any[]) => { posOrders = v; },
    },
    { get: (t: any, k: string) => (k in t ? t[k] : k.startsWith('set') ? () => {} : k.startsWith('app') ? [] : undefined) },
  );
  hydrateOpsFinanceStaff(ctx);
  const p6 = posOrders.find((o) => o.id === 'P6');
  const p7 = posOrders.find((o) => o.id === 'P7');
  ok('room order paid with the room bill: Paid, nothing due', p6?.paymentStatus === 'Paid' && p6?.balanceDue === 0 && p6?.amountPaid === 420);
  ok('room order of an unsettled stay keeps its due', p7?.paymentStatus !== 'Paid' && p7?.balanceDue === 300);
}

if (failed) { console.error(`${failed} failed`); process.exit(1); }
