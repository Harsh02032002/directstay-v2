import React from 'react';
import { isValidEmailAddress } from '../../../features/notifications/bookingEmailService';
import { sendNightAuditSummaryEmail } from '../../../features/notifications/pmsEmailDispatcher';
import { CashBankAccountRecord, DailyClosingEntry, FinanceExpenseRecord, FinanceVoucherRecord, OwnerPaymentRecord, PettyCashRecord, StaffReimbursementRecord, VendorBillRecord, MiscellaneousIncomeRecord } from '@directstay/shared/types/hub';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { type Expense, type PettyCashTransaction, type CashBankAccount, type FinanceVoucher, type OwnerDirectorPayment, type StaffReimbursement, type DailyClosingRecord } from '@directstay/shared/types/pms';
import { FinanceModule } from '../lazyModules';
import { useIntegratedHub } from '../context';

export const HubFinanceTab: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    financeSubTab,
    setFinanceSubTab,
    selectedHotelId,
    hotelName,
    hotelEmail,
    hotelSettings,
    appExpenses,
    appPettyCash,
    appCashBankAccounts,
    appVouchers,
    appOwnerPayments,
    appReimbursements,
    appDailyClosings,
    onUpdateExpenses,
    onUpdatePettyCash,
    onUpdateCashBankAccounts,
    onUpdateVouchers,
    onUpdateOwnerPayments,
    onUpdateReimbursements,
    onUpdateDailyClosings,
    persistModuleCollectionToApi,
    bookings,
    rooms,
    invoices,
    laundryOrders,
    posOrders,
    suppliers,
    purchases,
    expenses,
    setExpenses,
    vouchers,
    setVouchers,
    accounts,
    setAccounts,
    pettyCash,
    setPettyCash,
    ownerPayments,
    setOwnerPayments,
    reimbursements,
    setReimbursements,
    dailyClosings,
    setDailyClosings,
    vendorBills,
    setVendorBills,
    miscIncome,
    setMiscIncome,
    otaSettlements,
    logAudit,
  } = useIntegratedHub();
  return (
    <>
      {(activeTab === 'finance' || activeTab === 'expenses') && (
        <FinanceModule
          hotelId={selectedHotelId}
          activeSubTab={activeTab === 'expenses' ? 'expenses' : financeSubTab}
          onSubTabChange={(sub) => {
            setActiveTab('finance');
            setFinanceSubTab(sub);
          }}
          bookings={bookings}
          posOrders={posOrders}
          laundryOrders={laundryOrders}
          purchases={purchases}
          suppliers={suppliers}
          invoices={invoices}
          otaSettlements={otaSettlements}
          expenses={expenses}
          vouchers={vouchers}
          accounts={accounts}
          pettyCash={pettyCash}
          ownerLedger={ownerPayments}
          reimbursements={reimbursements}
          dailyClosings={dailyClosings}
          vendorBills={vendorBills}
          miscIncome={miscIncome}
          onAddExpense={(exp) => {
            const newId = `EXP-${Date.now()}`;
            const newExpRecord: FinanceExpenseRecord = { id: newId, ...exp };
            const nextExpenses = [newExpRecord, ...expenses];
            setExpenses(nextExpenses);
            persistModuleCollectionToApi('expenses', nextExpenses);
            if (onUpdateExpenses) {
              const dbExp: Expense = {
                id: newId,
                hotelId: selectedHotelId,
                expenseNo: exp.expenseNo,
                department: exp.department,
                category: exp.category,
                amount: exp.amount,
                gstAmount: exp.gstAmount,
                taxAmount: exp.gstAmount,
                date: exp.date,
                description: exp.description,
                vendorName: exp.vendorName,
                paymentMethod: exp.paymentMethod,
                paymentStatus: (exp.paymentStatus === 'Pending / Payable' ? 'Unpaid' : 'Paid') as any,
                amountPaid: exp.paymentStatus === 'Pending / Payable' ? 0 : exp.amount,
                outstandingAmount: exp.paymentStatus === 'Pending / Payable' ? exp.amount : 0,
                paidDate: exp.paymentStatus === 'Pending / Payable' ? undefined : exp.paidDate || exp.date,
                approvalStatus: 'Approved',
                createdBy: exp.recordedBy,
              };
              onUpdateExpenses([dbExp, ...appExpenses]);
            }
            logAudit(
              'Finance Hub',
              'Expense Recorded',
              `Recorded ₹${Number(exp.amount || 0).toLocaleString('en-IN')} expense under ${exp.category} (${exp.vendorName}).`,
              'info'
            );
          }}
          onUpdateExpense={(id, updates) => {
            const nextExpenses = expenses.map((e) => (e.id === id ? { ...e, ...updates } : e));
            setExpenses(nextExpenses);
            persistModuleCollectionToApi('expenses', nextExpenses);
            if (onUpdateExpenses) {
              onUpdateExpenses(
                appExpenses.map((e) => (e.id === id ? ({ ...e, ...updates } as any) : e))
              );
            }
          }}
          onDeleteExpense={(id) => {
            const nextExpenses = expenses.filter((e) => e.id !== id);
            setExpenses(nextExpenses);
            persistModuleCollectionToApi('expenses', nextExpenses);
            if (onUpdateExpenses) {
              onUpdateExpenses(appExpenses.filter((e) => e.id !== id));
            }
          }}
          onAddPettyCash={(entry) => {
            const newId = `PC-${Date.now()}`;
            const newRecord: PettyCashRecord = { id: newId, ...entry };
            const nextPetty = [newRecord, ...pettyCash];
            setPettyCash(nextPetty);
            persistModuleCollectionToApi('pettyCash', nextPetty);
            if (onUpdatePettyCash) {
              const dbPc: PettyCashTransaction = {
                id: newId,
                hotelId: selectedHotelId,
                date: entry.date,
                type: entry.type,
                category: entry.category,
                notes: entry.notes,
                amount: entry.amount,
                handler: entry.handler,
                ...((entry as any).sourceType ? { sourceType: (entry as any).sourceType } : {}),
                ...((entry as any).sourceId ? { sourceId: (entry as any).sourceId } : {}),
              } as any;
              onUpdatePettyCash([dbPc, ...appPettyCash]);
            }
            logAudit(
              'Petty Cash',
              `Petty Cash ${entry.type}`,
              `${entry.type} of ₹${Number(entry.amount || 0).toLocaleString('en-IN')} (${entry.category}) by ${entry.handler}.`,
              'info'
            );
          }}
          onDeletePettyCash={(id) => {
            const nextPetty = pettyCash.filter((p) => p.id !== id);
            setPettyCash(nextPetty);
            persistModuleCollectionToApi('pettyCash', nextPetty);
            if (onUpdatePettyCash) {
              onUpdatePettyCash(appPettyCash.filter((p) => p.id !== id));
            }
          }}
          onAddVoucher={(vch) => {
            const newId = `VCH-${Date.now()}`;
            const newRecord: FinanceVoucherRecord = { id: newId, ...vch };
            const nextVouchers = [newRecord, ...vouchers];
            setVouchers(nextVouchers);
            persistModuleCollectionToApi('vouchers', nextVouchers);
            if (onUpdateVouchers) {
              const dbVch: FinanceVoucher = {
                id: newId,
                hotelId: selectedHotelId,
                voucherNumber: vch.voucherNo,
                voucherType: vch.type,
                date: vch.date,
                partyName: vch.partyName,
                paymentMethod: (vch.paymentMethod as any) || 'Cash',
                amount: vch.amount,
                narration: vch.narration,
                referenceNo: vch.referenceNo,
                category: vch.category,
                preparedBy: vch.preparedBy,
                status: 'Issued',
                ...({ sourceType: vch.sourceType, sourceId: vch.sourceId } as any),
              };
              onUpdateVouchers([dbVch, ...appVouchers]);
            }
          }}
          onAddAccount={(acc) => {
            const newId = `ACC-${Date.now()}`;
            const newRecord: CashBankAccountRecord = { id: newId, ...acc };
            const nextAccounts = [...accounts, newRecord];
            setAccounts(nextAccounts);
            persistModuleCollectionToApi('cashBankAccounts', nextAccounts);
            if (onUpdateCashBankAccounts) {
              const dbAcc: CashBankAccount = {
                id: newId,
                hotelId: selectedHotelId,
                accountName: acc.accountName,
                accountType:
                  acc.accountType === 'Cash Drawer'
                    ? 'Cash Drawer'
                    : acc.accountType === 'UPI Merchant'
                    ? 'UPI / Digital'
                    : acc.accountType === 'POS Card Terminal'
                    ? 'POS Machine / Card'
                    : acc.accountType === 'Petty Cash'
                    ? 'Cash Drawer'
                    : 'Bank Account',
                accountNumber: acc.accountNumber,
                openingBalance: acc.openingBalance,
                currentBalance: acc.currentBalance,
                lastReconciled: acc.lastReconciled,
              };
              onUpdateCashBankAccounts([...appCashBankAccounts, dbAcc]);
            }
          }}
          onAddOwnerPayment={(entry) => {
            const newId = `OWN-${Date.now()}`;
            const newRecord: OwnerPaymentRecord = { id: newId, ...entry };
            const nextOwner = [newRecord, ...ownerPayments];
            setOwnerPayments(nextOwner);
            persistModuleCollectionToApi('ownerPayments', nextOwner);
            if (onUpdateOwnerPayments) {
              const dbOwn: OwnerDirectorPayment = {
                id: newId,
                hotelId: selectedHotelId,
                date: entry.date,
                directorName: entry.directorName,
                type: entry.type,
                amount: entry.amount,
                paymentMethod: entry.paymentMethod,
                referenceNo: entry.referenceNo,
                notes: entry.notes,
              };
              onUpdateOwnerPayments([dbOwn, ...appOwnerPayments]);
            }
          }}
          onAddReimbursement={(entry) => {
            const newId = `RM-${Date.now()}`;
            const newRecord: StaffReimbursementRecord = { id: newId, ...entry };
            const nextReimb = [newRecord, ...reimbursements];
            setReimbursements(nextReimb);
            persistModuleCollectionToApi('reimbursements', nextReimb);
            if (onUpdateReimbursements) {
              const dbRm: StaffReimbursement = {
                id: newId,
                hotelId: selectedHotelId,
                date: entry.date,
                staffName: entry.staffName,
                staffRole: entry.department,
                expenseTitle: entry.title,
                category: entry.department,
                amount: entry.amount,
                receiptAttached: false,
                status: entry.status,
              };
              onUpdateReimbursements([dbRm, ...appReimbursements]);
            }
          }}
          onUpdateReimbursementStatus={(id, status) => {
            const nextReimb = reimbursements.map((r) => (r.id === id ? { ...r, status } : r));
            setReimbursements(nextReimb);
            persistModuleCollectionToApi('reimbursements', nextReimb);
            if (onUpdateReimbursements) {
              onUpdateReimbursements(
                appReimbursements.map((r) => (r.id === id ? { ...r, status } : r))
              );
            }
          }}
          onAddDailyClosing={(entry) => {
            const newId = `DC-${Date.now()}`;
            const newRecord: DailyClosingEntry = { id: newId, ...entry };
            const nextClosings = [newRecord, ...dailyClosings];
            setDailyClosings(nextClosings);
            persistModuleCollectionToApi('dailyClosings', nextClosings);
            if (onUpdateDailyClosings) {
              const dbDc: DailyClosingRecord = {
                id: newId,
                hotelId: selectedHotelId,
                date: entry.date,
                closedBy: entry.closedBy,
                openingCash: entry.openingCash,
                roomCashCollected: entry.roomCashIn,
                posCashCollected: entry.posCashIn,
                otherCashInflow: 0,
                expensesPaidInCash: entry.cashExpensesOut,
                pettyCashOutflow: 0,
                expectedClosingCash: entry.expectedClosing,
                physicalCashCounted: entry.physicalCounted,
                closingCashSystem: entry.expectedClosing,
                closingCashActual: entry.physicalCounted,
                discrepancy: entry.discrepancy,
                upiCollected: 0,
                cardCollected: 0,
                bankTransferCollected: 0,
                status: entry.status,
              };
              onUpdateDailyClosings([dbDc, ...appDailyClosings]);
            }
            logAudit(
              'Daily Shift Closing',
              'Shift Cash Handover Saved',
              `Closed shift for ${entry.date}. Expected: ₹${entry.expectedClosing}, Physical: ₹${entry.physicalCounted} (${entry.status}).`,
              entry.discrepancy === 0 ? 'success' : 'warning'
            );

            // Auto-dispatch #12 Daily Night Audit / Shift Closing Summary Email to Hotel Owner / GM
            const ownerTargetEmail = String(
              hotelEmail || hotelSettings?.email || (hotelSettings as any)?.emailAddress || ''
            ).trim();
            if (isValidEmailAddress(ownerTargetEmail)) {
              const occupiedCnt = rooms.filter((r) => r.status === 'Occupied').length;
              const totalRmCnt = Math.max(1, rooms.length);
              const occPct = Math.round((occupiedCnt / totalRmCnt) * 100);
              const pendingDuesSum = r2(
                bookings
                  .filter((b) => b.status === 'Checked In' || b.status === 'Confirmed')
                  .reduce((acc, b) => acc + Math.max(0, Number(b.dueAmount || 0)), 0)
              );
              void sendNightAuditSummaryEmail({
                hotelId: selectedHotelId,
                hotelName: hotelName || hotelSettings?.name || 'DirectStay Hotel',
                date: entry.date,
                closedBy: entry.closedBy,
                occupancyPct: occPct,
                occupiedRooms: occupiedCnt,
                totalRooms: rooms.length,
                openingCash: entry.openingCash,
                roomCashIn: entry.roomCashIn,
                posCashIn: entry.posCashIn,
                cashExpensesOut: entry.cashExpensesOut,
                expectedClosing: entry.expectedClosing,
                physicalCounted: entry.physicalCounted,
                discrepancy: entry.discrepancy,
                pendingDues: pendingDuesSum,
                status: entry.status,
                recipientEmail: ownerTargetEmail,
              });
            }
          }}
          onAddVendorBill={(bill: any) => {
            const newId = `VB-${Date.now()}`;
            const newRecord: VendorBillRecord = { id: newId, ...bill };
            const nextBills = [newRecord, ...vendorBills];
            setVendorBills(nextBills);
            persistModuleCollectionToApi('vendorBills', nextBills);
            logAudit(
              'Vendor Payments',
              'Vendor Bill Recorded',
              `Recorded vendor bill ${bill.billNumber} from ${bill.vendorName} for ₹${Number(bill.totalAmount || 0).toLocaleString('en-IN')} (${bill.paymentStatus}).`,
              'info'
            );
          }}
          onPayVendorBill={(billId, payment) => {
            const nextBills = vendorBills.map((b: any) => {
              if (b.id !== billId) return b;
              const billTotal = Number(b.invoiceAmount ?? b.totalAmount ?? 0) || 0;
              const paidSoFar = (Number(b.paidAmount) || 0) + (Number(payment.amount) || 0);
              const remaining = Math.max(0, billTotal - paidSoFar);
              const newStatus: 'Paid' | 'Partially Paid' = remaining <= 0.01 ? 'Paid' : 'Partially Paid';
              const newHistory = [
                ...(b.paymentHistory || []),
                {
                  id: `VBP-${Date.now()}`,
                  date: payment.date,
                  amount: payment.amount,
                  paymentMethod: payment.paymentMethod,
                  notes: payment.notes || '',
                },
              ];
              return {
                ...b,
                paidAmount: paidSoFar,
                remainingPayable: remaining,
                status: newStatus,
                paymentHistory: newHistory,
              };
            });
            setVendorBills(nextBills);
            persistModuleCollectionToApi('vendorBills', nextBills);
            logAudit(
              'Vendor Payments',
              'Vendor Bill Payment Recorded',
              `Settled payment of ₹${Number(payment.amount || 0).toLocaleString('en-IN')} via ${payment.paymentMethod} for Bill ${billId}.`,
              'success'
            );
          }}
          onAddMiscIncome={(income) => {
            const newId = `MI-${Date.now()}`;
            const newRecord: MiscellaneousIncomeRecord = { id: newId, ...income };
            const nextIncome = [newRecord, ...miscIncome];
            setMiscIncome(nextIncome);
            persistModuleCollectionToApi('miscIncome', nextIncome);
            logAudit(
              'Income Ledger',
              'Miscellaneous Income Recorded',
              `Recorded ₹${Number(income.amount || 0).toLocaleString('en-IN')} miscellaneous income under ${income.incomeCategory} (${income.paymentMode}).`,
              'success'
            );
          }}
          onTransferFunds={(transfer) => {
            const nextAccounts = accounts.map((acc) => {
              if (acc.id === transfer.fromAccountId) {
                return {
                  ...acc,
                  currentBalance: acc.currentBalance - transfer.amount,
                  outflowTotal: (acc.outflowTotal || 0) + transfer.amount,
                };
              }
              if (acc.id === transfer.toAccountId) {
                return {
                  ...acc,
                  currentBalance: acc.currentBalance + transfer.amount,
                  inflowTotal: (acc.inflowTotal || 0) + transfer.amount,
                };
              }
              return acc;
            });
            setAccounts(nextAccounts);
            persistModuleCollectionToApi('cashBankAccounts', nextAccounts);
            if (onUpdateCashBankAccounts) {
              onUpdateCashBankAccounts(nextAccounts as any);
            }
            logAudit(
              'Cash & Bank Accounts',
              'Internal Fund Transfer',
              `Transferred ₹${Number(transfer.amount || 0).toLocaleString('en-IN')} between accounts on ${transfer.date}.`,
              'info'
            );
          }}
        />
      )}
    </>
  );
};
