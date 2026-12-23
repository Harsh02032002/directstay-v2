import type { LaundryOrder } from '@directstay/shared/types/pms';
import type { LinenStockDeskProps } from './sections/LinenStockDesk';
import { HousekeepingTask, LaundryOrderRecord, LostFoundRecord, RoomAsset, StaffMemberRecord } from '@directstay/shared/types/hub';

export type HkStage = 'Dirty' | 'In Progress' | 'Inspection' | 'Clean';
export type HkPriority = 'Low' | 'Normal' | 'High' | 'Urgent';
export interface RoomHousekeepingPatch {
  cleaningStatus?: HkStage;
  assignedStaff?: string;
  priority?: HkPriority;
  notes?: string;
  markOutOfOrder?: boolean;
  outOfOrderReason?: string;
  checklist?: string[];
}
export const PREFERRED_CATEGORY_ORDER = ['Deluxe', 'Executive', 'Family Room', 'Family', 'Standard', 'Premium Standard'];
export interface HousekeepingModuleProps {
  activeSubTab: string;
  onSubTabChange: (subTab: string) => void;
  rooms: RoomAsset[];
  staff?: StaffMemberRecord[];
  tasks: HousekeepingTask[];
  laundryOrders: LaundryOrderRecord[];
  lostFound: LostFoundRecord[];
  autoMarkDirtyOnCheckout?: boolean;
  onToggleAutoMarkDirty?: (enabled: boolean) => void;
  onUpdateRoomHousekeeping?: (roomNumbers: string[], patch: RoomHousekeepingPatch) => void;
  onCompleteTask: (taskId: string) => void;
  onAddTask: (task: Omit<HousekeepingTask, 'id'>) => void;
  onAddLaundryOrder: (order: Omit<LaundryOrderRecord, 'id'>) => void;
  onAddLostFound?: (item: Omit<LostFoundRecord, 'id'>) => void;
  onUpdateLostFound?: (id: string, patch: Partial<LostFoundRecord>) => void;
  onUpdateAllLostFound?: (items: LostFoundRecord[]) => void;
  loggedInUser?: string;
  /** Raw laundry records (all types) for the hotel-linen desk, and a saver for the full list. */
  linenOrders?: LaundryOrder[];
  onSaveLinenOrders?: (next: LaundryOrder[]) => void;
  onLinenAudit?: (action: string, details: string) => void;
  /** Hotel linen stock by location and laundry batches (server-backed). */
  linenDesk?: LinenStockDeskProps;
}
export const SUB_TABS = [
  { id: 'dashboard', label: 'Housekeeping Board' },
  { id: 'room_cleaning', label: 'Task Queue' },
  { id: 'laundry', label: 'Laundry & Linen Desk' },
  { id: 'lost_found', label: 'Lost & Found Register' },
  { id: 'reports', label: 'Productivity & SOPs' },
];
export function resolveRoomHkStage(room: RoomAsset): HkStage {
  const cs = String(room.cleaningStatus || '').toLowerCase();
  if (cs === 'in progress') return 'In Progress';
  if (cs === 'inspection' || cs === 'needs inspection') return 'Inspection';
  if (cs === 'dirty' || room.status === 'Dirty') return 'Dirty';
  return 'Clean';
}
export function nextHkStage(current: HkStage): HkStage {
  if (current === 'Dirty') return 'In Progress';
  if (current === 'In Progress') return 'Inspection';
  return 'Clean';
}
export function nextStageButtonLabel(current: HkStage): string {
  if (current === 'Dirty') return 'Start Cleaning';
  if (current === 'In Progress') return 'Send to Inspection';
  if (current === 'Inspection') return 'Approve Clean & Ready';
  return 'Mark Dirty';
}
