import { GuestCheckIn, Booking, Invoice, Room, HotelSettings, PosOrder, WaterBottleRecord } from '@directstay/shared/types/pms';

export interface EditCheckoutModalProps {
  guest: GuestCheckIn;
  rooms: Room[];
  bookings: Booking[];
  checkins: GuestCheckIn[];
  invoices: Invoice[];
  posOrders?: PosOrder[];
  waterBottles?: WaterBottleRecord[];
  hotelSettings?: HotelSettings;
  loggedInUser?: string;
  onUpdateCheckins: (checkins: GuestCheckIn[]) => void;
  onUpdateBookings: (bookings: Booking[]) => void;
  onUpdateInvoices: (invoices: Invoice[]) => void;
  onAddAuditLog?: (action: string, details: string, module?: any) => void;
  onClose: () => void;
}

export interface EditablePaymentRow {
  id: string;
  date: string;
  method: 'Cash' | 'UPI' | 'Card' | 'Bank Transfer';
  paymentType: 'Advance Deposit' | 'Settle Balance' | 'Room Service';
  amount: number | '';
  notes: string;
}
