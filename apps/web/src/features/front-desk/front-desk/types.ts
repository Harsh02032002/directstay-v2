import { CascadeDeleteTarget } from '../../guests/guestCascadeDelete';
import { Room, Booking, GuestCheckIn, Invoice, Expense, Staff, AuditLog, HotelSettings, WaterBottleRecord, PosOrder, PosItem, UserRole, RoomVerification, HotelPolicy, InventoryProduct, InventoryStockMovement, DeletedItemRecord, TravelAgent, AgentCommissionPayment, LostAndFoundItem } from '@directstay/shared/types/pms';

export interface FrontDeskViewProps {
  currentSubTab: string;
  onSelectSubTab: (subTab: string) => void;
  rooms: Room[];
  bookings: Booking[];
  checkins: GuestCheckIn[];
  invoices: Invoice[];
  expenses: Expense[];
  staff: Staff[];
  policies: HotelPolicy[];
  waterBottles: WaterBottleRecord[];
  posOrders?: PosOrder[];
  onUpdatePosOrders?: (orders: PosOrder[]) => void;
  posItems?: PosItem[];
  auditLogs: AuditLog[];
  roomVerifications?: RoomVerification[];
  hotelSettings: HotelSettings;
  currentRole: UserRole;
  loggedInUser?: string;
  selectedBookingForCheckin: Booking | null;
  setSelectedBookingForCheckin: (booking: Booking | null) => void;
  selectedBookingForInvoice: Booking | null;
  setSelectedBookingForInvoice: (booking: Booking | null) => void;
  onUpdateRooms: (rooms: Room[]) => void;
  onUpdateBookings: (bookings: Booking[]) => void;
  onUpdateCheckins: (checkins: GuestCheckIn[]) => void;
  onUpdateInvoices: (invoices: Invoice[]) => void;
  onUpdatePolicies: (policies: HotelPolicy[]) => void;
  onUpdateHotelSettings: (settings: HotelSettings) => void;
  onAddAuditLog: (action: string, details: string) => void;
  onAddRoomVerification?: (verification: RoomVerification) => void;
  onUpdateWaterBottles?: (records: WaterBottleRecord[]) => void;
  inventoryProducts?: InventoryProduct[];
  onUpdateInventoryProducts?: (items: InventoryProduct[]) => void;
  inventoryStockMovements?: InventoryStockMovement[];
  onUpdateInventoryMovements?: (items: InventoryStockMovement[]) => void;
  selectedHotelId?: string;
  deletedItems?: DeletedItemRecord[];
  onMoveToDeletedFolder?: (item: Omit<DeletedItemRecord, 'id' | 'deletedAt' | 'deletedBy'>) => void;
  onRestoreDeletedItem?: (item: DeletedItemRecord) => void;
  onPermanentDelete?: (itemId: string) => void;
  travelAgents?: TravelAgent[];
  agentCommissionPayments?: AgentCommissionPayment[];
  onUpdateTravelAgents?: (agents: TravelAgent[]) => void;
  onUpdateAgentCommissionPayments?: (payments: AgentCommissionPayment[]) => void;
  lostAndFoundItems?: LostAndFoundItem[];
  onUpdateLostAndFoundItems?: (items: LostAndFoundItem[]) => void;
  onCascadeDeleteGuest?: (target: CascadeDeleteTarget) => void;
  /** Opens the Settlement Pending "Settle Now" payment drawer for this stay (ids: booking and/or check-in id). */
  onSettleNow?: (bookingIds: string[]) => void;
}

export type ScreenModel = ReturnType<typeof import('./utils/selectFrontDeskGuests').selectFrontDeskGuests>;
