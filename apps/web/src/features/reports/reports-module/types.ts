import { BookingRecord, HousekeepingTask, InvoiceRecord, OtaChannelRecord, RoomAsset, WaterBottleLogEntry } from '@directstay/shared/types/hub';
import { type GuestCheckIn, type PosItem, type PosOrder, type Room } from '@directstay/shared/types/pms';

export interface ReportsModuleProps {
  activeSubTab: string;
  onSubTabChange: (subTab: string) => void;
  bookings: BookingRecord[];
  invoices: InvoiceRecord[];
  otaChannels: OtaChannelRecord[];
  waterLogs: WaterBottleLogEntry[];
  tasks?: HousekeepingTask[];
  rooms?: RoomAsset[];
  /** Raw app records used for Night Audit tariff & food price deviation register */
  appCheckins?: GuestCheckIn[];
  appBookings?: any[];
  appInvoices?: any[];
  appExpenses?: any[];
  appOwnerPayments?: any[];
  appHandovers?: any[];
  appDailyClosings?: any[];
  appWaterBottles?: any[];
  appLaundryOrders?: any[];
  appPosOrders?: PosOrder[];
  appPosItems?: PosItem[];
  appPosAdvanceBookings?: any[];
  appRooms?: Room[];
  appStaff?: any[];
  hotelSettings?: any;
  /** Property + user scope for per-user Favourite Reports */
  hotelId?: string;
  userKey?: string;
  /** Opens an existing PMS module / sub-tab (Stay Overview, Room Status, Financial Hub...) */
  onNavigateModule?: (tab: string, subTab?: string) => void;
  onOpenRecordPayment: (booking: BookingRecord) => void;
}
