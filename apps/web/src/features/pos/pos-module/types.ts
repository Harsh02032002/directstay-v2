import { BookingRecord, PaymentMethod, PosMenuItem, PosOrderRecord, InventoryItemRecord } from '@directstay/shared/types/hub';
import { type FoodAdvanceBooking, type PosCategory, type PosTableRecord } from '@directstay/shared/types/pms';

export interface PosModuleProps {
  activeSubTab: string;
  /**
   * Set when POS is opened from a room's "Food" button: preselect Room Service for exactly this stay (and room),
   * instead of defaulting to Dine In / the first in-house room. `nonce` changes on every open.
   */
  roomServiceTarget?: { bookingId: string; roomNumber?: string; nonce: number } | null;
  onSubTabChange: (subTab: string) => void;
  menuItems: PosMenuItem[];
  orders: PosOrderRecord[];
  bookings: BookingRecord[];
  hotelId?: string;
  hotelName?: string;
  loggedInUser?: string;
  foodGstRate?: number;
  posAdvanceBookings?: FoodAdvanceBooking[];
  onUpdatePosAdvanceBookings?: (updated: FoodAdvanceBooking[]) => void;
  posCategories?: PosCategory[];
  onUpdatePosCategories?: (updated: PosCategory[]) => void;
  posTables?: PosTableRecord[];
  onUpdatePosTables?: (updated: PosTableRecord[]) => void;
  currentRole?: string;
  onAddAuditLog?: (action: string, details: string) => void;
  onSettlePosOrders?: (
    updates: {
      id: string;
      payments: any[];
      amountPaid: number;
      balanceDue: number;
      paymentStatus: 'Paid' | 'Partially Paid' | 'Unpaid';
      paymentMethod: PaymentMethod;
      paymentSummary: string;
    }[]
  ) => void;
  onCreatePosOrder: (order: PosOrderRecord, postToBookingId?: string) => void;
  onUpdateKotStatus: (orderId: string, nextStatus: PosOrderRecord['kotStatus']) => void;
  onUpdatePosOrder?: (order: PosOrderRecord) => void;
  onDeletePosOrder?: (order: PosOrderRecord) => void;
  onAddMenuItem?: (item: PosMenuItem) => void;
  onUpdateMenuItem?: (item: PosMenuItem) => void;
  onUpdateAllMenuItems?: (items: PosMenuItem[]) => void;
  onDeleteMenuItem?: (itemId: string) => void;
  inventoryItems?: InventoryItemRecord[];
  hotelSettings?: any;
  onUpdateHotelSettings?: (updated: any) => void;
  onRecordStockMovement?: (
    itemId: string,
    type: 'IN' | 'OUT',
    qty: number,
    department: string,
    reason: string
  ) => void;
}

export interface HybridPaymentRow {
  id: string;
  method: 'Cash' | 'UPI' | 'Card' | 'Bank Transfer';
  amount: number | '';
  reference: string;
  cashTendered?: number | '';
  upiUtr?: string;
  upiVerified?: boolean;
  cardNetwork?: string;
  cardLast4?: string;
  cardTerminal?: string;
  bankName?: string;
}

export interface RestaurantTableConfig {
  id?: string;
  tableNumber: string;
  floor: string;
  capacity: number;
  status?: 'Available' | 'Occupied' | 'Reserved' | 'Blocked' | 'Inactive' | string;
  isActive?: boolean;
}

export interface CartLine {
  lineId: string;
  item: PosMenuItem;
  qty: number;
  /** Set ONLY when an authorized user manually overrides the configured portion + add-on selling price. */
  customUnitPrice?: number;
  /** Raw text draft while user is typing/backspacing in the Order ₹ input so clearing doesn't snap back mid-typing. */
  priceDraft?: string;
  overrideReason?: string;
  variant?: string;
  addons?: string[];
  itemNotes?: string;
  itemDiscount?: number;
}
