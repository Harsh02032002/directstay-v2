import React from 'react';
import { SuperAdminHubProvider } from './context';
import { useSuperAdminStateAndPages } from './hooks/useSuperAdminStateAndPages';
import { useSuperAdminPackagesAndHotels } from './hooks/useSuperAdminPackagesAndHotels';
import { useSuperAdminRenewalsAndWebsite } from './hooks/useSuperAdminRenewalsAndWebsite';
import { useSuperAdminBlogsAndOnboarding } from './hooks/useSuperAdminBlogsAndOnboarding';
import type { SuperAdminHubProps } from './types';
import { SuperAdminHeader } from './components/SuperAdminHeader';
import { SuperAdminPackagesTab } from './tabs/SuperAdminPackagesTab';
import { SuperAdminHotelsTab } from './tabs/SuperAdminHotelsTab';
import { WebsiteCmsTab } from './tabs/WebsiteCmsTab';
import { SuperAdminPagesTab } from './tabs/SuperAdminPagesTab';
import { SuperAdminUsersTab } from './tabs/SuperAdminUsersTab';
import { SuperAdminBlogsTab } from './tabs/SuperAdminBlogsTab';
import { SuperAdminDashboardTab } from './tabs/SuperAdminDashboardTab';
import { SuperAdminLeadsTab } from './tabs/SuperAdminLeadsTab';
import { SuperAdminBannersTab } from '../../platform/SuperAdminBannersTab';
import { SuperAdminSupportTab } from '../../platform/SuperAdminSupportTab';
import { SuperAdminHotelWebsitesTab } from '../../website-builder/SuperAdminHotelWebsitesTab';
import { SuperAdminHotelModals } from './modals/SuperAdminHotelModals';
import { SuperAdminEditAndAssignModals } from './modals/SuperAdminEditAndAssignModals';
import { SuperAdminPackageModal } from './modals/SuperAdminPackageModal';
import { SuperAdminRenewalAndInvoiceModals } from './modals/SuperAdminRenewalAndInvoiceModals';
import { SuperAdminPushTab } from '../../platform/SuperAdminPushTab';
import { SuperAdminCouponsTab } from '../../platform/SuperAdminCouponsTab';

export type { HotelAdminUser, SuperAdminHubProps } from './types';

export default function SuperAdminHub(props: SuperAdminHubProps) {
  const s1 = useSuperAdminStateAndPages(props);
  const s2 = useSuperAdminPackagesAndHotels(s1);
  const m2 = { ...s1, ...s2 };
  const s3 = useSuperAdminRenewalsAndWebsite(m2);
  const m3 = { ...m2, ...s3 };
  const s4 = useSuperAdminBlogsAndOnboarding(m3);
  const ctx = { ...m3, ...s4 };

  return (
    <SuperAdminHubProvider value={ctx}>
      <div className="space-y-6" id="superadmin-workspace">
        <SuperAdminHeader />
        <SuperAdminPackagesTab />
        <SuperAdminHotelsTab />
        <WebsiteCmsTab />
        <SuperAdminPagesTab />
        <SuperAdminUsersTab />
        <SuperAdminBlogsTab />
        <SuperAdminDashboardTab />
        <SuperAdminHotelModals />
        <SuperAdminEditAndAssignModals />
        <SuperAdminPackageModal />
        <SuperAdminRenewalAndInvoiceModals />
        <SuperAdminLeadsTab />
        {ctx.activeSubTab === 'banners' && <SuperAdminBannersTab />}
        {ctx.activeSubTab === 'support' && <SuperAdminSupportTab />}
        {ctx.activeSubTab === 'push' && <SuperAdminPushTab />}
        {ctx.activeSubTab === 'hotelWebsites' && <SuperAdminHotelWebsitesTab />}
        {ctx.activeSubTab === 'coupons' && <SuperAdminCouponsTab />}
      </div>
    </SuperAdminHubProvider>
  );
}
