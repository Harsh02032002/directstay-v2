import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PosOrderRecord } from '../types/hub';
import {
  buildPosDailySalesReport,
  posOrderIstDay,
  posOrderIstTime,
  renderPosDailySalesReportHtml,
} from './dailySalesReport';

const order = (o: Partial<PosOrderRecord>): PosOrderRecord =>
  ({
    id: o.orderNumber,
    orderType: 'Dine In',
    customerName: '',
    customerPhone: '',
    items: [],
    subtotal: 0,
    discount: 0,
    taxAmount: 0,
    grandTotal: 0,
    paymentMethod: 'Cash',
    paymentStatus: 'Paid',
    kotStatus: 'Served',
    dateTime: '2026-12-26 13:00',
    ...o,
  }) as PosOrderRecord;

test('order day and time: India local text as stored, UTC converted to India time', () => {
  assert.equal(posOrderIstDay('2026-12-26 23:50'), '2026-12-26');
  assert.equal(posOrderIstDay('2026-12-25T20:10:00.000Z'), '2026-12-26'); // 01:40 on 26 Dec in India
  assert.equal(posOrderIstDay('2026-12-26T10:00:00.000Z'), '2026-12-26');
  assert.equal(posOrderIstDay(''), '');
  assert.equal(posOrderIstTime('2026-12-25T20:10:00.000Z'), '01:40');
  assert.equal(posOrderIstTime('2026-12-26 13:05'), '13:05');
});

test('daily report: totals, payment modes, room bill, due, cancelled and held', () => {
  const orders = [
    order({
      orderNumber: 'POS-1',
      subtotal: 500,
      discount: 50,
      taxAmount: 22.5,
      grandTotal: 472.5,
      paymentMethod: 'Cash',
      paymentStatus: 'Paid',
      waiterName: 'Ravi',
      items: [
        { itemId: 'm1', name: 'Paneer Tikka', qty: 2, price: 200, total: 400 },
        { itemId: 'm2', name: 'Tea', qty: 2, price: 50, total: 100 },
      ],
    }),
    order({
      orderNumber: 'POS-2',
      orderType: 'Takeaway',
      subtotal: 300,
      taxAmount: 15,
      grandTotal: 315,
      paymentStatus: 'Paid',
      payments: [
        { id: 'p1', method: 'UPI', amount: 200, time: '2026-12-26 13:05', staff: 'Asha', upiUtr: '612345678901' },
        { id: 'p2', method: 'Cash', amount: 115, time: '', staff: '' },
      ],
      items: [{ itemId: 'm1', name: 'Paneer Tikka', qty: 1, price: 300, total: 300 }],
    }),
    order({
      orderNumber: 'POS-3',
      orderType: 'Room Service',
      roomNumber: '102',
      subtotal: 100,
      taxAmount: 5,
      grandTotal: 105,
      paymentMethod: 'Room Charge',
      paymentStatus: 'Unpaid (Room Folio)',
      items: [{ itemId: 'm2', name: 'Tea', qty: 2, price: 50, total: 100 }],
    }),
    order({
      orderNumber: 'QR-2026-0001',
      dateTime: '2026-12-25T20:10:00.000Z',
      subtotal: 200,
      taxAmount: 10,
      grandTotal: 210,
      paymentStatus: 'Unpaid',
      items: [{ itemId: 'm3', name: 'Coffee', category: 'Beverages', qty: 2, price: 100, total: 200 }],
    }),
    order({
      orderNumber: 'POS-4',
      subtotal: 400,
      grandTotal: 420,
      taxAmount: 20,
      paymentStatus: 'Partially Paid',
      payments: [{ id: 'p3', method: 'Card', amount: 100, time: '', staff: '' }],
      balanceDue: 320,
    }),
    order({ orderNumber: 'POS-5', grandTotal: 999, kotStatus: 'Cancelled', refundAmount: 999 }),
    order({ orderNumber: 'POS-6', grandTotal: 50, isHeld: true }),
    order({ orderNumber: 'POS-OLD', grandTotal: 700, dateTime: '2026-12-25 22:00' }),
  ];
  const r = buildPosDailySalesReport({
    orders,
    day: '2026-12-26',
    menuItems: [
      { id: 'm1', category: 'Starters' },
      { id: 'm2', category: 'Beverages' },
    ],
  });
  assert.equal(r.orderCount, 5);
  assert.equal(r.subtotal, 1500);
  assert.equal(r.discount, 50);
  assert.equal(r.tax, 72.5);
  assert.equal(r.cgst + r.sgst, 72.5);
  assert.equal(r.netSales, 1522.5);
  assert.equal(r.averageBill, 304.5);
  assert.deepEqual(
    r.payments.map((p) => [p.label, p.amount]),
    [
      ['Cash', 587.5],
      ['UPI', 200],
      ['Card', 100],
    ]
  );
  assert.equal(r.collected, 887.5);
  assert.deepEqual([r.roomFolio.count, r.roomFolio.amount], [1, 105]);
  assert.deepEqual([r.due.count, r.due.amount], [2, 530]); // QR order 210 + POS-4 balance 320
  assert.equal(r.collected + r.roomFolio.amount + r.due.amount, r.netSales);
  assert.deepEqual([r.qrOrders.count, r.qrOrders.amount], [1, 210]);
  assert.deepEqual([r.cancelled.count, r.cancelled.amount, r.cancelled.refunded], [1, 999, 999]);
  assert.equal(r.heldCount, 1);
  assert.deepEqual(
    r.items.map((i) => [i.label, i.qty, i.amount]),
    [
      ['Paneer Tikka', 3, 700],
      ['Coffee', 2, 200],
      ['Tea', 4, 200],
    ]
  );
  assert.deepEqual(
    r.categories.map((c) => [c.label, c.amount]),
    [
      ['Starters', 700],
      ['Beverages', 400],
    ]
  );
  const qr = r.orders[0];
  assert.deepEqual(
    [qr.orderNumber, qr.day, qr.time, qr.orderType, qr.place, qr.amount, qr.paid, qr.due, qr.payment, qr.qr],
    ['QR-2026-0001', '2026-12-26', '01:40', 'Dine In', '', 210, 0, 210, 'Unpaid', true]
  );
  assert.deepEqual(qr.items, [{ name: 'Coffee', detail: '', qty: 2, rate: 100, discount: 0, amount: 200, notes: '' }]);
  assert.equal(r.waiters[0].label, 'Ravi');
});

