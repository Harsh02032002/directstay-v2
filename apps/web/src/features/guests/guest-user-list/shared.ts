import { Booking, GuestCheckIn, Room, Invoice } from '@directstay/shared/types/pms';

export interface RegisteredGuest {
  id: string;
  hotelId?: string;
  name: string;
  mobile: string;
  email?: string;
  aadhaarNumber?: string;
  passportNumber?: string;
  nationality?: string;
  city?: string;
  state?: string;
  address?: string;
  companyName?: string;
  gstNumber?: string;
  isVip?: boolean;
  notes?: string;
  totalStays: number;
  totalSpent: number;
  pendingBalance: number;
  lastStayDate?: string;
  lastRoomNumber?: string;
  currentStatus: 'In-House' | 'Upcoming' | 'Past Guest' | 'Registered';
  idVerified: boolean;
  history: Array<{
    id: string;
    type: 'checkin' | 'booking';
    date: string;
    checkOutDate?: string;
    roomNumber: string;
    amount: number;
    status: string;
  }>;
  createdAt: string;
}
export interface GuestUserListViewProps {
  checkins: GuestCheckIn[];
  bookings: Booking[];
  rooms: Room[];
  invoices: Invoice[];
  hotelId: string;
  hotelName?: string;
  initialSubTab?: 'directory' | 'documents';
  onNavigateToCheckIn?: (prefillGuest?: { name: string; mobile: string; aadhaar?: string; address?: string }) => void;
  onNavigateToBooking?: (prefillGuest?: { name: string; mobile: string; aadhaar?: string; address?: string }) => void;
}
