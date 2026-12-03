import { Users, ShieldCheck, IndianRupee } from 'lucide-react';
import { PaymentMethod, StaffMemberRecord } from '@directstay/shared/types/hub';
import { RbacMatrix } from '../../../app/rbacPermissions';

export interface StaffModuleProps {
  activeSubTab: string;
  onSubTabChange: (subTab: string) => void;
  staff: StaffMemberRecord[];
  hotelName?: string;
  onAddStaff: (member: Omit<StaffMemberRecord, 'id'>) => void;
  onUpdateStaffMember?: (id: string, updates: Partial<StaffMemberRecord>) => void;
  onDeleteStaffMember?: (id: string) => void;
  onSaveRbacMatrix?: (matrix: RbacMatrix) => void;
  onDisburseSalary?: (payload: {
    staffId: string;
    staffName: string;
    role: string;
    month: string;
    netAmount: number;
    paymentMethod: PaymentMethod;
    splits?: Array<{ amount: number; paymentMethod: PaymentMethod }>;
  }) => void;
}
export const SUB_TABS = [
  { id: 'directory', label: 'Staff Roster & Shifts', icon: Users },
  { id: 'roles', label: 'RBAC Module Permissions', icon: ShieldCheck },
  { id: 'payroll', label: 'Monthly Payroll & KPIs', icon: IndianRupee },
];
export interface PayrollAdjustment {
  incentive: number;
  deduction: number;
  paidStatus: 'Pending' | 'Paid';
  paidDate?: string;
  paidMode?: PaymentMethod;
}