test('bill-wise rows: every detail of each bill, and the money splits add up', () => {
  const orders = [
    order({
      orderNumber: 'B1',
      dateTime: '2026-12-26 12:30',
      tableNumber: '4',
      pax: 3,
      customerName: 'Amit',
      customerPhone: '9876500000',
      waiterName: 'Ravi',
      subtotal: 500,
      discount: 50,
      taxAmount: 22.5,
      grandTotal: 472.5,
      gstRate: 5,
      instructions: 'Less spicy',
      discountMeta: { type: 'percent', value: 10, amount: 50, reason: 'Regular guest', by: 'Admin', at: '' },
      paymentStatus: 'Paid',
      payments: [
        { id: 'p1', method: 'UPI', amount: 300, time: '2026-12-26 12:55', staff: 'Asha', upiUtr: '612345678901' },
        { id: 'p2', method: 'Cash', amount: 172.5, time: '2026-12-26 12:56', staff: 'Asha' },
      ],
      items: [
        { itemId: 'm1', name: 'Paneer Tikka', variant: 'Full', addons: ['Extra cheese'], qty: 2, price: 200, total: 400, itemNotes: 'Well done' },
        { itemId: 'm2', name: 'Tea', qty: 2, price: 50, total: 100 },
      ],
    }),
    order({
      orderNumber: 'B2',
      dateTime: '2026-12-26 14:00',
      orderType: 'Room Service',
      roomNumber: '102',
      subtotal: 100,
      taxAmount: 0,
      grandTotal: 100,
      isWithoutGst: true,
      paymentMethod: 'Room Charge',
      paymentStatus: 'Unpaid (Room Folio)',
      items: [{ itemId: 'm2', name: 'Tea', qty: 2, price: 50, total: 100 }],
    }),
    order({
      orderNumber: 'B3',
      dateTime: '2026-12-26 15:00',
      orderType: 'Takeaway',
      subtotal: 400,
      taxAmount: 20,
      grandTotal: 420,
      paymentStatus: 'Partially Paid',
      payments: [{ id: 'p3', method: 'Card', amount: 100, time: '', staff: '', cardNetwork: 'Visa', cardLast4: '4242' }],
      balanceDue: 320,
      items: [{ itemId: 'm3', name: 'Thali', qty: 2, price: 200, total: 400 }],
    }),
  ];
  const r = buildPosDailySalesReport({ orders, day: '2026-12-26' });
  const [b1, b2, b3] = r.orders;
  assert.deepEqual(
    [b1.place, b1.customer, b1.phone, b1.waiter, b1.pax, b1.subtotal, b1.discount, b1.tax, b1.gstRate, b1.amount, b1.billCategory, b1.itemQty],
    ['Table 4', 'Amit', '9876500000', 'Ravi', 3, 500, 50, 22.5, 5, 472.5, 'With GST', 4]
  );
  assert.deepEqual(b1.items[0], { name: 'Paneer Tikka', detail: 'Full · Extra cheese', qty: 2, rate: 200, discount: 0, amount: 400, notes: 'Well done' });
  assert.deepEqual([b1.cash, b1.online, b1.roomBill, b1.due], [172.5, 300, 0, 0]);
  assert.deepEqual(b1.paymentLines[0], { method: 'UPI', amount: 300, reference: '612345678901', time: '12:55', staff: 'Asha' });
  assert.deepEqual([b1.notes, b1.discountReason, b1.payment], ['Less spicy', 'Regular guest', 'UPI + Cash']);
  assert.deepEqual([b2.place, b2.billCategory, b2.roomBill, b2.cash, b2.online, b2.due, b2.payment], ['Room 102', 'Without GST', 100, 0, 0, 0, 'Room 102 bill']);
  assert.deepEqual([b3.online, b3.due, b3.paymentLines[0].reference], [100, 320, 'Visa ••4242']);
  // Every rupee of every bill is in exactly one of cash / online / room bill / due.
  for (const b of r.orders) assert.equal(Math.round((b.cash + b.online + b.roomBill + b.due) * 100) / 100, b.amount);

  const a4 = renderPosDailySalesReportHtml(r, { hotelName: 'H' });
  assert.match(a4, /size:A4 landscape/);
  assert.match(a4, /Bills \(3\)/);
  assert.match(a4, /Paneer Tikka \(Full · Extra cheese\) ×2 @ ₹200\.00/);
  assert.match(a4, /Total \(3 bills\)/);
  const roll = renderPosDailySalesReportHtml(r, { hotelName: 'H', thermal: true });
  assert.match(roll, /B1 · 12:30/);
  assert.match(roll, /Due ₹320\.00/);
});

