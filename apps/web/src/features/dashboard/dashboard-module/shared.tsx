import React from 'react';
import { BookingRecord, HousekeepingTask, RoomAsset, RoomBlockRecord } from '@directstay/shared/types/hub';
import { type Booking, type GuestCheckIn, type Invoice, type PosOrder, type Room } from '@directstay/shared/types/pms';
import { KpiDeltaSummary } from '../dashboardMetrics';

export const PREFERRED_CATEGORY_ORDER = ['Deluxe', 'Executive', 'Family Room', 'Family', 'Standard', 'Premium Standard'];
export { normalizeCategory } from '../../../shared/lib/roomCategory';
export interface DashboardModuleProps {
  rooms: RoomAsset[];
  bookings: BookingRecord[];
  tasks: HousekeepingTask[];
  hotelName?: string;
  appRooms?: Room[];
  appBookings?: Booking[];
  appCheckins?: GuestCheckIn[];
  appPosOrders?: PosOrder[];
  appInvoices?: Invoice[];
  roomBlocks?: RoomBlockRecord[];
  hotelSettings?: any;
  onUpdateBookings?: (bookings: Booking[]) => void;
  onUpdateRooms?: (rooms: Room[]) => void;
  onUpdateCheckins?: (checkins: GuestCheckIn[]) => void;
  onChangeRoom?: (
    bookingId: string,
    newRoomNumber: string,
    newRoomRate: number,
    preserveLockedTariff?: boolean
  ) => void;
  onOpenQuickAddBooking: (preselectedRoom?: RoomAsset, bookingMode?: 'reservations' | 'walkin') => void;
  onSelectBooking: (booking: BookingRecord) => void;
  onOpenCheckIn: (booking: BookingRecord) => void;
  onQuickCheckOut: (booking: BookingRecord) => void;
  onOpenRecordPayment: (booking: BookingRecord) => void;
  onOpenInvoice: (booking: BookingRecord, scope: 'Only Booking' | 'Booking + Other Services') => void;
  onOpenRoomTasks: (room: RoomAsset) => void;
  onOpenRoomOrder: (booking: BookingRecord) => void;
  onNavigate: (module: string, subTab?: string) => void;
  onCancelBooking?: (booking: BookingRecord) => void;
}
export function renderDeltaBadge(delta: KpiDeltaSummary): React.ReactNode {
  if (delta.pctChange === null) {
    return (
      <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-500">
        0%
      </span>
    );
  }
  if (delta.direction === 'up') {
    return (
      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
        ↑ {delta.pctChange}%
      </span>
    );
  }
  if (delta.direction === 'down') {
    return (
      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-600 border border-rose-200/70">
        ↓ {delta.pctChange}%
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600">
      0%
    </span>
  );
}
