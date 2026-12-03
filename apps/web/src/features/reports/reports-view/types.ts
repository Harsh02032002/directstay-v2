import { Room, Booking, GuestCheckIn, Invoice, Expense, WaterBottleRecord, HotelSettings, PosOrder, PosItem, CashHandover, Staff } from '@directstay/shared/types/pms';

export interface ReportsViewProps {
  rooms: Room[];
  bookings: Booking[];
  checkins: GuestCheckIn[];
  invoices: Invoice[];
  expenses: Expense[];
  waterBottles?: WaterBottleRecord[];
  hotelSettings?: HotelSettings;
  posOrders?: PosOrder[];
  posItems?: PosItem[];
  handovers?: CashHandover[];
  staff?: Staff[];
  currentSubTab?: string;
  onSelectSubTab?: (tab: string) => void;
  onUpdateHotelSettings?: (settings: HotelSettings) => void;
  onUpdateInvoices?: (invoices: Invoice[]) => void;
  onUpdateBookings?: (bookings: Booking[]) => void;
  onAddAuditLog?: (action: string, details: string, module?: any) => void;
  onEditCheckout?: (guest: GuestCheckIn) => void;
}

export type ReportType = 'dailyCollectionSheet' | 'cashReport' | 'nightAudit' | 'pendingReport' | 'otaReport' | 'gstReport' | 'revenueReport' | 'sarai' | 'waterLogs';
