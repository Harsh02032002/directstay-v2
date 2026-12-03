import { Booking, GuestCheckIn, Room, Staff, Invoice, HotelSettings, DeletedItemRecord, PosOrder, WaterBottleRecord } from '@directstay/shared/types/pms';

export interface TodayBookingsViewProps {
  rooms: Room[];
  bookings: Booking[];
  checkins: GuestCheckIn[];
  staff: Staff[];
  invoices?: Invoice[];
  posOrders?: PosOrder[];
  waterBottles?: WaterBottleRecord[];
  hotelSettings?: HotelSettings;
  onUpdateHotelSettings?: (settings: HotelSettings) => void;
  onCheckIn: (booking: Booking) => void;
  onCheckOut: (booking: Booking) => void;
  onUpdateBookings?: (bookings: Booking[]) => void;
  onUpdateCheckins?: (checkins: GuestCheckIn[]) => void;
  onUpdateRooms?: (rooms: Room[]) => void;
  onUpdateInvoices?: (invoices: Invoice[]) => void;
  onAddAuditLog?: (action: string, details: string) => void;
  onMoveToDeletedFolder?: (item: Omit<DeletedItemRecord, 'id' | 'deletedAt' | 'deletedBy'>) => void;
}

export type ScreenModel = ReturnType<typeof import('./utils/createRoomUpgradeActions').createRoomUpgradeActions>;
