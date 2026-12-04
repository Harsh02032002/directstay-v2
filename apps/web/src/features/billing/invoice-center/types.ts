import { BookingRecord, InvoiceRecord, InvoiceScope } from '@directstay/shared/types/hub';
import { BillSettings } from '@directstay/shared/billing/billCalculator';

export interface InvoiceModuleProps {
  activeSubTab: string;
  onSubTabChange: (subTab: string) => void;
  invoices: InvoiceRecord[];
  appInvoices?: Record<string, any>[];
  bookings: BookingRecord[];
  billSettings?: BillSettings;
  hotelSettings?: Record<string, any>;
  appBookings?: Record<string, any>[];
  appCheckins?: Record<string, any>[];
  posOrders?: Record<string, any>[];
  laundryOrders?: Record<string, any>[];
  waterBottles?: Record<string, any>[];
  rooms?: Record<string, any>[];
  onOpenInvoiceModal: (
    booking: BookingRecord,
    scope: InvoiceScope,
    invoiceRecord?: InvoiceRecord
  ) => void;
  onOpenRecordPayment: (booking: BookingRecord) => void;
  onCreateSeparateInvoice?: (
    booking: BookingRecord,
    scope: InvoiceScope,
    withGst: boolean,
    gstRate: number,
    confirmedRefundAmount?: number
  ) => void;
  /** Opens the Edit Invoice popup (Room Bill / Food Bill / Combined Bill, split or not). */
  onEditInvoice?: (invoice: InvoiceRecord) => void;
}
