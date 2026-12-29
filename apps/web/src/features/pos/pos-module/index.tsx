import React from 'react';
import { PosModuleProvider } from './context';
import { usePosModuleState } from './hooks/usePosModuleState';
import { usePosModuleBillingState } from './hooks/usePosModuleBillingState';
import { usePosModuleTicketActions } from './hooks/usePosModuleTicketActions';
import { usePosModuleSettlementAndKds } from './hooks/usePosModuleSettlementAndKds';
import { usePosModuleCatalogAndReports } from './hooks/usePosModuleCatalogAndReports';
import type { PosModuleProps } from './types';
import { PosModuleHeader } from './components/PosModuleHeader';
import { PosQrOrderAlertBar } from './components/PosQrOrderAlertBar';
import { PosTerminalLeftColumn } from './tabs/PosTerminalLeftColumn';
import { PosTerminalMenuColumn } from './tabs/PosTerminalMenuColumn';
import { PosTerminalCartColumn } from './tabs/PosTerminalCartColumn';
import { PosCatalogTab } from './tabs/PosCatalogTab';
import { PosTablesTab } from './tabs/PosTablesTab';
import { PosKdsTab } from './tabs/PosKdsTab';
import { PosReportsQrAdvanceTabs } from './tabs/PosReportsQrAdvanceTabs';
import { PosDailySalesReportTab } from './tabs/PosDailySalesReportTab';
import { PosMonthlySalesReportTab } from './tabs/PosMonthlySalesReportTab';
import { PosHistorySettingsHelpTabs } from './tabs/PosHistorySettingsHelpTabs';
import { PosCheckoutModal } from './modals/PosCheckoutModal';
import { PosSettlementAndPaymentModals } from './modals/PosSettlementAndPaymentModals';
import { PosPrintKotModal } from './modals/PosPrintKotModal';
import { PosPrintInvoiceModal } from './modals/PosPrintInvoiceModal';
import { PosQuickCategoryModal } from './modals/PosQuickCategoryModal';

export type { PosModuleProps, HybridPaymentRow, RestaurantTableConfig, CartLine } from './types';

export const PosModule: React.FC<PosModuleProps> = (props) => {
  const s1 = usePosModuleState(props);
  const s2 = usePosModuleBillingState(s1);
  const m2 = { ...s1, ...s2 };
  const s3 = usePosModuleTicketActions(m2);
  const m3 = { ...m2, ...s3 };
  const s4 = usePosModuleSettlementAndKds(m3);
  const m4 = { ...m3, ...s4 };
  const s5 = usePosModuleCatalogAndReports(m4);
  const ctx = { ...m4, ...s5 };

  const { activeSubTab } = ctx;
  const isTerminalView =
    activeSubTab === 'terminal' ||
    activeSubTab === 'take_order' ||
    activeSubTab === 'dashboard';

  return (
    <PosModuleProvider value={ctx}>
      <div className="space-y-4">
        <PosModuleHeader />
        <PosQrOrderAlertBar />

        {isTerminalView && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start min-w-0">
            <PosTerminalLeftColumn />
            <PosTerminalMenuColumn />
            <PosTerminalCartColumn />
          </div>
        )}

        <PosCatalogTab />
        <PosTablesTab />
        <PosKdsTab />
        <PosDailySalesReportTab />
        <PosMonthlySalesReportTab />
        <PosReportsQrAdvanceTabs />
        <PosHistorySettingsHelpTabs />

        <PosCheckoutModal />
        <PosSettlementAndPaymentModals />
        <PosPrintKotModal />
        <PosPrintInvoiceModal />
        <PosQuickCategoryModal />
      </div>
    </PosModuleProvider>
  );
};

export default PosModule;
