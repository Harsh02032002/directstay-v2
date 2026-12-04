import { CascadeDeleteTarget } from '../../guests/guestCascadeDelete';
import { Booking, Room, UserRole, Invoice, WaterBottleRecord, DeletedItemRecord, TravelAgent, GuestCheckIn, PosOrder } from '@directstay/shared/types/pms';

export interface ReservationViewProps {
  bookings: Booking[];
  rooms: Room[];
  checkins?: GuestCheckIn[];
  onUpdateCheckins?: (checkins: GuestCheckIn[]) => void;
  posOrders?: PosOrder[];
  loggedInUser?: string;
  currentRole: UserRole;
  onUpdateBookings: (bookings: Booking[]) => void;
  onUpdateRooms: (rooms: Room[]) => void;
  onCheckIn?: (booking: Booking) => void;
  onCheckOut?: (booking: Booking) => void;
  onOpenCalendar?: () => void;
  hotelSettings?: any;
  invoices?: Invoice[];
  onUpdateInvoices?: (invoices: Invoice[]) => void;
  onAddAuditLog?: (action: string, details: string) => void;
  waterBottles?: WaterBottleRecord[];
  onUpdateWaterBottles?: (records: WaterBottleRecord[]) => void;
  initialPreselectedBooking?: { roomNumber?: string; roomType?: string; checkInDate?: string; checkInTime?: string } | null;
  onClearInitialPreselect?: () => void;
  onMoveToDeletedFolder?: (item: Omit<DeletedItemRecord, 'id' | 'deletedAt' | 'deletedBy'>) => void;
  travelAgents?: TravelAgent[];
  onUpdateTravelAgents?: (agents: TravelAgent[]) => void;
  onCascadeDeleteGuest?: (target: CascadeDeleteTarget) => void;
}

export type ScreenModel = ReturnType<typeof import('./hooks/useReservationPresentation').useReservationPresentation>;
