import { Room, Booking, GuestCheckIn } from '@directstay/shared/types/pms';
import type { BookingRecord, RoomBlockRecord } from '@directstay/shared/types/hub';
import type { HotelSettings } from '@directstay/shared/types/pms';

export interface CalendarBookingViewProps {
  rooms: Room[];
  bookings: Booking[];
  checkins?: GuestCheckIn[];
  hotelSettings?: HotelSettings;
  roomBlocks?: RoomBlockRecord[];
  hubBookings?: BookingRecord[];
  currentRole?: string;
  loggedInUser?: string;
  autoMarkDirtyOnCheckout?: boolean;
  allowBackDatedCheckIn?: boolean;
  setActiveTab?: (tab: string) => void;
  setFrontDeskSubTab?: (sub: string) => void;
  onUpdateBookings: (bookings: Booking[]) => void;
  onUpdateRooms: (rooms: Room[]) => void;
  onUpdateCheckins?: (checkins: GuestCheckIn[]) => void;
  onAddAuditLog?: (action: string, details: string) => void;
  onOpenAdvanceBooking?: (prefill: { roomNumber: string; roomType: string; date: string }) => void;
  onSelectHubBooking?: (booking: BookingRecord) => void;
  onOpenCheckInHub?: (booking: BookingRecord) => void;
  onOpenCheckOutHub?: (booking: BookingRecord) => void;
  onCancelOrNoShowHub?: (
    bookingId: string,
    mode: 'Cancelled' | 'No-Show',
    refundAmount: number,
    reason: string
  ) => void;
}

export interface PriceOverrideEntry {
  id: string;
  category: string;
  fromDate: string;
  toDate: string;
  roomOnlyPrice: number;
  cpPrice?: number;
  mapPrice?: number;
  apPrice?: number;
  label?: string;
}

export interface PendingDropMove {
  booking: Booking;
  sourceRoomNumber: string;
  targetRoom: Room;
  newCheckInDate: string;
  newCheckOutDate: string;
  nights: number;
}

export interface TimelineBarItem {
  booking: Booking;
  startColIdx: number;
  spanCols: number;
  startsBeforeMonth: boolean;
  endsAfterMonth: boolean;
  barStatus: 'checked_in' | 'due_out' | 'confirmed' | 'checked_out';
}

export type CalendarBookingModel = ReturnType<typeof import('./utils/createCalendarCheckoutActions').createCalendarCheckoutActions>;
