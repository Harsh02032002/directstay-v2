import { PosItem, PosOrder, Room, Booking, GuestCheckIn, InventoryProduct, InventoryStockMovement, Staff, AuditLog, PosCategory, HotelSettings, FoodAdvanceBooking } from '@directstay/shared/types/pms';

export interface ExtendedCartItem {
  cartId: string;
  item: PosItem;
  quantity: number;
  selectedVariant?: string;
  selectedAddons?: string[];
  selectedModifiers?: string[];
  itemNotes?: string;
  unitPrice: number;
  totalPrice: number;
}

export interface PosViewProps {
  items: PosItem[];
  onUpdateItems: (items: PosItem[]) => void;
  orders: PosOrder[];
  onUpdateOrders: (orders: PosOrder[]) => void;
  rooms: Room[];
  bookings?: Booking[];
  checkins: GuestCheckIn[];
  onUpdateCheckins?: (checkins: GuestCheckIn[]) => void;
  inventoryProducts?: InventoryProduct[];
  onUpdateInventoryProducts?: (products: InventoryProduct[]) => void;
  inventoryStockMovements?: InventoryStockMovement[];
  onUpdateInventoryMovements?: (movements: InventoryStockMovement[]) => void;
  posAdvanceBookings?: FoodAdvanceBooking[];
  onUpdatePosAdvanceBookings?: (bookings: FoodAdvanceBooking[]) => void;
  categories?: PosCategory[];
  onUpdateCategories?: (categories: PosCategory[]) => void;
  selectedHotelId: string;
  hotelName?: string;
  hotelSettings?: HotelSettings;
  currentSubTab?: string;
  onSelectSubTab?: (subTab: string) => void;
  staff?: Staff[];
  auditLogs?: AuditLog[];
  onAddAuditLog?: (action: string, details: string) => void;
}
