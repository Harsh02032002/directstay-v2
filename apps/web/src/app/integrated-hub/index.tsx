import React from 'react';
import { IntegratedHubProvider } from './context';
import { useHubStateAndDeferredLoad } from './hooks/useHubStateAndDeferredLoad';
import { useHubBookingSync } from './hooks/useHubBookingSync';
import { useHubSeparateInvoiceAndCheckin } from './hooks/useHubSeparateInvoiceAndCheckin';
import { useHubCheckoutClearance } from './hooks/useHubCheckoutClearance';
import { useHubStayActions } from './hooks/useHubStayActions';
import { useHubPaymentAndHkActions } from './hooks/useHubPaymentAndHkActions';
import { useHubPosActions } from './hooks/useHubPosActions';
import { useHubGrcAndRbac } from './hooks/useHubGrcAndRbac';
import type { IntegratedAdminPmsHubProps } from './types';
import { HubDashboardFrontDeskTabs } from './components/HubDashboardFrontDeskTabs';
import { HubHousekeepingPosTabs } from './components/HubHousekeepingPosTabs';
import { HubInventoryOtaTabs } from './components/HubInventoryOtaTabs';
import { HubFinanceTab } from './components/HubFinanceTab';
import { HubReportsStaffMiscTabs } from './components/HubReportsStaffMiscTabs';
import { HubGlobalModals } from './components/HubGlobalModals';
import { DashboardModule } from './lazyModules';

// Start fetching the default dashboard chunk as soon as IntegratedAdminPmsHub loads,
// instead of waiting until after the hub finishes rendering.
if (typeof window !== 'undefined') {
  void DashboardModule.preload().catch(() => undefined);
}

export type { IntegratedAdminPmsHubProps } from './types';
export {
  classifyExtraChargeServiceType,
  findActiveFinalizedInvoiceForBooking,
  mapAppRoomToAsset,
  mapAssetToAppRoom,
  normalizeDocType,
  mapRecordToAppBooking,
} from './mappers/roomAndDocMappers';
export { mapAppBookingToRecord } from './mappers/mapAppBookingToRecord';
export { mapStandaloneCheckinToRecord } from './mappers/mapStandaloneCheckinToRecord';

export const IntegratedAdminPmsHub: React.FC<IntegratedAdminPmsHubProps> = (props) => {
  const s1 = useHubStateAndDeferredLoad(props);
  const s2 = useHubBookingSync(s1);
  const m2 = { ...s1, ...s2 };
  const s3 = useHubSeparateInvoiceAndCheckin(m2);
  const m3 = { ...m2, ...s3 };
  const s4 = useHubCheckoutClearance(m3);
  const m4 = { ...m3, ...s4 };
  const s5 = useHubStayActions(m4);
  const m5 = { ...m4, ...s5 };
  const s6 = useHubPaymentAndHkActions(m5);
  const m6 = { ...m5, ...s6 };
  const s7 = useHubPosActions(m6);
  const m7 = { ...m6, ...s7 };
  const s8 = useHubGrcAndRbac(m7);
  const ctx = { ...m7, ...s8 };

  const { activeModulePerm, normalizedStaffRole, handleRbacActionGuardCapture } = ctx;

  if (!activeModulePerm.view) {
    return (
      <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center space-y-3 shadow-xs my-6">
        <div className="text-base font-extrabold text-rose-800">
          🔒 Module Access Restricted ({normalizedStaffRole})
        </div>
        <p className="text-xs text-slate-600 max-w-md mx-auto">
          Your current role (<strong>{normalizedStaffRole}</strong>) does not have <strong>View Module</strong> permission for this section. Please contact your Hotel Admin to enable it under <em>Staff Workspace → RBAC Module Permissions</em>.
        </p>
      </div>
    );
  }

  return (
    <IntegratedHubProvider value={ctx}>
      <div
        className="space-y-6"
        onClickCapture={handleRbacActionGuardCapture}
        onSubmitCapture={handleRbacActionGuardCapture}
      >
        <HubDashboardFrontDeskTabs />
        <HubHousekeepingPosTabs />
        <HubInventoryOtaTabs />
        <HubFinanceTab />
        <HubReportsStaffMiscTabs />
        <HubGlobalModals />
      </div>
    </IntegratedHubProvider>
  );
};

export default IntegratedAdminPmsHub;
