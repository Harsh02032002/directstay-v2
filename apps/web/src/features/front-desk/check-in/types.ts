import { Booking, GuestCheckIn, Room, UserRole, Staff, HotelSettings, WaterBottleRecord, Invoice, TravelAgent, InventoryProduct, InventoryStockMovement, PosOrder } from '@directstay/shared/types/pms';

export interface CheckInFormViewProps {
  mode?: 'walkin' | 'checkin';
  onSwitchTab?: (tab: 'walkin' | 'checkin' | 'reservations' | 'inhouse') => void;
  bookings: Booking[];
  rooms: Room[];
  checkins: GuestCheckIn[];
  selectedBooking: Booking | null;
  setSelectedBooking: (booking: Booking | null) => void;
  onUpdateBookings: (bookings: Booking[]) => void;
  onUpdateRooms: (rooms: Room[]) => void;
  onUpdateCheckins: (checkins: GuestCheckIn[]) => void;
  invoices?: Invoice[];
  onUpdateInvoices?: (invoices: Invoice[]) => void;
  currentRole: UserRole;
  staff: Staff[];
  onAddAuditLog: (action: string, details: string) => void;
  hotelSettings: HotelSettings;
  onUpdateHotelSettings: (settings: HotelSettings) => void;
  loggedInUser?: string;
  waterBottles?: WaterBottleRecord[];
  onUpdateWaterBottles?: (records: WaterBottleRecord[]) => void;
  posOrders?: PosOrder[];
  inventoryProducts?: InventoryProduct[];
  onUpdateInventoryProducts?: (prods: InventoryProduct[]) => void;
  inventoryStockMovements?: InventoryStockMovement[];
  onUpdateInventoryMovements?: (movements: InventoryStockMovement[]) => void;
  travelAgents?: TravelAgent[];
  onUpdateTravelAgents?: (agents: TravelAgent[]) => void;
  initialEditCheckIn?: GuestCheckIn | null;
  initialViewOnly?: boolean;
  onClearInitialEditCheckIn?: () => void;
  onBackToInHouse?: () => void;
}

export type ScreenModel = ReturnType<typeof import('./utils/createRegistrationPrintActions').createRegistrationPrintActions>;
