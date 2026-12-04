import { Room, Staff, Booking, HotelSettings, LaundryItemMaster, LaundryOrder, LostAndFoundItem, HousekeepingCleaningLog, AuditLog, UserRole, GuestCheckIn, InventoryProduct, InventoryStockMovement } from '@directstay/shared/types/pms';

export const PREFERRED_CATEGORY_ORDER = ['Deluxe', 'Executive', 'Family Room', 'Family', 'Standard', 'Premium Standard'];
export const normalizeCategory = (cat?: string): string => {
  if (!cat) return 'Standard';
  const trimmed = cat.trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'delux' || lower === 'deluxe' || lower === 'super dilux' || lower === 'super deluxe') return 'Deluxe';
  if (lower === 'premium standard' || lower === 'premium standard room') return 'Premium Standard';
  if (lower === 'executive' || lower === 'executive room' || lower === 'executive suite') return 'Executive';
  if (lower === 'standard' || lower === 'standard room') return 'Standard';
  if (lower === 'family' || lower === 'family room' || lower === 'family suite' || lower === 'familyroom') return 'Family Room';
  return trimmed
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
};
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
