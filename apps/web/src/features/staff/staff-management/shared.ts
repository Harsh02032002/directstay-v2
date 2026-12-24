import { Staff, RolePermission, CheckInRecord, Booking, Room, Invoice, StaffLeaveRequest } from '@directstay/shared/types/pms';

export interface StaffManagementViewProps {
  staff: Staff[];
  currentRole: string;
  loggedInUser?: string;
  hotelId?: string;
  rolePermissions: RolePermission[];
  leaveRequests?: StaffLeaveRequest[];
  hotelName?: string;
  activeSubTab?: string;
  onSelectSubTab?: (subTab: string) => void;
  onUpdateStaff: (updated: Staff[]) => void;
  onUpdateRolePermissions: (updated: RolePermission[]) => void;
  onUpdateLeaveRequests?: (updated: StaffLeaveRequest[]) => void;
  onUpdateAuditLogs?: (action: string, details: string) => void;
  checkins?: CheckInRecord[];
  bookings?: Booking[];
  rooms?: Room[];
  invoices?: Invoice[];
  /** Hotel HRM rules (Property Setup → Attendance & Salary Rules). */
  attendanceMode?: 'punch' | 'simple';
  salaryRule?: 'paid-leaves' | 'weekly-off-bonus';
}
export interface InventoryItem {
  id: string;
  name: string;
  category: 'supplies' | 'amenities' | 'kitchen' | 'water';
  stock: number;
  minThreshold: number;
  unit: string;
}
export const DEFAULT_ROLES_TEMPLATES = [
  { roleName: 'Manager', canManageBookings: true, canManageRooms: true, canManageStaff: true, canManageExpenses: true, canManageHandovers: true, canViewReports: true, canManageOta: true, canManagePolicies: true },
  { roleName: 'Receptionist', canManageBookings: true, canManageRooms: true, canManageStaff: false, canManageExpenses: false, canManageHandovers: true, canViewReports: false, canManageOta: false, canManagePolicies: false },
  { roleName: 'Cashier', canManageBookings: true, canManageRooms: false, canManageStaff: false, canManageExpenses: false, canManageHandovers: true, canViewReports: false, canManageOta: false, canManagePolicies: false },
  { roleName: 'Accountant', canManageBookings: false, canManageRooms: false, canManageStaff: false, canManageExpenses: true, canManageHandovers: true, canViewReports: true, canManageOta: false, canManagePolicies: false },
  { roleName: 'Housekeeping', canManageBookings: false, canManageRooms: true, canManageStaff: false, canManageExpenses: false, canManageHandovers: false, canViewReports: false, canManageOta: false, canManagePolicies: false },
  { roleName: 'Kitchen', canManageBookings: false, canManageRooms: false, canManageStaff: false, canManageExpenses: false, canManageHandovers: false, canViewReports: false, canManageOta: false, canManagePolicies: false },
  { roleName: 'Security', canManageBookings: false, canManageRooms: false, canManageStaff: false, canManageExpenses: false, canManageHandovers: false, canViewReports: false, canManageOta: false, canManagePolicies: false },
  { roleName: 'Maintenance', canManageBookings: false, canManageRooms: true, canManageStaff: false, canManageExpenses: false, canManageHandovers: false, canViewReports: false, canManageOta: false, canManagePolicies: false }
];
export const PMS_MODULES_CATALOG: Array<{ id: string; label: string; desc: string }> = [
  { id: 'dashboard', label: 'PMS Overview', desc: 'Main dashboard & live stats' },
  { id: 'frontDesk', label: 'Front Desk', desc: 'Check-in, Check-out, Walk-in, Reservations & Reports' },
  { id: 'invoice', label: 'Invoice System', desc: 'Guest billing & GST invoices' },
  { id: 'rooms', label: 'Room Management', desc: 'Room inventory, status & categories' },
  { id: 'housekeeping', label: 'Housekeeping & Laundry', desc: 'Cleaning status, laundry & water logs' },
  { id: 'pos', label: 'POS Terminal & Food', desc: 'Restaurant, room service & food billing' },
  { id: 'inventory', label: 'Inventory Store', desc: 'Stock, suppliers & purchases' },
  { id: 'finance', label: 'Finance Hub', desc: 'Payment gateway tracking & settlements' },
  { id: 'staff', label: 'Staff Workspace', desc: 'Staff directory & permissions' },
  { id: 'auditLogs', label: 'Owner Audit Logs', desc: 'Security & activity logs' },
];
export function getDefaultModulesForRole(roleName: string): string[] {
  const r = (roleName || '').toLowerCase();
  if (r.includes('manager') || r.includes('admin')) {
    return PMS_MODULES_CATALOG.map((m) => m.id);
  }
  if (r.includes('account') || r.includes('cashier')) {
    return ['dashboard', 'frontDesk', 'invoice', 'pos', 'inventory', 'finance'];
  }
  if (r.includes('housekeeping') || r.includes('maintenance')) {
    return ['rooms', 'housekeeping', 'inventory'];
  }
  if (r.includes('kitchen')) {
    return ['pos', 'inventory'];
  }
  if (r.includes('security')) {
    return ['frontDesk', 'rooms'];
  }
  // Default Receptionist
  return ['dashboard', 'frontDesk', 'invoice', 'rooms', 'housekeeping', 'pos'];
}
