import { Invoice, GuestCheckIn, Booking, UserRole, Room, HotelSettings } from '@directstay/shared/types/pms';

export interface InvoiceViewProps {
  invoices: Invoice[];
  bookings: Booking[];
  checkins: GuestCheckIn[];
  rooms: Room[];
  posOrders?: any[];
  currentRole: UserRole;
  hotelSettings?: HotelSettings;
  onUpdateHotelSettings?: (updated: HotelSettings) => void;
  selectedBookingForInvoice: Booking | null;
  setSelectedBookingForInvoice: (booking: Booking | null) => void;
  onUpdateInvoices: (invoices: Invoice[]) => void;
  onUpdateCheckins: (checkins: GuestCheckIn[]) => void;
  onUpdateRooms: (rooms: Room[]) => void;
  onUpdateBookings: (bookings: Booking[]) => void;
  onAddAuditLog: (action: string, details: string) => void;
}

export type ScreenModel = ReturnType<typeof import('./utils/createBookingInvoiceActions').createBookingInvoiceActions>;
