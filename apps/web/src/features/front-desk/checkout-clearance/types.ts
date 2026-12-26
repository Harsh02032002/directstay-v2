import type { CheckoutGuestEdits } from '@directstay/shared/billing/checkoutGuestEdits';
import { BookingRecord, InvoiceRecord, OtherServiceItem, PaymentMethod } from '@directstay/shared/types/hub';
import { BillSettings } from '@directstay/shared/billing/billCalculator';

export interface CheckoutClearanceModalProps {
  booking: BookingRecord | null;
  hotelId?: string;
  paymentModes?: any[];
  existingInvoice?: InvoiceRecord | null;
  allInvoices?: InvoiceRecord[];
  billSettings?: BillSettings;
  rawBooking?: Record<string, any> | null;
  rawCheckin?: Record<string, any> | null;
  posOrders?: Record<string, any>[];
  laundryOrders?: Record<string, any>[];
  waterBottles?: Record<string, any>[];
  waterBottleEnabled?: boolean;
  rooms?: Record<string, any>[];
  /** Logged-in role: changing the rate of nights already on the stay needs Admin / Owner / Manager. */
  currentRole?: string;
  onClose: () => void;
  onPreviewInvoice: (booking: BookingRecord) => void;
  onCompleteFinalCheckout: (payload: {
    bookingId: string;
    addedServices: OtherServiceItem[];
    updatedDiscount: number;
    billableNightsOverride?: number;
    withGst: boolean;
    roomRateIncludesGst?: boolean;
    updatedGstRate: number;
    paymentsToRecord: Array<{ amount: number; method: PaymentMethod; referenceNo: string; notes: string }>;
    refundAmount: number;
    isFoodRoomSplitSettled?: boolean;
    /** Check-out date picked on the screen (printed on the bill; nights follow it). */
    checkOutDate?: string;
    /** Guest details corrected on the screen (printed on the bill). */
    guestEdits?: CheckoutGuestEdits;
  }) => void;
  onRegisterLostFound?: (item: {
    itemName: string;
    category: string;
    description?: string;
    roomNumber: string;
    bookingId: string;
    guestName: string;
    guestMobile?: string;
    storageLocation?: string;
  }) => void;
}
