import { CascadeDeleteTarget } from '../../guests/guestCascadeDelete';
import { AssetGroup, BookedCategoryRequirement, BookingRecord, GuestPerson, HousekeepingTask, RoomAsset, WaterBottleLogEntry } from '@directstay/shared/types/hub';
import type { GuestCheckIn } from '@directstay/shared/types/pms';
import { BillSettings } from '@directstay/shared/billing/billCalculator';

export interface FrontDeskModuleProps {
  activeSubTab: string;
  onSubTabChange: (subTab: string) => void;
  rooms: RoomAsset[];
  assetGroups: AssetGroup[];
  bookings: BookingRecord[];
  checkins?: GuestCheckIn[];
  tasks?: HousekeepingTask[];
  waterLogs: WaterBottleLogEntry[];
  waterBottleEnabled?: boolean;
  billSettings?: BillSettings;
  loggedInUser?: string;
  onPrintGrc?: (booking: BookingRecord) => void;
  draftBookingSeed?: {
    checkInDate: string;
    checkOutDate: string;
    isOpenStay?: boolean;
    numGuests: number;
    extraBeds?: number;
    extraPersonRate?: number;
    preselectedRoom?: RoomAsset;
    requirements?: BookedCategoryRequirement[];
    editingBooking?: BookingRecord;
    withGst?: boolean;
    gstRate?: number;
  } | null;
  onClearDraftSeed: () => void;
  onSaveFullBooking: (newBooking: BookingRecord, isEdit: boolean) => void;
  onSelectBooking: (booking: BookingRecord) => void;
  onOpenCheckIn: (booking: BookingRecord) => void;
  onQuickCheckOut: (booking: BookingRecord) => void;
  onOpenRecordPayment: (booking: BookingRecord) => void;
  onOpenInvoice: (booking: BookingRecord, scope: 'Only Booking' | 'Booking + Other Services') => void;
  onOpenPreviewDocument: (guest: GuestPerson, bookingNo: string) => void;
  onUpdateGuestDoc?: (
    bookingNoOrId: string,
    guestId: string,
    updates: Partial<GuestPerson>
  ) => void;
  onOpenRoomOrder: (booking: BookingRecord) => void;
  onAddWaterLog: (entry: Omit<WaterBottleLogEntry, 'id'>) => void;
  onExtendStay?: (bookingId: string, extraDays: number) => boolean | void;
  /** Opens the Late Check-Out box (leaving time + late fee, no extra night). */
  onLateCheckOut?: (bookingId: string) => boolean | void;
  onChangeRoom?: (bookingId: string, oldRoomNumber: string, newRoomNumber: string) => void;
  onCancelOrNoShowBooking?: (
    bookingId: string,
    mode: 'Cancelled' | 'No-Show',
    refundAmount: number,
    reason: string
  ) => void;
  onDeleteGuestRecord?: (target: CascadeDeleteTarget) => void;
}

export type ScreenModel = ReturnType<typeof import('./utils/selectFrontDeskRecords').selectFrontDeskRecords>;
