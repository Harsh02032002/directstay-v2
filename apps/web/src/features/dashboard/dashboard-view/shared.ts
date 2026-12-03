import { Room, Booking, GuestCheckIn, Invoice, UserRole, WaterBottleRecord, Expense, Staff, InventoryProduct, InventoryStockMovement } from '@directstay/shared/types/pms';

export interface DashboardViewProps {
  rooms: Room[];
  bookings: Booking[];
  checkins: GuestCheckIn[];
  invoices: Invoice[];
  expenses?: Expense[];
  staff?: Staff[];
  currentRole: UserRole;
  loggedInUser?: string;
  setActiveTab: (tab: string) => void;
  setSelectedBookingForCheckin?: (booking: Booking | null) => void;
  setSelectedBookingForInvoice?: (booking: Booking | null) => void;
  waterBottles: WaterBottleRecord[];
  onUpdateWaterBottles: (records: WaterBottleRecord[]) => void;
  onUpdateRooms: (rooms: Room[]) => void;
  onUpdateCheckins?: (checkins: GuestCheckIn[]) => void;
  inventoryProducts?: InventoryProduct[];
  onUpdateInventoryProducts?: (items: InventoryProduct[]) => void;
  inventoryStockMovements?: InventoryStockMovement[];
  onUpdateInventoryMovements?: (items: InventoryStockMovement[]) => void;
  selectedHotelId?: string;
  hotelName?: string;
  onAddAuditLog?: (action: string, details: string) => void;
}
