import React from 'react';
import { FinanceModuleProvider } from './context';
import { useFinanceModuleFiltersAndSync } from './hooks/useFinanceModuleFiltersAndSync';
import { useFinanceModuleMetrics } from './hooks/useFinanceModuleMetrics';
import { useFinanceModuleFormsA } from './hooks/useFinanceModuleFormsA';
import { useFinanceModuleFormsB } from './hooks/useFinanceModuleFormsB';
import type { FinanceModuleProps } from './types';
import { FinanceModuleHeader } from './components/FinanceModuleHeader';
import { FinanceDashboardTab } from './tabs/FinanceDashboardTab';
import { FinanceIncomeAndExpensesTabs } from './tabs/FinanceIncomeAndExpensesTabs';
import { FinancePettyAndCashBankTabs } from './tabs/FinancePettyAndCashBankTabs';
import { FinanceVouchersAndVendorsTabs } from './tabs/FinanceVouchersAndVendorsTabs';
import { FinanceOwnerAndStaffTabs } from './tabs/FinanceOwnerAndStaffTabs';
import { FinanceClosingAndPlTabs } from './tabs/FinanceClosingAndPlTabs';
import { FinanceModuleModals } from './modals/FinanceModuleModals';

export type { FinanceModuleProps } from './types';

export const FinanceModule: React.FC<FinanceModuleProps> = (props) => {
  const s1 = useFinanceModuleFiltersAndSync(props);
  const s2 = useFinanceModuleMetrics(s1);
  const m2 = { ...s1, ...s2 };
  const s3 = useFinanceModuleFormsA(m2);
  const m3 = { ...m2, ...s3 };
  const s4 = useFinanceModuleFormsB(m3);
  const ctx = { ...m3, ...s4 };

  return (
    <FinanceModuleProvider value={ctx}>
      <div className="space-y-5">
        <FinanceModuleHeader />
        <FinanceDashboardTab />
        <FinanceIncomeAndExpensesTabs />
        <FinancePettyAndCashBankTabs />
        <FinanceVouchersAndVendorsTabs />
        <FinanceOwnerAndStaffTabs />
        <FinanceClosingAndPlTabs />
        <FinanceModuleModals />
      </div>
    </FinanceModuleProvider>
  );
};

export default FinanceModule;
