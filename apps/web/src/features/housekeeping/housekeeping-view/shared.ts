import { Room, Staff, Booking, HotelSettings, LaundryItemMaster, LaundryOrder, LostAndFoundItem, HousekeepingCleaningLog, AuditLog, UserRole, GuestCheckIn, InventoryProduct, InventoryStockMovement } from '@directstay/shared/types/pms';
export { normalizeCategory } from '../../../shared/lib/roomCategory';

export const PREFERRED_CATEGORY_ORDER = ['Deluxe', 'Super Deluxe', 'Executive', 'Executive Suite', 'Family Room', 'Family', 'Standard', 'Premium Standard'];
export interface HousekeepingViewProps {
  rooms: Room[];
  onUpdateRooms: (rooms: Room[]) => void;
  staff: Staff[];
  bookings: Booking[];
  checkins?: GuestCheckIn[];
  onUpdateCheckins?: (checkins: GuestCheckIn[]) => void;
  hotelSettings?: HotelSettings;
  onUpdateHotelSettings?: (settings: HotelSettings) => void;
  laundryItems: LaundryItemMaster[];
  onUpdateLaundryItems: (items: LaundryItemMaster[]) => void;
  laundryOrders: LaundryOrder[];
  onUpdateLaundryOrders: (orders: LaundryOrder[]) => void;
  lostAndFoundItems: LostAndFoundItem[];
  onUpdateLostAndFoundItems: (items: LostAndFoundItem[]) => void;
  cleaningLogs: HousekeepingCleaningLog[];
  onUpdateCleaningLogs: (logs: HousekeepingCleaningLog[]) => void;
  inventoryProducts?: InventoryProduct[];
  onUpdateInventoryProducts?: (items: InventoryProduct[]) => void;
  inventoryStockMovements?: InventoryStockMovement[];
  onUpdateInventoryMovements?: (items: InventoryStockMovement[]) => void;
  selectedHotelId?: string;
  auditLogs: AuditLog[];
  onAddAuditLog: (action: string, details: string) => void;
  currentRole?: UserRole;
  loggedInUser?: string;
  subTab?: string;
  onSelectSubTab?: (tab: 'dashboard' | 'room_cleaning' | 'laundry' | 'lost_found' | 'reports' | 'settings') => void;
}
