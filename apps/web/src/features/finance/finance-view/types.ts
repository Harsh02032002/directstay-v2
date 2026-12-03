import { Booking, Invoice, Expense, PosOrder, PettyCashTransaction, CashBankAccount, FinanceVoucher, Vendor, OwnerDirectorPayment, StaffReimbursement, DailyClosingRecord, HotelSettings, UserRole, InventoryPurchase } from '@directstay/shared/types/pms';

export interface FinanceViewProps {
  hotelId?: string;
  initialSubTab?: string;
  currentSubTab?: string;
  onSelectSubTab?: (subTab: string) => void;
  bookings: Booking[];
  checkins?: any[];
  invoices: Invoice[];
  expenses: Expense[];
  posOrders: PosOrder[];
  pettyCash: PettyCashTransaction[];
  cashBankAccounts: CashBankAccount[];
  vouchers: FinanceVoucher[];
  vendors: Vendor[];
  ownerPayments: OwnerDirectorPayment[];
  reimbursements: StaffReimbursement[];
  dailyClosings: DailyClosingRecord[];
  inventoryPurchases?: InventoryPurchase[];
  inventorySuppliers?: any[];
  auditLogs?: any[];
  hotelSettings?: HotelSettings;
  currentRole: UserRole;
  onUpdatePettyCash: (list: PettyCashTransaction[]) => void;
  onUpdateCashBankAccounts: (list: CashBankAccount[]) => void;
  onUpdateVouchers: (list: FinanceVoucher[]) => void;
  onUpdateVendors: (list: Vendor[]) => void;
  onUpdateOwnerPayments: (list: OwnerDirectorPayment[]) => void;
  onUpdateReimbursements: (list: StaffReimbursement[]) => void;
  onUpdateDailyClosings: (list: DailyClosingRecord[]) => void;
  onUpdateExpenses: (list: Expense[]) => void;
  onUpdateInvoices?: (list: Invoice[]) => void;
  onUpdateInventoryPurchases?: (list: InventoryPurchase[]) => void;
  onAddAuditLog?: (action: string, details: string) => void;
}
