import { Hotel, Room, Booking, GuestCheckIn, Invoice, Expense, Staff, AuditLog, SaaSPackage, PosOrder, OwnerDirectorPayment, InventoryPurchase, PettyCashTransaction, CashBankAccount, FinanceVoucher, Vendor, StaffReimbursement, SystemWebsiteConfig } from '@directstay/shared/types/pms';

export type HotelOwnerSubTab =
  | 'dashboard'
  | 'property'
  | 'bookings'
  | 'financials'
  | 'occupancy'
  | 'staff'
  | 'subscription'
  | 'auditLogs';
export interface HotelOwnerViewProps {
  activeSubTab: HotelOwnerSubTab;
  onSelectSubTab: (tab: HotelOwnerSubTab) => void;
  hotel: Hotel;
  packages: SaaSPackage[];
  rooms: Room[];
  bookings: Booking[];
  checkins: GuestCheckIn[];
  invoices: Invoice[];
  expenses: Expense[];
  posOrders: PosOrder[];
  inventoryPurchases?: InventoryPurchase[];
  pettyCash?: PettyCashTransaction[];
  cashBankAccounts?: CashBankAccount[];
  vouchers?: FinanceVoucher[];
  vendors?: Vendor[];
  reimbursements?: StaffReimbursement[];
  staff: Staff[];
  ownerPayments: OwnerDirectorPayment[];
  auditLogs: AuditLog[];
  systemWebsite?: SystemWebsiteConfig;
  onUpdateHotel: (updatedHotel: Hotel) => void;
  onUpdateExpenses: (updatedExpenses: Expense[]) => void;
  onUpdateOwnerPayments: (updatedPayments: OwnerDirectorPayment[]) => void;
  onAddAuditLog: (action: string, details: string) => void;
  onNavigateToProfile: () => void;
}
export function zeroDisplayedFinance(value: any): any {
  if (typeof value === 'number') return 0;
  if (Array.isArray(value)) return [];
  if (value && typeof value === 'object') {
    const out: any = {};
    for (const key of Object.keys(value)) out[key] = zeroDisplayedFinance(value[key]);
    return out;
  }
  return value;
}
