import React from 'react';
import { FinanceViewProvider } from './context';
import { useFinanceViewState } from './hooks/useFinanceViewState';
import { useFinanceExpenseActions } from './hooks/useFinanceExpenseActions';
import { useFinanceLedgerActions } from './hooks/useFinanceLedgerActions';
import type { FinanceViewProps } from './types';
import { FinanceViewHeader } from './components/FinanceViewHeader';
import { FinanceDashboardAndIncomeTabs } from './tabs/FinanceDashboardAndIncomeTabs';
import { FinanceExpensesTab } from './tabs/FinanceExpensesTab';
import { FinanceCashVoucherVendorTabs } from './tabs/FinanceCashVoucherVendorTabs';
import { FinanceOwnerClosingPlTabs } from './tabs/FinanceOwnerClosingPlTabs';
import { FinanceVoucherAndLedgerModals } from './modals/FinanceVoucherAndLedgerModals';
import { FinanceExpenseModals } from './modals/FinanceExpenseModals';

export type { FinanceViewProps } from './types';

export default function FinanceView(props: FinanceViewProps) {
  const state = useFinanceViewState(props);
  const expActions = useFinanceExpenseActions(state);
  const merged = { ...state, ...expActions };
  const ledgerActions = useFinanceLedgerActions(merged);
  const ctx = { ...merged, ...ledgerActions };

  return (
    <FinanceViewProvider value={ctx}>
      <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto font-sans">
        <FinanceViewHeader />
        <FinanceDashboardAndIncomeTabs />
        <FinanceExpensesTab />
        <FinanceCashVoucherVendorTabs />
        <FinanceOwnerClosingPlTabs />
        <FinanceVoucherAndLedgerModals />
        <FinanceExpenseModals />
      </div>
    </FinanceViewProvider>
  );
}
