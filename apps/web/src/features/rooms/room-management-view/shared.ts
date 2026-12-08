import { Room, UserRole, Booking, HotelSettings, AuditLog } from '@directstay/shared/types/pms';

export interface RoomManagementViewProps {
  rooms: Room[];
  currentRole: UserRole;
  onUpdateRooms: (rooms: Room[]) => void;
  maxRoomsLimit?: number;
  packageName?: string;
  bookings?: Booking[];
  onUpdateBookings?: (bookings: Booking[]) => void;
  hotelSettings?: HotelSettings;
  onUpdateHotelSettings?: (settings: HotelSettings) => void;
  auditLogs?: AuditLog[];
  onAddAuditLog?: (action: string, details: string) => void;
  initialSubTab?: string;
  activeSubTab?: string;
  onSubTabChange?: (sub: string) => void;
}
export const PREFERRED_CATEGORY_ORDER = ['Deluxe', 'Super Deluxe', 'Executive', 'Executive Suite', 'Family Room', 'Family', 'Standard', 'Premium Standard'];
export const STANDARD_BED_TYPES = [
  'King Size Bed',
  'Queen Size Bed',
  'Double Bed',
  'Twin Beds',
  'Single Bed',
  'Suite Bedding',
] as const;
export const getHotelCategoriesStorageKey = (hotelId?: string): string =>
  `directstay_room_categories:${String(hotelId || 'hotel-1').trim() || 'hotel-1'}`;
export interface CategoryConfig {
  name: string;
  rate: number;
  baseOcc: number;
  maxOcc: number;
  extra: number;
  bedType?: string;
  defaultAmenities?: string[];
}
export interface AmenityItem {
  id: string;
  name: string;
  iconName: string;
  category: string;
  description: string;
}
export type RoomCreationMode = 'single' | 'range' | 'bulk';
