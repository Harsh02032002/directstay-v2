/** The minimal state the v1 regression tests expect (shared by the MongoDB and MySQL seeders). Test data only. */
import crypto from 'node:crypto';

const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');

export function seedState() {
  return {
    superAdminPass: sha256(process.env.TEST_SUPERADMIN_PASSWORD || 'admin123'),
    // A hotel admin for tests that need a real hotel session (test-invoice-numbering "other hotel" admin,
    // test-finance-e2e, verify-ota-complete). Throw-away test data only.
    hotels: [
      {
        id: 'hotel-ci-admin',
        name: 'CI Test Hotel',
        city: 'Jaipur',
        username: process.env.TEST_HOTEL_ADMIN_USER || 'Harsh',
        password: sha256(process.env.TEST_HOTEL_ADMIN_PASSWORD || '123456'),
        status: 'Approved',
        subscriptionPlan: 'Yearly',
        subscriptionStatus: 'Active',
        subscriptionStartDate: '2026-01-01',
        subscriptionEndDate: '2099-12-31',
        isGstEnabled: true,
        defaultGstRate: 12,
        foodGstRate: 5,
      },
    ],
    // Historical invoices in the old "INV/<n>/<FY>" format: test-invoice-numbering checks they are never
    // renumbered or removed by the new numbering engine. Same shapes as real v1 data (and as the fixtures in
    // that test): a food bill issued apart from the room bill is `isSeparateInvoice`, otherwise the
    // one-invoice-per-booking rule (deduplicateInvoicesByBooking) would rightly fold it into the room invoice.
    invoices: [
      { id: 'INV-STAY-CI-HIST-1', hotelId: 'hotel-ci-admin', invoiceNumber: 'INV/1/2026-27', bookingId: 'bk-ci-hist-1', guestName: 'Historic Guest 1', totalAmount: 1120, invoiceStatus: 'Superseded', isSuperseded: true, isWithoutGst: false, date: '2026-04-05' },
      { id: 'INV-STAY-CI-HIST-2', hotelId: 'hotel-ci-admin', invoiceNumber: 'INV/2/2026-27', bookingId: 'bk-ci-hist-2', guestName: 'Historic Guest 2', totalAmount: 2240, invoiceStatus: 'Superseded', isSuperseded: true, isWithoutGst: false, date: '2026-04-06' },
      { id: 'INV-SEP-CI-FOOD-2', hotelId: 'hotel-ci-admin', invoiceNumber: 'INV/2/2026-27-F', bookingId: 'bk-ci-hist-2', guestName: 'Historic Guest 2', totalAmount: 315, invoiceStatus: 'Finalized', isSeparateInvoice: true, isWithoutGst: false, date: '2026-04-06' },
      { id: 'CN-CI-HIST-2', hotelId: 'hotel-ci-admin', invoiceNumber: 'CN/INV/2/2026-27', bookingId: 'bk-ci-hist-2', guestName: 'Historic Guest 2', totalAmount: -2240, isCreditNote: true, invoiceType: 'Credit Note', date: '2026-04-07' },
    ],
    rooms: [
      { id: 'room-ci-101', hotelId: 'hotel-ci-admin', roomNumber: '101', roomType: 'Deluxe', category: 'Deluxe', price: 3000, status: 'Available', floor: '1' },
      { id: 'room-ci-102', hotelId: 'hotel-ci-admin', roomNumber: '102', roomType: 'Deluxe', category: 'Deluxe', price: 3000, status: 'Available', floor: '1' },
    ],
    ...(process.env.TEST_MYSQL_PARITY === '1' ? {
      posItems: [{ id: 'parity-menu-item', hotelId: 'hotel-ci-admin', name: 'Test tea', price: 50, category: 'Beverages', isAvailable: true }],
    } : {}),
    _stateRevision: 1,
  };
}