test('empty day gives zeros, and both print layouts render', () => {
  const r = buildPosDailySalesReport({ orders: [], day: '2026-12-27' });
  assert.equal(r.orderCount, 0);
  assert.equal(r.averageBill, 0);
  const a4 = renderPosDailySalesReportHtml(r, { hotelName: 'Hotel <Test>' });
  assert.match(a4, /size:A4/);
  assert.match(a4, /Hotel &lt;Test&gt;/);
  assert.match(a4, /27 Dec 2026/);
  const roll = renderPosDailySalesReportHtml(r, { hotelName: 'X', thermal: true });
  assert.match(roll, /width:72mm/);
  assert.match(roll, /NET SALES/);
});

test('order type tab: only that kind of order, everything else unchanged', async () => {
  const { countPosOrdersByType } = await import('./dailySalesReport');
  const orders = [
    order({ orderNumber: 'D1', orderType: 'Dine In', tableNumber: '4', grandTotal: 300, paymentStatus: 'Paid', paymentMethod: 'UPI' }),
    order({ orderNumber: 'D2', orderType: 'Dine In', grandTotal: 200, paymentStatus: 'Unpaid' }),
    order({ orderNumber: 'T1', orderType: 'Takeaway', grandTotal: 150, paymentStatus: 'Paid', paymentMethod: 'Cash' }),
    order({ orderNumber: 'R1', orderType: 'Room Service', roomNumber: '301', grandTotal: 130.2, paymentMethod: 'Room Charge', paymentStatus: 'Unpaid (Room Folio)' }),
    order({ orderNumber: 'R2', orderType: 'Room Service', grandTotal: 99, kotStatus: 'Cancelled' }),
  ];
  const dine = buildPosDailySalesReport({ orders, day: '2026-12-26', orderType: 'Dine In' });
  assert.equal(dine.orderType, 'Dine In');
  assert.deepEqual([dine.orderCount, dine.netSales, dine.collected, dine.due.amount, dine.roomFolio.amount], [2, 500, 300, 200, 0]);
  assert.deepEqual(dine.orders.map((o) => o.orderNumber), ['D1', 'D2']);
  const take = buildPosDailySalesReport({ orders, day: '2026-12-26', orderType: 'Takeaway' });
  assert.deepEqual([take.orderCount, take.netSales, take.payments[0].label], [1, 150, 'Cash']);
  const room = buildPosDailySalesReport({ orders, day: '2026-12-26', orderType: 'Room Service' });
  assert.deepEqual([room.orderCount, room.netSales, room.roomFolio.amount, room.cancelled.count], [1, 130.2, 130.2, 1]);
  const all = buildPosDailySalesReport({ orders, day: '2026-12-26' });
  assert.equal(all.orderType, undefined);
  assert.equal(all.netSales, dine.netSales + take.netSales + room.netSales);
  assert.deepEqual(countPosOrdersByType(orders, '2026-12-26'), { 'Dine In': 2, Takeaway: 1, 'Room Service': 1 });
  assert.match(renderPosDailySalesReportHtml(room, { hotelName: 'H' }), /Room Service only/);
});
