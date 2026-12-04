/**
 * DirectStay PMS — Authoritative Stay, Booking, POS & Checkout Domain Operations (Phase 3)
 *
 * Re-exports modular stay operation services so all callers keep their original import path.
 */
export type { OpHttpResult, ServerCallerCtx, StayOperationDeps } from './stays.repository';
export {
  executeAuthoritativePublicBooking,
  executeAuthoritativeDigitalMenuOrder,
} from './stays.public.service';
export { executeAuthoritativeCheckIn } from './stays.checkin.service';
export {
  executeAuthoritativePosOrder,
  executeAuthoritativePosSettle,
} from './stays.pos.service';
export { executeAuthoritativeCheckoutFinalize } from './stays.checkoutFinalize.service';
export { executeAuthoritativeCheckoutRevise } from './stays.checkoutRevise.service';
export { executeAuthoritativeInvoiceReissue } from './stays.invoiceReissue.service';
