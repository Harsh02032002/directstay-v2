import { BookingRecord, CashBankAccountRecord, DailyClosingEntry, FinanceExpenseRecord, FinanceVoucherRecord, InventoryPurchaseRecord, InventorySupplierRecord, InvoiceRecord, LaundryOrderRecord, MiscellaneousIncomeRecord, OtaSettlementRecord, OwnerPaymentRecord, PaymentMethod, PettyCashRecord, PosOrderRecord, StaffReimbursementRecord, VendorBillRecord } from '@directstay/shared/types/hub';

export interface FinanceModuleProps {
  activeSubTab: string;
  onSubTabChange: (sub: string) => void;
  bookings?: BookingRecord[];
  posOrders?: PosOrderRecord[];
  laundryOrders?: LaundryOrderRecord[];
  purchases?: InventoryPurchaseRecord[];
  suppliers?: InventorySupplierRecord[];
  invoices?: InvoiceRecord[];
  otaSettlements?: OtaSettlementRecord[];
  expenses: FinanceExpenseRecord[];
  vouchers: FinanceVoucherRecord[];
  accounts: CashBankAccountRecord[];
  pettyCash: PettyCashRecord[];
  ownerLedger: OwnerPaymentRecord[];
  reimbursements: StaffReimbursementRecord[];
  dailyClosings: DailyClosingEntry[];
  vendorBills?: VendorBillRecord[];
  miscIncome?: MiscellaneousIncomeRecord[];
  onAddExpense: (exp: Omit<FinanceExpenseRecord, 'id'>) => void;
  onUpdateExpense?: (id: string, updates: Partial<FinanceExpenseRecord>) => void;
  onDeleteExpense?: (id: string) => void;
  onAddPettyCash?: (entry: Omit<PettyCashRecord, 'id'>) => void;
  onDeletePettyCash?: (id: string) => void;
  onAddVoucher?: (voucher: Omit<FinanceVoucherRecord, 'id'>) => void;
  onAddAccount?: (account: Omit<CashBankAccountRecord, 'id'>) => void;
  onUpdateAccount?: (id: string, updates: Partial<CashBankAccountRecord>) => void;
  onAddOwnerPayment?: (entry: Omit<OwnerPaymentRecord, 'id'>) => void;
  onAddReimbursement?: (entry: Omit<StaffReimbursementRecord, 'id'>) => void;
  onUpdateReimbursementStatus?: (id: string, status: StaffReimbursementRecord['status']) => void;
  onAddDailyClosing?: (entry: Omit<DailyClosingEntry, 'id'>) => void;
  onAddVendorBill?: (bill: Omit<VendorBillRecord, 'id'>) => void;
  onPayVendorBill?: (
    billId: string,
    payment: { amount: number; paymentMethod: PaymentMethod; date: string; notes?: string }
  ) => void;
  onAddMiscIncome?: (income: Omit<MiscellaneousIncomeRecord, 'id'>) => void;
  onTransferFunds?: (transfer: {
    fromAccountId: string;
    toAccountId: string;
    amount: number;
    date: string;
    referenceNo?: string;
    notes?: string;
  }) => void;
  hotelId?: string;
}
