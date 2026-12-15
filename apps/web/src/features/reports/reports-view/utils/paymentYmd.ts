import { normalizePaymentDateYmd } from '@directstay/shared/billing/canonicalPayments';

/** IST day (YYYY-MM-DD) of a payment. Some older payments have no `dateTime` (only date/paidAt), which used to crash the reports. */
export const paymentYmd = (p: any): string =>
  normalizePaymentDateYmd(p?.dateTime || p?.date || p?.paidAt || p?.createdAt || p?.timestamp);
